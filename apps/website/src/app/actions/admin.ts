"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { canAdmin, currentSession } from "@/lib/auth/guards";
import { adminMarkPaid, adminRelease } from "@/lib/booking/service";
import { STARTER_CATEGORIES, defaultProducts } from "@/lib/catalog";
import { retryStoredEmail } from "@/lib/email/send";
import { bypassDb, withTenant } from "@/lib/db";
import { denverNoon, slugify } from "@/lib/format";
import { DEFAULT_SLOT_CONFIG, derivedSizes, layoutFootprint, parseSlotConfig, slotConfigSchema } from "@/lib/layout/geometry";
import { getDirectory, getSite } from "@/lib/tenancy/get-site";
import { normalizeHost } from "@/lib/tenancy/hosts";

/** Normalize a domain typed in admin ("https://www.x.com/" -> "x.com") and reject one already served. */
async function claimableDomain(raw: string) {
  const domain = normalizeHost(raw.includes("://") ? raw : raw.trim().split("/")[0] ?? "");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) return { ok: false as const, error: "domain" };
  const directory = await getDirectory();
  const taken = directory.some(
    (tenant) => normalizeHost(tenant.hubDomain) === domain || tenant.markets.some((market) => market.domain && normalizeHost(market.domain) === domain),
  );
  if (taken) return { ok: false as const, error: "taken" };
  return { ok: true as const, domain };
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

async function adminTenant() {
  const [session, site] = await Promise.all([currentSession(), getSite()]);
  if (!session || site.type === "unknown" || !canAdmin(session, site.tenant.id)) return null;
  return { session, site };
}

export async function saveProduct(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const id = String(formData.get("id") || "");
  const priceCents = Math.round(Number(formData.get("price")) * 100);
  const categoryCount = Number(formData.get("categoryCount"));
  if (!Number.isFinite(priceCents) || priceCents <= ctx.site.tenant.depositCents || categoryCount < 1) {
    redirect(`/admin/markets/${formData.get("marketId")}?error=price`);
  }
  await withTenant(ctx.site.tenant.id, (tx) =>
    tx.adProduct.update({ where: { id }, data: { priceCents, categoryCount, active: formData.get("active") === "on" } }),
  );
  redirect(`/admin/markets/${formData.get("marketId")}`);
}

/** A market's home-page backdrop photo: a site path such as /backdrops/old-town.jpg or an https URL. */
export async function saveBackdrop(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const marketId = String(formData.get("marketId") || "");
  const url = String(formData.get("backdropUrl") || "").trim();
  const credit = String(formData.get("backdropCredit") || "").trim().slice(0, 300);
  if (url && !/^(\/[\w./-]+|https:\/\/[^\s"'()]+)$/.test(url)) redirect(`/admin/markets/${marketId}?error=backdrop`);
  await withTenant(ctx.site.tenant.id, (tx) => tx.market.updateMany({ where: { id: marketId, tenantId: ctx.site.tenant.id }, data: { backdropUrl: url, backdropCredit: credit } }));
  redirect(`/admin/markets/${marketId}?saved=backdrop`);
}

export async function saveGeometry(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const marketId = String(formData.get("marketId") || "");
  const parsed = slotConfigSchema.safeParse({
    ...DEFAULT_SLOT_CONFIG,
    slotWidthIn: Number(formData.get("slotWidthIn")),
    slotHeightIn: Number(formData.get("slotHeightIn")),
    gutterIn: Number(formData.get("gutterIn")),
    cols: Number(formData.get("cols")),
    rows: Number(formData.get("rows")),
    headerHeightIn: Number(formData.get("headerHeightIn")),
  });
  if (!parsed.success || !layoutFootprint(parsed.data).fits) {
    redirect(`/admin/markets/${marketId}?error=geometry`);
  }
  const sizes = derivedSizes(parsed.data);
  let blocked = false;
  await withTenant(ctx.site.tenant.id, async (tx) => {
    const open = await tx.placement.count({ where: { marketId, tenantId: ctx.site.tenant.id, status: { in: ["HELD", "PAID"] } } });
    if (open > 0) {
      blocked = true;
      return;
    }
    await tx.market.update({ where: { id: marketId }, data: { slotConfig: parsed.data } });
    const products = await tx.adProduct.findMany({ where: { marketId, tenantId: ctx.site.tenant.id } });
    for (const product of products) {
      const size = product.key === "half" ? sizes.half : product.key === "double" ? sizes.double : sizes.standard;
      await tx.adProduct.update({ where: { id: product.id }, data: { widthIn: size.widthIn, heightIn: size.heightIn } });
    }
  });
  redirect(blocked ? `/admin/markets/${marketId}?error=geometry` : `/admin/markets/${marketId}`);
}

export async function createMarket(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const name = String(formData.get("name") || "").trim();
  const city = String(formData.get("city") || "").trim();
  if (name.length < 2) redirect("/admin/markets?error=1");
  const claimed = await claimableDomain(String(formData.get("domain") || ""));
  if (!claimed.ok) redirect(`/admin/markets?error=${claimed.error}`);
  const domain = claimed.domain;
  const slug = slugify(name);
  let market: { id: string };
  try {
  market = await withTenant(ctx.site.tenant.id, async (tx) => {
    const created = await tx.market.create({
      data: {
        tenantId: ctx.site.tenant.id,
        slug,
        name,
        domain,
        status: "ACTIVE",
        themeKey: "hub",
        tagline: `${city} neighborhood postcard`,
        description: `${name} is a market of ${ctx.site.tenant.name}.`,
        city,
        primaryColor: ctx.site.tenant.primaryColor,
        deepColor: ctx.site.tenant.deepColor,
        accentColor: ctx.site.tenant.accentColor,
        paperColor: ctx.site.tenant.paperColor,
        inkColor: ctx.site.tenant.inkColor,
        mutedColor: ctx.site.tenant.mutedColor,
        italicColor: ctx.site.tenant.italicColor,
        statColor: ctx.site.tenant.statColor,
        zips: String(formData.get("zips") || "").split(",").map((zip) => zip.trim()).filter(Boolean),
        carrierRoutes: { verified: false, note: "Confirm routes with USPS before mailing.", routes: [] },
        householdCount: Number(formData.get("households") || 10000),
        householdNote: "Planning estimate. Confirm with USPS.",
        slotConfig: DEFAULT_SLOT_CONFIG,
      },
    });
    const categories = await tx.category.findMany({ where: { tenantId: ctx.site.tenant.id } });
    for (const [index, category] of categories.entries()) {
      await tx.marketCategory.create({ data: { tenantId: ctx.site.tenant.id, marketId: created.id, categoryId: category.id, enabled: true, sortOrder: index + 1 } });
    }
    for (const product of defaultProducts()) {
      await tx.adProduct.create({
        data: {
          tenantId: ctx.site.tenant.id,
          marketId: created.id,
          key: product.key,
          name: product.name,
          priceCents: product.priceCents,
          categoryCount: product.categoryCount,
          cellSpan: product.cellSpan,
          split: product.split,
          widthIn: product.widthIn,
          heightIn: product.heightIn,
          sortOrder: product.sortOrder,
        },
      });
    }
    const now = new Date();
    for (let offset = 1; offset <= 2; offset += 1) {
      const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
      const drop = firstWednesday(date.getUTCFullYear(), date.getUTCMonth() + 1);
      const deadline = new Date(drop.getTime() - 14 * 24 * 60 * 60 * 1000);
      await tx.issue.create({
        data: {
          tenantId: ctx.site.tenant.id,
          marketId: created.id,
          year: date.getUTCFullYear(),
          month: date.getUTCMonth() + 1,
          printDeadline: deadline,
          dropDate: drop,
          status: deadline < now ? "LOCKED" : "OPEN",
        },
      });
    }
    return created;
  });
  } catch (error) {
    if (isUniqueViolation(error)) redirect("/admin/markets?error=taken");
    throw error;
  }
  redirect(`/admin/markets/${market.id}`);
}

function firstWednesday(year: number, month: number) {
  for (let day = 1; day <= 7; day += 1) {
    const noon = denverNoon(year, month, day);
    const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", weekday: "short" }).format(noon);
    if (weekday === "Wed") return noon;
  }
  return denverNoon(year, month, 1);
}

export async function createTenant(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx || ctx.session.role !== "SUPERADMIN") redirect("/admin");
  const name = String(formData.get("name") || "").trim();
  const email = z.string().email().safeParse(formData.get("adminEmail"));
  if (name.length < 2 || !email.success) redirect("/admin/tenants?error=1");
  const claimed = await claimableDomain(String(formData.get("hubDomain") || ""));
  if (!claimed.ok) redirect(`/admin/tenants?error=${claimed.error}`);
  const hubDomain = claimed.domain;
  try {
  await bypassDb.tenant.create({
    data: {
      slug: slugify(name),
      name,
      legalName: name,
      hubDomain,
      tagline: "Shared postcard mailer",
      description: `${name} sells shared postcard advertising.`,
      regionLabel: String(formData.get("region") || "Region"),
      primaryColor: "#1C4E89",
      deepColor: "#0E2438",
      accentColor: "#8FB4D9",
      paperColor: "#F5F7FB",
      inkColor: "#152033",
      mutedColor: "#5E6E80",
      italicColor: "#D7E6F5",
      statColor: "#101820",
      depositCents: 5000,
      breakEvenSlots: 9,
      categories: { create: STARTER_CATEGORIES.map((category, index) => ({ ...category, sortOrder: index + 1 })) },
      users: { create: { email: email.data.trim().toLowerCase(), name: "Tenant admin", role: "TENANT_ADMIN" } },
    },
  });
  } catch (error) {
    if (isUniqueViolation(error)) redirect("/admin/tenants?error=taken");
    throw error;
  }
  redirect("/admin/tenants");
}

export async function retryEmail(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  await retryStoredEmail(ctx.site.tenant.id, String(formData.get("id") || ""));
  redirect("/admin/emails");
}

export async function updateLead(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const id = String(formData.get("id") || "");
  const follow = String(formData.get("followUpDate") || "");
  await withTenant(ctx.site.tenant.id, (tx) =>
    tx.lead.update({
      where: { id },
      data: {
        status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"]).parse(formData.get("status")),
        notes: String(formData.get("notes") || ""),
        followUpDate: follow ? new Date(`${follow}T12:00:00`) : null,
      },
    }),
  );
  redirect(`/admin/leads/${id}`);
}

export async function markPaid(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  await adminMarkPaid(ctx.site.tenant.id, String(formData.get("placementId") || ""));
  redirect(`/admin/issues/${formData.get("issueId")}`);
}

export async function releaseHold(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  await adminRelease(ctx.site.tenant.id, String(formData.get("placementId") || ""));
  redirect(`/admin/issues/${formData.get("issueId")}`);
}

export async function approveForPrint(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const issueId = String(formData.get("issueId") || "");
  const issue = await withTenant(ctx.site.tenant.id, (tx) =>
    tx.issue.findFirst({ where: { id: issueId, tenantId: ctx.site.tenant.id }, include: { placements: { include: { creative: true, occupancies: true } } } }),
  );
  if (!issue) redirect("/admin");
  const { placementFilled } = await import("@/lib/issues/cycle");
  const { cardIsFull } = await import("@/lib/issues/fill");
  const filled = issue.placements.filter(placementFilled).reduce((sum, placement) => sum + placement.occupancies.length, 0);
  if (!cardIsFull([filled])) redirect(`/admin/issues/${issueId}?error=spots`);
  await withTenant(ctx.site.tenant.id, (tx) =>
    tx.issue.update({ where: { id: issueId }, data: { status: "APPROVED", approvedAt: new Date(), approvedBy: ctx.session.email } }),
  );
  redirect(`/admin/issues/${issueId}`);
}

export async function markSentToPrint(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const issueId = String(formData.get("issueId") || "");
  const issue = await withTenant(ctx.site.tenant.id, (tx) => tx.issue.findFirst({ where: { id: issueId, tenantId: ctx.site.tenant.id } }));
  if (!issue || issue.status !== "APPROVED") redirect(`/admin/issues/${issueId}?error=approval`);
  await withTenant(ctx.site.tenant.id, (tx) => tx.issue.update({ where: { id: issueId }, data: { status: "SENT_TO_PRINT", sentToPrintAt: new Date() } }));
  redirect(`/admin/issues/${issueId}`);
}

export async function approveSpotCreative(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const placementId = String(formData.get("placementId") || "");
  const issueId = String(formData.get("issueId") || "");
  await withTenant(ctx.site.tenant.id, async (tx) => {
    const placement = await tx.placement.findFirst({ where: { id: placementId, tenantId: ctx.site.tenant.id }, include: { advertiser: true, creative: true } });
    if (!placement) return;
    if (placement.creative) {
      await tx.creative.update({ where: { id: placement.creative.id }, data: { approvedVariant: placement.creative.approvedVariant ?? 0, approvedBy: "ADMIN" } });
    } else {
      await tx.creative.create({
        data: {
          tenantId: ctx.site.tenant.id,
          placementId: placement.id,
          advertiserId: placement.advertiserId,
          headline: placement.advertiser.businessName,
          approvedVariant: 0,
          approvedBy: "ADMIN",
        },
      });
    }
  });
  redirect(`/admin/issues/${issueId}`);
}

export async function placeHouseAd(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const issueId = String(formData.get("issueId") || "");
  const categoryId = String(formData.get("categoryId") || "");
  const businessName = String(formData.get("businessName") || "").trim();
  if (businessName.length < 2 || !categoryId) redirect(`/admin/issues/${issueId}?error=filler`);
  const { planAllocation } = await import("@/lib/layout/allocate");
  const { parseSlotConfig } = await import("@/lib/layout/geometry");
  await withTenant(ctx.site.tenant.id, async (tx) => {
    const issue = await tx.issue.findFirst({ where: { id: issueId, tenantId: ctx.site.tenant.id }, include: { market: true } });
    if (!issue || issue.status === "APPROVED" || issue.status === "SENT_TO_PRINT" || issue.status === "MAILED") return;
    const product = await tx.adProduct.findFirst({ where: { marketId: issue.marketId, key: "standard", active: true } });
    if (!product) return;
    const occupancies = await tx.occupancy.findMany({ where: { issueId } });
    const holds = await tx.placementCategory.findMany({ where: { issueId }, select: { categoryId: true } });
    const config = parseSlotConfig(issue.market.slotConfig);
    const plan = planAllocation({
      cols: config.cols,
      rows: config.rows,
      product: { cellSpan: 1, part: "FULL", categoryCount: 1 },
      categoryIds: [categoryId],
      occupancies,
      heldCategoryIds: holds.map((hold) => hold.categoryId),
    });
    if (!plan.ok) return;
    const email = `house-${issueId.slice(-6)}-${categoryId.slice(-4)}@nocoadsco.com`;
    const user = await tx.user.upsert({
      where: { tenantId_email: { tenantId: ctx.site.tenant.id, email } },
      update: {},
      create: { tenantId: ctx.site.tenant.id, email, name: businessName, role: "ADVERTISER" },
    });
    const advertiser = await tx.advertiser.create({
      data: { tenantId: ctx.site.tenant.id, marketId: issue.marketId, userId: user.id, businessName, contactName: "NOCO Ads", email, phone: ctx.site.tenant.contactPhone || "", offer: "Neighborhood card" },
    });
    await tx.placement.create({
      data: {
        tenantId: ctx.site.tenant.id,
        issueId,
        marketId: issue.marketId,
        productId: product.id,
        advertiserId: advertiser.id,
        status: "PAID",
        priceCents: 0,
        depositCents: 0,
        depositPaid: true,
        balancePaid: true,
        comped: formData.get("comped") !== "off",
        side: plan.side,
        anchorCol: plan.anchorCol,
        anchorRow: plan.anchorRow,
        occupancies: { create: plan.cells.map((cell) => ({ tenantId: ctx.site.tenant.id, issueId, ...cell })) },
        categories: { create: [{ categoryId, tenantId: ctx.site.tenant.id, issueId }] },
        creative: { create: { tenantId: ctx.site.tenant.id, advertiserId: advertiser.id, headline: businessName, approvedVariant: 0, approvedBy: "ADMIN" } },
      },
    });
  });
  redirect(`/admin/issues/${issueId}`);
}

export async function savePrintPdf(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const issueId = String(formData.get("issueId") || "");
  const file = formData.get("pdf");
  if (!(file instanceof File) || file.size === 0) redirect(`/admin/issues/${issueId}`);
  const { saveBuffer } = await import("@/lib/storage");
  const key = `issues/${issueId}/printed-mailer.pdf`;
  await saveBuffer(key, Buffer.from(await file.arrayBuffer()));
  await withTenant(ctx.site.tenant.id, (tx) => tx.issue.update({ where: { id: issueId }, data: { printPdfKey: key } }));
  redirect(`/admin/issues/${issueId}`);
}

export async function markMailed(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const issueId = String(formData.get("issueId") || "");
  const issue = await withTenant(ctx.site.tenant.id, (tx) => tx.issue.findFirst({ where: { id: issueId, tenantId: ctx.site.tenant.id } }));
  if (!issue || issue.status !== "SENT_TO_PRINT") redirect(`/admin/issues/${issueId}?error=approval`);
  await withTenant(ctx.site.tenant.id, async (tx) => {
    await tx.issue.update({ where: { id: issueId }, data: { status: "MAILED" } });
    await tx.creative.updateMany({ where: { tenantId: ctx.site.tenant.id, placement: { issueId } }, data: { lockedAt: new Date() } });
  });
  redirect(`/admin/issues/${issueId}`);
}

function conflictPair(left: string, right: string) {
  return left < right ? { categoryId: left, otherId: right } : { categoryId: right, otherId: left };
}

export async function saveCategory(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2) redirect("/admin/categories");
  const tenantId = ctx.site.tenant.id;
  await withTenant(tenantId, async (tx) => {
    await tx.category.update({
      where: { id },
      data: {
        name,
        description: String(formData.get("description") || ""),
        groupName: String(formData.get("groupName") || ""),
        ltvScore: Number(formData.get("ltvScore") || 0),
        sortOrder: Number(formData.get("sortOrder") || 0),
        active: formData.get("active") === "on",
      },
    });
    const chosen = formData.getAll("conflict").map(String).filter((item) => item && item !== id);
    await tx.categoryConflict.deleteMany({ where: { tenantId, OR: [{ categoryId: id }, { otherId: id }] } });
    if (chosen.length) {
      await tx.categoryConflict.createMany({
        data: chosen.map((other) => ({ tenantId, ...conflictPair(id, other) })),
        skipDuplicates: true,
      });
    }
  });
  redirect("/admin/categories");
}

export async function addCategory(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2) redirect("/admin/categories");
  const tenantId = ctx.site.tenant.id;
  const slug = slugify(name);
  await withTenant(tenantId, async (tx) => {
    const category = await tx.category.create({
      data: {
        tenantId,
        slug,
        name,
        description: String(formData.get("description") || ""),
        groupName: String(formData.get("groupName") || ""),
        ltvScore: Number(formData.get("ltvScore") || 0),
        sortOrder: Number(formData.get("sortOrder") || 0),
        active: true,
      },
    });
    const markets = await tx.market.findMany({ where: { tenantId }, select: { id: true } });
    if (markets.length) {
      await tx.marketCategory.createMany({
        data: markets.map((market, index) => ({ tenantId, marketId: market.id, categoryId: category.id, enabled: true, sortOrder: index })),
      });
    }
  });
  redirect("/admin/categories");
}

export async function reviewCategoryRequest(formData: FormData) {
  const ctx = await adminTenant();
  if (!ctx) redirect("/admin/login");
  const id = String(formData.get("id") || "");
  const decision = formData.get("decision") === "approve" ? "APPROVED" : "DECLINED";
  const tenantId = ctx.site.tenant.id;
  await withTenant(tenantId, async (tx) => {
    const request = await tx.categoryRequest.findFirst({ where: { id, tenantId } });
    if (!request || request.status !== "PENDING") return;
    if (decision === "APPROVED") {
      const category = await tx.category.create({
        data: {
          tenantId,
          slug: `${slugify(request.categoryName)}-${request.id.slice(-4)}`,
          name: request.categoryName,
          description: request.note,
          groupName: "Requested",
          ltvScore: 0,
          sortOrder: 0,
          active: true,
        },
      });
      const markets = await tx.market.findMany({ where: { tenantId }, select: { id: true } });
      if (markets.length) {
        await tx.marketCategory.createMany({
          data: markets.map((market) => ({ tenantId, marketId: market.id, categoryId: category.id, enabled: true, sortOrder: 0 })),
        });
      }
    }
    await tx.categoryRequest.update({ where: { id }, data: { status: decision } });
  });
  redirect("/admin/categories");
}

export { parseSlotConfig };
