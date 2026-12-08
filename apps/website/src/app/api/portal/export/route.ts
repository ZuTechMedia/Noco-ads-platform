import { currentSession } from "@/lib/auth/guards";
import { loadAdvertiserPlacements } from "@/lib/booking/service";
import { withTenant } from "@/lib/db";
import { aggregateEvents, recentDayKeys, statsToCsv } from "@/lib/tracking/stats";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET() {
  const [session, site] = await Promise.all([currentSession(), getSite()]);
  if (!session || site.type === "unknown" || session.tenantId !== site.tenant.id) return new Response("Forbidden", { status: 403 });
  const placements = await loadAdvertiserPlacements(site.tenant.id, session.sub);
  const linkIds = placements.map((item) => item.trackingLink?.id).filter((id): id is string => Boolean(id));
  const events = linkIds.length
    ? await withTenant(site.tenant.id, (tx) => tx.trackingEvent.findMany({ where: { tenantId: site.tenant.id, trackingLinkId: { in: linkIds } } }))
    : [];
  const csv = statsToCsv(aggregateEvents(events.map((event) => ({ type: event.type, occurredAt: event.occurredAt })), recentDayKeys(30)));
  return new Response(csv, {
    headers: { "content-type": "text/csv", "content-disposition": "attachment; filename=postcard-stats.csv" },
  });
}
