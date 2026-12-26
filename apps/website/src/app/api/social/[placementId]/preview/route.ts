import { canPortal, currentSession } from "@/lib/auth/guards";
import { platformsFromUrls, sizesForPlatforms } from "@/lib/creative/social-pack";
import { withTenant } from "@/lib/db";
import { renderSocialPng } from "@/lib/creative/render";
import { ownAdSocialPng } from "@/lib/pipeline/service";
import { paidInFull } from "@/lib/pipeline/stages";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET(request: Request, context: { params: Promise<{ placementId: string }> }) {
  const placement = await loadOwned(await context.params);
  if (!placement) return new Response("Forbidden", { status: 403 });
  if (placement.creative?.approvedVariant == null || !paidInFull(placement)) return new Response("Social files wait for an approved ad and payment in full.", { status: 402 });
  const allowed = sizesForPlatforms(placement.onboarding ? platformsFromUrls(placement.onboarding) : []);
  const size = allowed.find((item) => item.id === new URL(request.url).searchParams.get("size")) ?? allowed[0];
  if (!size) return new Response("No social pages were submitted.", { status: 404 });
  const png = await renderPlacementSocial(placement, size.width, size.height, placement.creative.approvedVariant);
  return new Response(new Uint8Array(png), { headers: { "content-type": "image/png" } });
}

export async function loadOwned(params: { placementId: string }) {
  const [site, session] = await Promise.all([getSite(), currentSession()]);
  if (site.type === "unknown" || !session || !canPortal(session, site.tenant.id)) return null;
  const placement = await withTenant(site.tenant.id, (tx) =>
    tx.placement.findFirst({
      where: { id: params.placementId, tenantId: site.tenant.id },
      include: { advertiser: true, product: true, issue: { include: { market: true } }, creative: true, trackingLink: true, onboarding: true },
    }),
  );
  if (!placement) return null;
  if (session.role === "ADVERTISER" && placement.advertiser.userId !== session.sub) return null;
  return placement;
}

export async function renderPlacementSocial(
  placement: NonNullable<Awaited<ReturnType<typeof loadOwned>>>,
  width: number,
  height: number,
  variant: number,
) {
  if (variant === 3) return ownAdSocialPng(placement.id, width, height, placement.issue.market.paperColor);
  return renderSocialPng({
    width,
    height,
    variant,
    business: placement.advertiser.businessName,
    market: placement.issue.market.name,
    headline: placement.creative?.headline || placement.advertiser.businessName,
    body: placement.creative?.body || "",
    offer: placement.creative?.offer || placement.advertiser.offer,
    phone: placement.creative?.phone || placement.advertiser.phone,
    website: placement.creative?.website || placement.advertiser.website,
    brand: placement.issue.market.primaryColor,
    accent: placement.issue.market.accentColor,
    ink: placement.issue.market.inkColor,
    paper: placement.issue.market.paperColor,
  });
}
