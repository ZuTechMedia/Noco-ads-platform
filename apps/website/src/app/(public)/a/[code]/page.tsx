import { notFound } from "next/navigation";
import { TrackLink } from "@/components/track-link";
import { recordEvent, loadTracking } from "@/lib/tracking/record";
import { offerLinkLabel } from "@/lib/consumer/card";
import { externalUrl, telHref } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";
import { showDemoAdvertisers } from "@/lib/view/selectors";

export default async function TrackingLanding({ params }: { params: Promise<{ code: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") notFound();
  const { code } = await params;
  const link = await loadTracking(site.tenant.id, code);
  if (!link) notFound();
  const ad = link.placement.advertiser;
  if (ad.isDemo && !showDemoAdvertisers()) notFound();
  if (link.placement.status === "RELEASED") {
    return <div className="mx-auto max-w-lg px-4 py-12"><h1 className="font-serif text-4xl">This ad is no longer on the card.</h1></div>;
  }
  await recordEvent(site.tenant.id, code, "PAGE_VIEW");
  const dial = telHref(ad.callTrackingNumber || ad.phone);
  const market = link.placement.issue.market.name;
  const siteLabel = offerLinkLabel(ad.offer, ad.website);
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <p className="text-xs tracking-[0.16em] uppercase text-muted">{market} digital postcard</p>
      <h1 className="mt-2 font-serif text-5xl">{ad.businessName}</h1>
      <p className="mt-2 text-sm text-muted">{link.placement.categories.map((item) => item.category.name).join(", ")} · {link.placement.product.name}</p>
      {ad.offer ? <p className="mt-4 rounded-xl border border-dashed border-[var(--brand)] p-4 text-lg">{ad.offer}</p> : null}
      {ad.description ? <p className="mt-4">{ad.description}</p> : null}
      <div className="mt-6 grid gap-2">
        {dial ? <TrackLink className="min-h-11 rounded-full bg-[var(--button)] px-4 py-3 text-center font-semibold text-[var(--button-ink)]" code={code} type="CALL_CLICK" href={dial}>Call {ad.businessName}</TrackLink> : null}
        {siteLabel ? <TrackLink className="min-h-11 rounded-full border border-[var(--line)] px-4 py-3 text-center" code={code} type="WEBSITE_CLICK" href={externalUrl(ad.website)}>{siteLabel}</TrackLink> : null}
        {ad.address ? <TrackLink className="min-h-11 rounded-full border border-[var(--line)] px-4 py-3 text-center" code={code} type="DIRECTION_CLICK" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ad.address)}`}>Directions</TrackLink> : null}
      </div>
    </div>
  );
}
