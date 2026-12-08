import { publicAdvertiserSelect } from "@/lib/catalog";
import { withTenant } from "@/lib/db";
import { isEventType, type EventName } from "@/lib/tracking/stats";

export async function recordEvent(tenantId: string, code: string, type: EventName) {
  if (!isEventType(type)) return null;
  return withTenant(tenantId, async (tx) => {
    const link = await tx.trackingLink.findFirst({ where: { tenantId, code } });
    if (!link) return null;
    await tx.trackingEvent.create({
      data: {
        tenantId,
        trackingLinkId: link.id,
        marketId: link.marketId,
        advertiserId: link.advertiserId,
        type,
      },
    });
    return link;
  });
}

export async function loadTracking(tenantId: string, code: string) {
  return withTenant(tenantId, (tx) =>
    tx.trackingLink.findFirst({
      where: { tenantId, code },
      include: {
        placement: {
          include: {
            advertiser: { select: publicAdvertiserSelect },
            product: true,
            categories: { include: { category: true } },
            issue: { include: { market: true } },
            creative: true,
          },
        },
      },
    }),
  );
}
