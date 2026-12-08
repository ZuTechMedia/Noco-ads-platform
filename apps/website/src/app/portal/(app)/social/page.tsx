import Link from "next/link";
import { currentSession } from "@/lib/auth/guards";
import { loadAdvertiserPlacements } from "@/lib/booking/service";
import { suggestedCaptions } from "@/lib/creative/render";
import { platformsFromUrls, postingSchedule, sizesForPlatforms } from "@/lib/creative/social-pack";
import { monthName } from "@/lib/format";
import { paidInFull } from "@/lib/pipeline/stages";
import { getSite } from "@/lib/tenancy/get-site";
import { redirect } from "next/navigation";

export const metadata = { title: "Social" };

export default async function SocialPage({ searchParams }: { searchParams: Promise<{ placement?: string }> }) {
  const [session, site, query] = await Promise.all([currentSession(), getSite(), searchParams]);
  if (!session || site.type === "unknown") redirect("/portal/login");
  const placements = await loadAdvertiserPlacements(site.tenant.id, session.sub);
  const placement = placements.find((item) => item.id === query.placement) ?? placements.find((item) => item.creative?.approvedVariant != null) ?? placements[0];
  if (!placement) return <p>Reserve a spot before social files can be made.</p>;
  const approved = placement.creative?.approvedVariant != null;
  const paid = paidInFull(placement);
  const platforms = placement.onboarding ? platformsFromUrls(placement.onboarding) : [];
  const month = monthName(placement.issue.year, placement.issue.month);
  if (!approved || !paid) {
    return (
      <div>
        <h1 className="font-serif text-4xl">Social</h1>
        <p className="mt-3 max-w-2xl">Social images are made only after the postcard ad is approved and the size is paid in full. The deposit holds the spot. The balance is the rest of the {placement.product.name.toLowerCase()} price.</p>
        {!approved ? <p className="mt-3"><Link className="font-semibold text-[var(--brand)]" href={`/portal/creative?placement=${placement.id}`}>Choose an ad first</Link></p> : null}
        {approved && !paid ? <p className="mt-3"><Link className="font-semibold text-[var(--brand)]" href="/portal">Pay the balance from your portal home</Link></p> : null}
      </div>
    );
  }
  const sizes = sizesForPlatforms(platforms);
  const domain = placement.issue.market.domain || site.tenant.hubDomain;
  const url = placement.trackingLink ? `https://${domain}/r/${placement.trackingLink.code}` : `https://${domain}`;
  const captions = suggestedCaptions({
    business: placement.advertiser.businessName,
    offer: placement.creative?.offer || placement.advertiser.offer,
    market: placement.issue.market.name,
    url,
  });
  return (
    <div>
      <h1 className="font-serif text-4xl">Social</h1>
      <p className="mt-2 max-w-2xl text-sm text-[#5c564e]">These match the approved postcard. They are only for the pages on the onboarding form. The same zip is emailed when both the ad and the payment are in.</p>
      {sizes.length ? <a className="mt-4 inline-block rounded-full bg-[var(--button)] px-4 py-2 text-sm font-semibold text-[var(--button-ink)]" href={`/api/social/${placement.id}/zip`}>Download zip</a> : <p className="mt-4">No Facebook, Instagram, TikTok, or LinkedIn page was submitted, so there is nothing to package.</p>}
      <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-white p-4 text-sm">{postingSchedule({ monthLabel: month, platforms })}</pre>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {sizes.map((size) => (
          <figure key={size.id} className="rounded-xl bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={size.label} src={`/api/social/${placement.id}/preview?size=${size.id}`} className="max-h-80 w-full object-contain bg-[var(--paper)]" />
            <figcaption className="mt-2 text-sm">{size.label} · {size.width}×{size.height}</figcaption>
          </figure>
        ))}
      </div>
      <h2 className="mt-8 font-serif text-2xl">Captions</h2>
      <ul className="mt-3 grid gap-3">
        {captions.map((caption) => <li key={caption} className="rounded-xl bg-white p-3 text-sm">{caption}</li>)}
      </ul>
    </div>
  );
}
