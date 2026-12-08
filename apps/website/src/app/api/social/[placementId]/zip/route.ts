import { suggestedCaptions } from "@/lib/creative/render";
import { platformsFromUrls, postingSchedule, sizesForPlatforms } from "@/lib/creative/social-pack";
import { buildZip } from "@/lib/creative/zip";
import { monthName } from "@/lib/format";
import { paidInFull } from "@/lib/pipeline/stages";
import { loadOwned, renderPlacementSocial } from "@/app/api/social/[placementId]/preview/route";

export async function GET(_request: Request, context: { params: Promise<{ placementId: string }> }) {
  const placement = await loadOwned(await context.params);
  if (!placement) return new Response("Forbidden", { status: 403 });
  if (placement.creative?.approvedVariant == null || !paidInFull(placement)) {
    return new Response("Social files wait for an approved ad and payment in full.", { status: 402 });
  }
  const sizes = sizesForPlatforms(placement.onboarding ? platformsFromUrls(placement.onboarding) : []);
  if (!sizes.length) return new Response("No social pages were submitted.", { status: 404 });
  const domain = placement.issue.market.domain || "nocoadsco.com";
  const url = placement.trackingLink ? `https://${domain}/r/${placement.trackingLink.code}` : `https://${domain}`;
  const captions = suggestedCaptions({
    business: placement.advertiser.businessName,
    offer: placement.creative?.offer || placement.advertiser.offer,
    market: placement.issue.market.name,
    url,
  });
  const files: { name: string; data: Buffer | string }[] = [];
  for (const size of sizes) {
    const png = await renderPlacementSocial(placement, size.width, size.height, placement.creative.approvedVariant);
    files.push({ name: `${size.id}-${size.width}x${size.height}.png`, data: png });
  }
  files.push({ name: "captions.txt", data: captions.join("\n\n") });
  files.push({ name: "schedule.txt", data: postingSchedule({ monthLabel: monthName(placement.issue.year, placement.issue.month), platforms: platformsFromUrls(placement.onboarding!) }) });
  const zip = await buildZip(files);
  return new Response(new Uint8Array(zip), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${placement.advertiser.businessName.replaceAll(" ", "-").toLowerCase()}-social.zip"`,
    },
  });
}
