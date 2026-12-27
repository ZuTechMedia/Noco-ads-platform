import { createHash, randomBytes } from "crypto";
import { Prisma, type PaymentKind, type Placement } from "@prisma/client";
import { withTenant, type Tx } from "@/lib/db";
import { effectiveIssueStatus, publicAdvertiserSelect } from "@/lib/catalog";
import { blockedCategoryIds } from "@/lib/categories/availability";
import { renewFromPlacement, renewalBlocks } from "@/lib/issues/cycle";
import { inventory, planAllocation } from "@/lib/layout/allocate";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { placementSpotLabel } from "@/lib/layout/spots";
import { notifyOwner } from "@/lib/email/notify";
import { sendEmail } from "@/lib/email/send";
import { beginOnboarding, deliverSocialIfReady } from "@/lib/pipeline/service";
import { formatMoney } from "@/lib/format";
import { balanceDueCents, firstSubscriptionChargeCents, nextPlacement, type PaymentTransition } from "@/lib/payments/state";

const HOLD_MS = 45 * 60 * 1000;

function reasonMessage(reason: string) {
  if (reason === "category_taken") return "That category, or one marked as a conflict, is already held in this market.";
  if (reason === "no_space") return "This postcard does not have room for that size.";
  if (reason === "need_categories") return "Choose the number of categories this size includes.";
  if (reason === "duplicate_category") return "Choose different categories.";
  return "That size is not available.";
}

export async function releaseExpiredHolds(tx: Tx, tenantId: string, issueId?: string) {
  const stale = await tx.placement.findMany({
    where: {
      tenantId,
      ...(issueId ? { issueId } : {}),
      status: "HELD",
      depositPaid: false,
      heldUntil: { lt: new Date() },
    },
    include: { issue: true },
  });
  for (const placement of stale) {
    await applyTransition(tx, placement, { type: "hold_expired" }, placement.issue.printDeadline);
  }
  return stale.length;
}

async function applyTransition(tx: Tx, placement: Placement, event: PaymentTransition, printDeadline: Date) {
  const next = nextPlacement(placement, event);
  if (next.release) {
    await tx.occupancy.deleteMany({ where: { placementId: placement.id } });
    await tx.placementCategory.deleteMany({ where: { placementId: placement.id } });
  }
  await tx.placement.update({
    where: { id: placement.id },
    data: {
      status: next.status,
      depositPaid: next.depositPaid,
      balancePaid: next.balancePaid,
      subscribed: next.subscribed,
      heldUntil: next.depositPaid && next.status === "HELD" ? printDeadline : placement.heldUntil,
    },
  });
  if ((next.depositPaid || next.status === "PAID") && !next.release) {
    await ensureTrackingLink(tx, placement);
  }
  return next;
}

async function ensureTrackingLink(tx: Tx, placement: Pick<Placement, "id" | "tenantId" | "advertiserId" | "issueId" | "marketId">) {
  const existing = await tx.trackingLink.findUnique({ where: { placementId: placement.id } });
  if (existing) return existing;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await tx.trackingLink.create({
        data: {
          tenantId: placement.tenantId,
          code: randomBytes(6).toString("base64url"),
          placementId: placement.id,
          advertiserId: placement.advertiserId,
          issueId: placement.issueId,
          marketId: placement.marketId,
        },
      });
    } catch {
      /* unique code collision */
    }
  }
  throw new Error("Could not create a tracking link.");
}

async function createAdvertiserUser(tx: Tx, tenantId: string, email: string, name: string) {
  // A savepoint keeps the outer transaction usable after a unique violation.
  await tx.$executeRaw`SAVEPOINT create_user`;
  try {
    const created = await tx.user.create({ data: { tenantId, email, name, role: "ADVERTISER" } });
    await tx.$executeRaw`RELEASE SAVEPOINT create_user`;
    return created;
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    await tx.$executeRaw`ROLLBACK TO SAVEPOINT create_user`;
    const existing = await tx.user.findFirst({ where: { tenantId, email } });
    if (!existing) throw error;
    return existing;
  }
}

export async function reserveCategory(input: {
  tenantId: string;
  marketId: string;
  issueId: string;
  productKey: string;
  categoryIds: string[];
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  website?: string;
  address?: string;
  offer?: string;
}) {
  const email = input.email.trim().toLowerCase();
  return withTenant(input.tenantId, async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Issue" WHERE id = ${input.issueId} AND "tenantId" = ${input.tenantId} FOR UPDATE`;
    await releaseExpiredHolds(tx, input.tenantId, input.issueId);

    const issue = await tx.issue.findFirst({
      where: { id: input.issueId, tenantId: input.tenantId, marketId: input.marketId },
    });
    if (!issue || effectiveIssueStatus(issue) !== "OPEN") {
      return { ok: false as const, error: "That mailing month is not open for reservations." };
    }
    const market = await tx.market.findFirst({ where: { id: input.marketId, tenantId: input.tenantId } });
    const tenant = await tx.tenant.findFirst({ where: { id: input.tenantId } });
    const product = await tx.adProduct.findFirst({
      where: { marketId: input.marketId, tenantId: input.tenantId, key: input.productKey, active: true },
    });
    if (!market || !tenant || !product) return { ok: false as const, error: "That market or ad size is not available." };
    if (product.priceCents <= tenant.depositCents) {
      return { ok: false as const, error: "This size must cost more than the deposit." };
    }

    const enabled = await tx.marketCategory.findMany({
      where: { marketId: market.id, tenantId: input.tenantId, enabled: true, categoryId: { in: input.categoryIds } },
    });
    if (enabled.length !== new Set(input.categoryIds).size) {
      return { ok: false as const, error: "Choose categories this market is selling." };
    }

    const occupancies = await tx.occupancy.findMany({ where: { issueId: issue.id, tenantId: input.tenantId } });
    const holds = await tx.placementCategory.findMany({
      where: { issueId: issue.id, tenantId: input.tenantId },
      select: { categoryId: true },
    });
    const conflicts = await tx.categoryConflict.findMany({ where: { tenantId: input.tenantId } });
    const priorUser = await tx.user.findFirst({ where: { tenantId: input.tenantId, email } });
    const renewals = await renewalBlocks(tx, issue.id, priorUser?.id);
    const config = parseSlotConfig(market.slotConfig);
    const plan = planAllocation({
      cols: config.cols,
      rows: config.rows,
      product: { cellSpan: product.cellSpan, part: product.split, categoryCount: product.categoryCount },
      categoryIds: input.categoryIds,
      occupancies,
      heldCategoryIds: [...blockedCategoryIds([...holds.map((hold) => hold.categoryId), ...renewals], conflicts)],
    });
    if (!plan.ok) return { ok: false as const, error: reasonMessage(plan.reason), reason: plan.reason };

    const existingUser = await tx.user.findFirst({ where: { tenantId: input.tenantId, email } });
    if (existingUser && existingUser.role !== "ADVERTISER") {
      return { ok: false as const, error: "That email belongs to an admin login. Use the inbox that should see the advertiser portal." };
    }
    const user = existingUser ?? (await createAdvertiserUser(tx, input.tenantId, email, input.contactName.trim()));
    if (user.role !== "ADVERTISER") {
      return { ok: false as const, error: "That email belongs to an admin login. Use the inbox that should see the advertiser portal." };
    }

    const prior = await tx.advertiser.findFirst({
      where: { tenantId: input.tenantId, userId: user.id },
      include: { brandProfile: true },
      orderBy: { createdAt: "desc" },
    });
    const advertiser = await tx.advertiser.create({
      data: {
        tenantId: input.tenantId,
        marketId: market.id,
        userId: user.id,
        businessName: input.businessName.trim(),
        contactName: input.contactName.trim(),
        email,
        phone: input.phone.trim(),
        website: input.website?.trim() ?? "",
        address: input.address?.trim() ?? "",
        offer: input.offer?.trim() ?? "",
      },
    });
    if (prior?.brandProfile) {
      const learned = prior.brandProfile;
      await tx.brandProfile.create({
        data: {
          tenantId: input.tenantId,
          advertiserId: advertiser.id,
          colors: learned.colors ?? [],
          fonts: learned.fonts ?? [],
          tone: learned.tone,
          layout: learned.layout,
          imagery: learned.imagery,
          offerStyle: learned.offerStyle,
          notes: learned.notes,
          adminOverride: false,
          learned: learned.learned ?? [],
        },
      });
    }

    const placement = await tx.placement.create({
      data: {
        tenantId: input.tenantId,
        issueId: issue.id,
        marketId: market.id,
        productId: product.id,
        advertiserId: advertiser.id,
        status: "HELD",
        priceCents: product.priceCents,
        depositCents: tenant.depositCents,
        heldUntil: new Date(Date.now() + HOLD_MS),
        side: plan.side,
        anchorCol: plan.anchorCol,
        anchorRow: plan.anchorRow,
        occupancies: {
          create: plan.cells.map((cell) => ({
            tenantId: input.tenantId,
            issueId: issue.id,
            side: cell.side,
            col: cell.col,
            row: cell.row,
            part: cell.part,
          })),
        },
        categories: {
          create: input.categoryIds.map((categoryId) => ({
            categoryId,
            tenantId: input.tenantId,
            issueId: issue.id,
          })),
        },
      },
    });

    const payment = await tx.payment.create({
      data: {
        tenantId: input.tenantId,
        placementId: placement.id,
        advertiserId: advertiser.id,
        kind: "DEPOSIT",
        amountCents: tenant.depositCents,
        status: "PENDING",
      },
    });

    await tx.lead.create({
      data: {
        tenantId: input.tenantId,
        marketId: market.id,
        businessName: advertiser.businessName,
        contactName: advertiser.contactName,
        email,
        phone: advertiser.phone,
        categoryName: product.name,
        source: "reservation",
      },
    });

    const spot = placementSpotLabel({
      cols: config.cols,
      rows: config.rows,
      side: plan.side,
      anchorCol: plan.anchorCol,
      anchorRow: plan.anchorRow,
      cellSpan: product.cellSpan,
      part: plan.cells[0]?.part === "TOP" || plan.cells[0]?.part === "BOTTOM" ? plan.cells[0].part : "FULL",
    });
    return {
      ok: true as const,
      paymentId: payment.id,
      placementId: placement.id,
      userId: user.id,
      email,
      amountCents: tenant.depositCents,
      spot,
    };
  });
}

export async function joinWaitlist(input: {
  tenantId: string;
  marketId: string;
  categoryId?: string;
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  sizeKey: string;
  note?: string;
}) {
  return withTenant(input.tenantId, (tx) =>
    tx.waitlistEntry.create({
      data: {
        tenantId: input.tenantId,
        marketId: input.marketId,
        categoryId: input.categoryId || null,
        businessName: input.businessName,
        contactName: input.contactName,
        email: input.email.toLowerCase(),
        phone: input.phone,
        sizeKey: input.sizeKey,
        note: input.note ?? "",
      },
    }),
  );
}

export async function completePayment(input: {
  tenantId: string;
  paymentId: string;
  outcome: "completed" | "expired" | "failed";
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string;
  stripeSubscriptionId?: string;
}) {
  const result = await withTenant(input.tenantId, async (tx) => {
    // Serialize concurrent deliveries (webhook retries, return-page races) on this payment.
    await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${input.paymentId} AND "tenantId" = ${input.tenantId} FOR UPDATE`;
    const payment = await tx.payment.findFirst({
      where: { id: input.paymentId, tenantId: input.tenantId },
      include: {
        placement: {
          include: {
            issue: { include: { market: true } },
            advertiser: true,
            product: true,
            occupancies: true,
            categories: { include: { category: true } },
          },
        },
      },
    });
    if (!payment) return { ok: false as const, error: "Payment not found." };
    if (payment.status === "PAID") {
      const followUp = payment.kind === "DEPOSIT" ? "onboarding" : payment.kind === "BALANCE" || payment.kind === "SUBSCRIPTION" ? "social" : "none";
      return { ok: true as const, already: true, transitioned: false, placementId: payment.placementId, followUp } as const;
    }

    // Money arrived after the hold lapsed and the spot was released. Record it, never drop it silently.
    if (input.outcome === "completed" && payment.placement.status === "RELEASED") {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          stripeCheckoutSessionId: input.stripeCheckoutSessionId,
          stripePaymentIntentId: input.stripePaymentIntentId,
          stripeSubscriptionId: input.stripeSubscriptionId,
        },
      });
      const late = payment.placement;
      return {
        ok: true as const,
        already: false,
        transitioned: true,
        late: true,
        placementId: payment.placementId,
        notice: null,
        lateNotice: {
          subject: `Payment received after hold expired · ${late.advertiser.businessName}: refund or reinstate`,
          html: `<p>${formatMoney(payment.amountCents)} (${payment.kind}) was paid by ${late.advertiser.businessName} (${late.advertiser.email}) for ${late.product.name} on ${late.issue.market.name}, but the hold had already lapsed and the spot was released. The payment is recorded as PAID. Either refund it in Stripe or reinstate the placement by hand.</p><p>Payment id: ${payment.id}${input.stripePaymentIntentId ? `. Stripe payment intent: ${input.stripePaymentIntentId}` : ""}.</p>`,
        },
        followUp: "none",
      };
    }

    const event: PaymentTransition =
      input.outcome === "completed"
        ? { type: "checkout_completed", kind: payment.kind }
        : input.outcome === "expired"
          ? { type: "checkout_expired", kind: payment.kind }
          : { type: "checkout_failed", kind: payment.kind };
    await applyTransition(tx, payment.placement, event, payment.placement.issue.printDeadline);
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: input.outcome === "completed" ? "PAID" : input.outcome === "expired" ? "EXPIRED" : "FAILED",
        stripeCheckoutSessionId: input.stripeCheckoutSessionId,
        stripePaymentIntentId: input.stripePaymentIntentId,
        stripeSubscriptionId: input.stripeSubscriptionId,
      },
    });
    const placement = payment.placement;
    const config = parseSlotConfig(placement.issue.market.slotConfig);
    const spot = placementSpotLabel({
      cols: config.cols,
      rows: config.rows,
      side: placement.side,
      anchorCol: placement.anchorCol,
      anchorRow: placement.anchorRow,
      cellSpan: placement.product.cellSpan,
      part: placement.occupancies[0]?.part === "TOP" || placement.occupancies[0]?.part === "BOTTOM" ? placement.occupancies[0].part : "FULL",
    });
    const depositCopy = `The ${formatMoney(payment.amountCents)} deposit is not refundable. It holds ${placement.advertiser.businessName}'s category and spot ${spot}. It is credited toward the first month. Later months are the full price.`;
    const notice =
      input.outcome === "completed" && payment.kind === "DEPOSIT"
        ? {
            subject: `Deposit received · ${placement.advertiser.businessName}`,
            html: `<p>${depositCopy}</p><p>${placement.product.name} on ${placement.issue.market.name}. Categories: ${placement.categories.map((item) => item.category.name).join(", ")}.</p>`,
            receiptTo: placement.advertiser.email,
            receiptSubject: `Receipt · spot ${spot} on ${placement.issue.market.name}`,
            receiptHtml: `<p>Thanks. Your deposit is recorded.</p><p>${depositCopy}</p><p>The balance due before print is ${formatMoney(Math.max(0, placement.priceCents - payment.amountCents))}.</p>`,
          }
        : null;
    const followUp =
      input.outcome === "completed" && payment.kind === "DEPOSIT"
        ? "onboarding"
        : input.outcome === "completed" && (payment.kind === "BALANCE" || payment.kind === "SUBSCRIPTION")
          ? "social"
          : "none";
    return { ok: true as const, already: false, transitioned: true, late: false, placementId: payment.placementId, notice, lateNotice: null, followUp };
  });
  if (result.ok && "lateNotice" in result && result.lateNotice) {
    await notifyOwner(input.tenantId, result.lateNotice.subject, result.lateNotice.html);
  }
  if (result.ok && "notice" in result && result.notice) {
    await notifyOwner(input.tenantId, result.notice.subject, result.notice.html);
    await sendEmail({
      tenantId: input.tenantId,
      to: result.notice.receiptTo,
      subject: result.notice.receiptSubject,
      html: result.notice.receiptHtml,
      kind: "RECEIPT",
    });
  }
  if (result.ok && result.followUp === "onboarding") await beginOnboarding(input.tenantId, result.placementId);
  if (result.ok && result.followUp === "social") await deliverSocialIfReady(input.tenantId, result.placementId);
  if (result.ok && result.transitioned && !("late" in result && result.late) && input.outcome === "completed") {
    await withTenant(input.tenantId, (tx) => renewFromPlacement(tx, result.placementId));
    await withTenant(input.tenantId, async (tx) => {
      const placement = await tx.placement.findFirst({ where: { id: result.placementId }, include: { categories: true } });
      if (!placement) return;
      await tx.categoryRenewal.updateMany({
        where: { nextIssueId: placement.issueId, categoryId: { in: placement.categories.map((item) => item.categoryId) }, status: { in: ["HELD", "OFFERED"] } },
        data: { status: "COMMITTED" },
      });
    });
  }
  return result;
}

export async function refundPayment(tenantId: string, paymentId: string) {
  return withTenant(tenantId, async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { id: paymentId, tenantId, status: "PAID" },
      include: { placement: { include: { issue: true } } },
    });
    if (!payment) return { ok: false as const, error: "Paid record not found." };
    if (payment.kind === "DEPOSIT") return { ok: false as const, error: "The deposit is not refundable." };
    await applyTransition(
      tx,
      payment.placement,
      { type: "refunded", kind: payment.kind },
      payment.placement.issue.printDeadline,
    );
    await tx.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } });
    return { ok: true as const };
  });
}

export async function startFollowupPayment(tenantId: string, placementId: string, kind: Extract<PaymentKind, "BALANCE" | "SUBSCRIPTION">) {
  return withTenant(tenantId, async (tx) => {
    const placement = await tx.placement.findFirst({
      where: { id: placementId, tenantId },
      include: { issue: true, payments: true },
    });
    if (!placement || placement.status !== "HELD" || !placement.depositPaid) {
      return { ok: false as const, error: "The deposit has to clear before the balance." };
    }
    if (effectiveIssueStatus(placement.issue) !== "OPEN") {
      return { ok: false as const, error: "This issue is locked. The balance can no longer be paid online." };
    }
    const pending = placement.payments.find((payment) => payment.kind === kind && payment.status === "PENDING");
    if (pending) return { ok: true as const, paymentId: pending.id, amountCents: pending.amountCents };
    const amountCents =
      kind === "SUBSCRIPTION"
        ? firstSubscriptionChargeCents(placement.priceCents, placement.depositCents)
        : balanceDueCents(placement.priceCents, placement.depositCents);
    const payment = await tx.payment.create({
      data: {
        tenantId,
        placementId: placement.id,
        advertiserId: placement.advertiserId,
        kind,
        amountCents,
        status: "PENDING",
      },
    });
    return { ok: true as const, paymentId: payment.id, amountCents };
  });
}

export async function adminMarkPaid(tenantId: string, placementId: string) {
  return withTenant(tenantId, async (tx) => {
    const placement = await tx.placement.findFirst({
      where: { id: placementId, tenantId, status: { in: ["HELD", "PAID"] } },
      include: { issue: true },
    });
    if (!placement) return { ok: false as const, error: "Placement not found." };
    await applyTransition(tx, placement, { type: "admin_mark_paid" }, placement.issue.printDeadline);
    await tx.payment.create({
      data: {
        tenantId,
        placementId,
        advertiserId: placement.advertiserId,
        kind: "BALANCE",
        amountCents: balanceDueCents(placement.priceCents, placement.depositCents),
        status: "PAID",
        manual: true,
      },
    });
    return { ok: true as const };
  });
}

export async function adminRelease(tenantId: string, placementId: string) {
  return withTenant(tenantId, async (tx) => {
    const placement = await tx.placement.findFirst({
      where: { id: placementId, tenantId, status: "HELD" },
      include: { issue: true },
    });
    if (!placement || placement.status !== "HELD") return { ok: false as const, error: "Only a hold that is not yet fully paid can be released." };
    await applyTransition(tx, placement, { type: "back_out" }, placement.issue.printDeadline);
    return { ok: true as const, depositKept: placement.depositPaid };
  });
}

export async function loadBoard(tenantId: string) {
  return withTenant(tenantId, async (tx) => {
    await releaseExpiredHolds(tx, tenantId);
    const [markets, categories, issues, tenant, conflicts, renewals] = await Promise.all([
      tx.market.findMany({
        where: { tenantId },
        orderBy: { sortOrder: "asc" },
        include: { products: { where: { active: true }, orderBy: { sortOrder: "asc" } } },
      }),
      tx.category.findMany({
        where: { tenantId },
        orderBy: { sortOrder: "asc" },
        include: { markets: true },
      }),
      tx.issue.findMany({
        where: { tenantId },
        orderBy: [{ year: "asc" }, { month: "asc" }],
        include: {
          placements: {
            where: { status: { in: ["HELD", "PAID"] } },
            include: {
              occupancies: true,
              categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
              advertiser: { select: publicAdvertiserSelect },
              product: true,
              trackingLink: true,
              creative: { select: { id: true, approvedVariant: true } },
            },
          },
        },
      }),
      tx.tenant.findFirst({ where: { id: tenantId } }),
      tx.categoryConflict.findMany({ where: { tenantId } }),
      tx.categoryRenewal.findMany({ where: { tenantId, status: { in: ["HELD", "OFFERED", "COMMITTED"] } } }),
    ]);
    return { markets, categories, issues, tenant, conflicts, renewals };
  });
}

export async function loadAdvertiserPlacements(tenantId: string, userId: string) {
  return withTenant(tenantId, (tx) =>
    tx.placement.findMany({
      where: { tenantId, advertiser: { userId }, status: { in: ["HELD", "PAID"] } },
      include: {
        product: true,
        categories: { include: { category: true } },
        issue: { include: { market: true } },
        creative: { include: { revisions: { orderBy: { createdAt: "desc" } } } },
        trackingLink: true,
        advertiser: true,
        onboarding: true,
        socialPackage: true,
        occupancies: true,
        payments: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    }),
  );
}

export function issueInventory(
  config: ReturnType<typeof parseSlotConfig>,
  occupancies: { side: "FRONT" | "BACK"; col: number; row: number; part: "FULL" | "TOP" | "BOTTOM" }[],
) {
  return inventory(config.cols, config.rows, occupancies);
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
