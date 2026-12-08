import { TrackLink } from "@/components/track-link";
import { offerLinkLabel } from "@/lib/consumer/card";
import { externalUrl, telHref } from "@/lib/format";

export function ConsumerOffers({
  ads,
}: {
  ads: {
    id: string;
    code: string;
    businessName: string;
    offer: string;
    phone: string;
    website: string;
    category: string;
  }[];
}) {
  if (!ads.length) return null;
  return (
    <section>
      <h2 className="font-serif text-3xl">This month&apos;s offers</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">Each offer opens the advertiser&apos;s page. Call goes straight to their phone. Both are counted for the end-of-month recap.</p>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {ads.map((ad) => {
          const site = externalUrl(ad.website);
          const label = offerLinkLabel(ad.offer, ad.website);
          const dial = telHref(ad.phone);
          return (
            <li key={ad.id} className="rounded-2xl border border-[var(--line)] bg-white p-4">
              <p className="font-serif text-2xl">{ad.businessName}</p>
              <p className="text-sm text-muted">{ad.category}</p>
              {ad.offer ? <p className="mt-3 text-lg">{ad.offer}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2">
                {dial ? (
                  <TrackLink className="inline-flex min-h-11 items-center rounded-full bg-[var(--button)] px-4 font-semibold text-[var(--button-ink)]" code={ad.code} type="CALL_CLICK" href={dial}>
                    Call
                  </TrackLink>
                ) : null}
                {site && label ? (
                  <TrackLink className="inline-flex min-h-11 items-center rounded-full border border-[var(--line)] px-4" code={ad.code} type="WEBSITE_CLICK" href={site}>
                    {label}
                  </TrackLink>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
