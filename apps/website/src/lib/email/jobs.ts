import { loadDirectory } from "@/lib/tenancy/directory";
import { withTenant } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { tenantReplyTo } from "@/lib/email/notify";
import { buildReportEmail } from "@/lib/email/report-copy";
import { aggregateEvents, recentDayKeys } from "@/lib/tracking/stats";
import { releaseExpiredHolds } from "@/lib/booking/service";

export async function runReports(kind: "weekly" | "monthly") {
  const directory = await loadDirectory();
  const now = new Date();
  const days = kind === "weekly" ? recentDayKeys(7, now) : previousMonthKeys(now);
  let sent = 0;
  for (const tenant of directory) {
    const groups = await withTenant(tenant.id, async (tx) => {
      const events = await tx.trackingEvent.findMany({
        where: {
          tenantId: tenant.id,
          occurredAt: { gte: new Date(`${days[0]}T00:00:00Z`), lte: new Date(`${days[days.length - 1]}T23:59:59Z`) },
        },
        include: { link: { include: { placement: { include: { advertiser: true, issue: { include: { market: true } } } } } } },
      });
      const byAdvertiser = new Map<string, typeof events>();
      for (const event of events) {
        const id = event.advertiserId;
        const list = byAdvertiser.get(id) ?? [];
        list.push(event);
        byAdvertiser.set(id, list);
      }
      return [...byAdvertiser.values()];
    });
    for (const events of groups) {
      const advertiser = events[0]?.link.placement.advertiser;
      const market = events[0]?.link.placement.issue.market;
      if (!advertiser || !market) continue;
      const stats = aggregateEvents(
        events.map((event) => ({ type: event.type, occurredAt: event.occurredAt })),
        days,
      );
      const desk = await tenantReplyTo(tenant.id);
      const report = buildReportEmail({
        kind,
        business: advertiser.businessName,
        market: market.name,
        rangeLabel: `${days[0]} to ${days[days.length - 1]}`,
        stats,
        portalUrl: `https://${market.domain ?? tenant.hubDomain}/portal`,
        contactPhone: desk.contactPhone,
        contactEmail: desk.contactEmail,
      });
      await sendEmail({
        tenantId: tenant.id,
        to: advertiser.email,
        subject: report.subject,
        html: report.html,
        kind: kind === "weekly" ? "WEEKLY_REPORT" : "MONTHLY_REPORT",
        replyTo: desk.replyTo,
      });
      sent += 1;
    }
  }
  return sent;
}

function previousMonthKeys(now: Date) {
  const denver = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver", year: "numeric", month: "2-digit" }).format(now);
  const [yearText, monthText] = denver.split("-");
  let year = Number(yearText);
  let month = Number(monthText) - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: days }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");
    return `${year}-${String(month).padStart(2, "0")}-${day}`;
  });
}

export async function releaseAllHolds() {
  const directory = await loadDirectory();
  let released = 0;
  for (const tenant of directory) {
    released += await withTenant(tenant.id, (tx) => releaseExpiredHolds(tx, tenant.id));
  }
  const { runDailyCycle } = await import("@/lib/issues/cycle");
  const cycle = await runDailyCycle();
  return { released, ...cycle };
}
