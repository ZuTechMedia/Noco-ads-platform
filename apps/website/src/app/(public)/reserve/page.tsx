import Link from "next/link";
import { redirect } from "next/navigation";
import { devPreview, getSite } from "@/lib/tenancy/get-site";
import { crossSiteHref } from "@/lib/tenancy/urls";

export const metadata = { title: "Reserve a category" };

export default async function ReservePage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const dev = await devPreview();
  if (site.type === "market") redirect(crossSiteHref(dev, site.tenant.hubDomain, `/book/${site.market.slug}`));
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-serif text-5xl">Choose a market</h1>
      <p className="mt-3 text-muted">Advertiser booking stays on {site.tenant.name}. Each link opens that market&apos;s reservation page.</p>
      <ul className="mt-6 grid gap-3">
        {site.tenant.markets.filter((market) => market.status === "ACTIVE").map((market) => (
          <li key={market.id}><Link className="font-semibold text-[var(--brand)]" href={`/book/${market.slug}`}>{market.name}</Link></li>
        ))}
      </ul>
    </div>
  );
}
