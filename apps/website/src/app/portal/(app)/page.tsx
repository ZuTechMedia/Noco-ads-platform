import Link from "next/link";
import { declineRenewalAction, previewWeekly } from "@/app/actions/portal";
import { balanceAction } from "@/app/actions/public";
import { ActivityChart } from "@/components/activity-chart";
import { PipelineSteps } from "@/components/pipeline-steps";
import { paidInFull } from "@/lib/pipeline/stages";
import { effectiveIssueStatus } from "@/lib/catalog";
import { currentSession } from "@/lib/auth/guards";
import { loadAdvertiserPlacements } from "@/lib/booking/service";
import { withTenant } from "@/lib/db";
import { aggregateEvents, recentDayKeys } from "@/lib/tracking/stats";
import { formatDateTime, formatMoney } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";
import { redirect } from "next/navigation";

export const metadata = { title: "Portal" };

export default async function PortalHome({ searchParams }: { searchParams: Promise<{ report?: string; error?: string }> }) {
  const [session, site, query] = await Promise.all([currentSession(), getSite(), searchParams]);
  if (!session || site.type === "unknown") redirect("/portal/login");
  const placements = (await loadAdvertiserPlacements(site.tenant.id, session.sub)).filter((item) => session.role !== "ADVERTISER" || item.advertiser.userId === session.sub);
  const mine = session.role === "ADVERTISER" ? placements : placements.filter((item) => item.advertiser.userId === session.sub);
  const days = recentDayKeys(7);
  const linkIds = mine.map((item) => item.trackingLink?.id).filter((id): id is string => Boolean(id));
  const events = linkIds.length
    ? await withTenant(site.tenant.id, (tx) => tx.trackingEvent.findMany({ where: { tenantId: site.tenant.id, trackingLinkId: { in: linkIds } } }))
    : [];
  const advertiserIds = mine.map((placement) => placement.advertiserId);
  const renewals = advertiserIds.length
    ? await withTenant(site.tenant.id, (tx) => tx.categoryRenewal.findMany({ where: { tenantId: site.tenant.id, advertiserId: { in: advertiserIds }, status: { in: ["HELD", "COMMITTED", "OFFERED", "RELEASED"] } }, include: { issue: true }, orderBy: { deadline: "asc" } }))
    : [];
  const stats = aggregateEvents(events.map((event) => ({ type: event.type, occurredAt: event.occurredAt })), days);
  const color = site.type === "market" ? site.market.primaryColor : site.tenant.primaryColor;
  const balanceDue = mine.filter(
    (placement) => placement.status === "HELD" && placement.depositPaid && !paidInFull(placement) && effectiveIssueStatus(placement.issue) === "OPEN",
  );
  return (
    <div>
      <h1 className="font-serif text-4xl">This week</h1>
      {renewals.length ? (
        <section className="mt-6 rounded-2xl bg-white p-4">
          <h2 className="font-serif text-2xl">Category holds</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            {renewals.map((renewal) => (
              <li key={renewal.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{renewal.status} until {formatDateTime(renewal.deadline)}. Pay the deposit or the full price on the next booking to keep it.</span>
                {renewal.status === "HELD" ? <form action={declineRenewalAction}><input type="hidden" name="id" value={renewal.id} /><button type="submit">I will not renew</button></form> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {balanceDue.length ? (
        <section className="mt-6 rounded-2xl bg-white p-4">
          <h2 className="font-serif text-2xl">Balance due</h2>
          <ul className="mt-3 grid gap-3 text-sm">
            {balanceDue.map((placement) => (
              <li key={placement.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{placement.issue.market.name} · {placement.product.name} · {formatMoney(Math.max(0, placement.priceCents - placement.depositCents))} due before {formatDateTime(placement.issue.printDeadline)}</span>
                <form action={balanceAction}>
                  <input type="hidden" name="placementId" value={placement.id} />
                  <button className="rounded-full bg-[var(--button)] px-4 py-2 text-sm font-semibold text-[var(--button-ink)]" type="submit">Pay the balance</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {query.report ? <p className="mt-3 rounded-xl bg-white p-3 text-sm" role="status">Weekly summary stored. Open Admin → Emails to read it, or check the inbox if Resend is configured.</p> : null}
      {query.error ? <p className="mt-3 text-sm text-red-800">{query.error}</p> : null}
      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Scans", stats.scans],
          ["Views", stats.views],
          ["Calls", stats.calls],
          ["Website", stats.websiteClicks],
          ["Directions", stats.directionClicks],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-xl bg-white p-4">
            <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
            <dd className="font-serif text-3xl">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 rounded-2xl bg-white p-4">
        <ActivityChart data={stats.byDay.map((day) => ({ date: day.date.slice(5), total: day.total }))} color={color} />
        <table className="mt-4 w-full text-left text-sm">
          <caption className="sr-only">Daily counts</caption>
          <thead><tr><th>Date</th><th>Scans</th><th>Views</th><th>Calls</th><th>Website</th><th>Directions</th></tr></thead>
          <tbody>
            {stats.byDay.map((day) => (
              <tr key={day.date} className="border-t border-[var(--line)]">
                <td>{day.date}</td><td>{day.scans}</td><td>{day.views}</td><td>{day.calls}</td><td>{day.websiteClicks}</td><td>{day.directionClicks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">Busiest days: {stats.topDays.map((day) => `${day.date} (${day.total})`).join(", ") || "none yet"}.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a className="rounded-full border border-[var(--line)] px-4 py-2 text-sm" href="/api/portal/export">Download CSV</a>
        {mine[0] ? (
          <form action={previewWeekly}>
            <input type="hidden" name="placementId" value={mine[0].id} />
            <button className="rounded-full bg-[var(--button)] px-4 py-2 text-sm font-semibold text-[var(--button-ink)]" type="submit">Generate weekly email</button>
          </form>
        ) : <p className="text-sm">Reserve a category before stats can attach to an ad.</p>}
      </div>
      <ul className="mt-8 grid gap-4">
        {mine.map((placement) => (
          <li key={placement.id} className="rounded-xl bg-white p-4 text-sm">
            <Link href={`/portal/onboarding?placement=${placement.id}`} className="font-semibold">{placement.advertiser.businessName}</Link>
            <span className="text-muted"> · {placement.issue.market.name} · {placement.product.name}</span>
            <div className="mt-3">
              <PipelineSteps input={{
                depositPaid: placement.depositPaid,
                onboarding: placement.onboarding?.status === "SUBMITTED" ? "submitted" : placement.onboarding ? "draft" : "missing",
                creativeReady: Boolean(placement.creative),
                approved: placement.creative?.approvedVariant != null,
                paidInFull: paidInFull(placement),
                socialSent: placement.socialPackage?.status === "SENT",
              }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
