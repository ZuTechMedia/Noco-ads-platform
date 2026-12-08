import Link from "next/link";
import { Button } from "@/components/ui/button";
import { telHref } from "@/lib/format";
import { devPreview, getSite } from "@/lib/tenancy/get-site";
import { crossSiteHref } from "@/lib/tenancy/urls";

export const metadata = { title: "Advertise" };

export default async function AdvertisePage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const dev = await devPreview();
  const phone = site.tenant.contactPhone;
  const email = site.tenant.contactEmail;
  const reserve = site.type === "market" ? crossSiteHref(dev, site.tenant.hubDomain, `/book/${site.market.slug}`) : null;
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-serif text-5xl">Advertise</h1>
      <p className="mt-3 text-muted">Pick an open category and a spot. The deposit is not refundable: it holds that category and that spot, half, or same-row pair, and it is credited toward the first month.</p>
      <address className="mt-6 space-y-1 text-lg not-italic">
        {phone ? <a className="block" href={telHref(phone)}>{phone}</a> : null}
        {email ? <a className="block" href={`mailto:${email}`}>{email}</a> : null}
      </address>
      {reserve ? (
        <Button asChild className="mt-6"><Link href={reserve}>Reserve a category</Link></Button>
      ) : (
        <ul className="mt-6 grid gap-2">
          {site.tenant.markets.filter((market) => market.domain && market.status === "ACTIVE").map((market) => (
            <li key={market.id}>
              <Link className="font-semibold text-[var(--brand)]" href={`/book/${market.slug}`}>{market.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}