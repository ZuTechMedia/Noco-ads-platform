import { blockedCategoryIds } from "@/lib/categories/availability";
import { withTenant, type Tx } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { notifyOwner } from "@/lib/email/notify";
import { monthName } from "@/lib/format";
import { addMonths, bookingWindow, commitDeadline, currentPublication, dropDate, printDeadline, shouldAlertBeforePrint } from "@/lib/issues/calendar";
import { cardIsFull, spotIsFilled } from "@/lib/issues/fill";

export async function ensureIssues(tx: Tx, tenantId: string, marketId: string, now = new Date()) {
  const created: string[] = [];
  for (const month of bookingWindow(now)) {
    const existing = await tx.issue.findFirst({ where: { marketId, year: month.year, month: month.month } });
    if (existing) continue;
    const issue = await tx.issue.create({
      data: {
        tenantId,
        marketId,
        year: month.year,
        month: month.month,
        status: "OPEN",
        printDeadline: printDeadline(month.year, month.month),
        dropDate: dropDate(month.year, month.month),
      },
    });
    created.push(issue.id);
  }
  return created;
}

export async function renewFromPlacement(tx: Tx, placementId: string, now = new Date()) {
  const placement = await tx.placement.findFirst({
    where: { id: placementId },
    include: { categories: true, issue: true },
  });
  if (!placement || placement.status === "RELEASED") return 0;
  if (!placement.depositPaid && !placement.balancePaid && !placement.comped && placement.status !== "PAID") return 0;
  const next = addMonths(placement.issue.year, placement.issue.month, 1);
  let nextIssue = await tx.issue.findFirst({ where: { marketId: placement.marketId, year: next.year, month: next.month } });
  if (!nextIssue) {
    nextIssue = await tx.issue.create({
      data: {
        tenantId: placement.tenantId,
        marketId: placement.marketId,
        year: next.year,
        month: next.month,
        status: "OPEN",
        printDeadline: printDeadline(next.year, next.month),
        dropDate: dropDate(next.year, next.month),
      },
    });
  }
  let count = 0;
  for (const category of placement.categories) {
    const existing = await tx.categoryRenewal.findFirst({ where: { nextIssueId: nextIssue.id, categoryId: category.categoryId } });
    if (existing) continue;
    await tx.categoryRenewal.create({
      data: {
        tenantId: placement.tenantId,
        marketId: placement.marketId,
        categoryId: category.categoryId,
        advertiserId: placement.advertiserId,
        sourcePlacementId: placement.id,
        nextIssueId: nextIssue.id,
        status: "HELD",
        deadline: commitDeadline(next.year, next.month),
      },
    });
    count += 1;
  }
  void now;
  return count;
}

export async function releaseDueRenewals(tx: Tx, tenantId: string, now = new Date()) {
  const due = await tx.categoryRenewal.findMany({
    where: { tenantId, status: "HELD", deadline: { lt: now } },
    include: { issue: { include: { market: true } } },
  });
  for (const renewal of due) {
    await tx.categoryRenewal.update({ where: { id: renewal.id }, data: { status: "RELEASED" } });
    await offerBackup(tx, renewal);
  }
  return due.length;
}

export async function declineRenewal(tenantId: string, renewalId: string) {
  return withTenant(tenantId, async (tx) => {
    const renewal = await tx.categoryRenewal.findFirst({ where: { id: renewalId, tenantId, status: "HELD" }, include: { issue: { include: { market: true } } } });
    if (!renewal) return { ok: false as const, error: "That hold is not open." };
    await tx.categoryRenewal.update({ where: { id: renewal.id }, data: { status: "RELEASED" } });
    await offerBackup(tx, renewal);
    return { ok: true as const };
  });
}

async function offerBackup(tx: Tx, renewal: { id: string; tenantId: string; marketId: string; categoryId: string; issue: { year: number; month: number; market: { name: string } } }) {
  const entry = await tx.waitlistEntry.findFirst({
    where: { tenantId: renewal.tenantId, marketId: renewal.marketId, categoryId: renewal.categoryId, status: "WAITING" },
    orderBy: { createdAt: "asc" },
  });
  const category = await tx.category.findFirst({ where: { id: renewal.categoryId } });
  if (!entry) return;
  await tx.waitlistEntry.update({ where: { id: entry.id }, data: { status: "OFFERED" } });
  await tx.categoryRenewal.update({ where: { id: renewal.id }, data: { status: "OFFERED" } });
  const month = monthName(renewal.issue.year, renewal.issue.month);
  await sendEmail({
    tenantId: renewal.tenantId,
    to: entry.email,
    subject: `${category?.name ?? "A category"} is open on ${renewal.issue.market.name}`,
    html: `<p>${entry.contactName || entry.businessName}, the ${category?.name ?? "category"} spot on the ${month} ${renewal.issue.market.name} is available.</p><p>The $50 deposit is not refundable and is credited to the first month. You can also pay the full price. Reply through the booking page for ${renewal.issue.market.name} and mention this offer.</p>`,
    kind: "CONTACT",
  });
}

export function placementFilled(placement: {
  comped: boolean;
  balancePaid: boolean;
  subscribed: boolean;
  status: string;
  creative: { approvedVariant: number | null } | null;
  occupancies: { id: string }[];
}) {
  return spotIsFilled({
    comped: placement.comped,
    balancePaid: placement.balancePaid,
    subscribed: placement.subscribed,
    status: placement.status,
    approved: placement.creative?.approvedVariant != null,
  });
}

export async function alertUnreadyIssues(tx: Tx, tenantId: string, now = new Date()) {
  if (!shouldAlertBeforePrint(now)) return 0;
  const current = currentPublication(now);
  const issues = await tx.issue.findMany({
    where: { tenantId, year: current.year, month: current.month, status: { in: ["OPEN", "LOCKED"] } },
    include: { market: true, placements: { include: { creative: true, occupancies: true } } },
  });
  let sent = 0;
  for (const issue of issues) {
    const filled = issue.placements.filter(placementFilled).reduce((sum, placement) => sum + placement.occupancies.length, 0);
    if (cardIsFull([filled]) && issue.approvedAt) continue;
    await notifyOwner(
      tenantId,
      `Print review · ${issue.market.name} ${monthName(issue.year, issue.month)}`,
      `<p>${issue.market.name} has ${filled} of 16 spots filled with an approved ad that is paid or comped. Chuck has not approved it for print. Nothing ships with an open spot. The deadline is the 23rd.</p>`,
    );
    sent += 1;
  }
  return sent;
}

export async function runDailyCycle(now = new Date()) {
  const { loadDirectory } = await import("@/lib/tenancy/directory");
  const directory = await loadDirectory();
  let issues = 0;
  let released = 0;
  let alerts = 0;
  for (const tenant of directory) {
    const markets = tenant.markets.filter((market) => market.status === "ACTIVE");
    await withTenant(tenant.id, async (tx) => {
      for (const market of markets) issues += (await ensureIssues(tx, tenant.id, market.id, now)).length;
      released += await releaseDueRenewals(tx, tenant.id, now);
      alerts += await alertUnreadyIssues(tx, tenant.id, now);
    });
  }
  return { issuesCreated: issues, renewalsReleased: released, alerts };
}

/**
 * Categories held for next month by returning advertisers. Their own HELD renewals
 * (`forUserId`) are not blocks for that user, so they can rebook their own category.
 * Advertiser rows are per booking, so match through every Advertiser the user owns.
 */
export async function renewalBlocks(tx: Tx, issueId: string, forUserId?: string) {
  const own = forUserId ? await tx.advertiser.findMany({ where: { userId: forUserId }, select: { id: true } }) : [];
  const rows = await tx.categoryRenewal.findMany({
    where: {
      nextIssueId: issueId,
      OR: [
        // OFFERED means the hold was released to the waitlist, so it blocks everyone.
        { status: { in: ["OFFERED", "COMMITTED"] } },
        { status: "HELD", ...(own.length ? { advertiserId: { notIn: own.map((row) => row.id) } } : {}) },
      ],
    },
    select: { categoryId: true },
  });
  return rows.map((row) => row.categoryId);
}

export function mergeBlocks(heldIds: string[], renewalIds: string[], conflicts: { categoryId: string; otherId: string }[]) {
  return [...blockedCategoryIds([...heldIds, ...renewalIds], conflicts)];
}
