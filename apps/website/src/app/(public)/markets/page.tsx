import Link from "next/link";
import { devPreview, getSite } from "@/lib/tenancy/get-site";
import { crossSiteHref } from "@/lib/tenancy/urls";

export const metadata = { title: "Markets" };

export default async function MarketsPage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const dev = await devPreview();
  const markets = site.tenant.markets;
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-serif text-5xl">Markets</h1>
      <p className="mt-3 max-w-2xl text-muted">Active markets have their own domains. Planned cities are on the list and do not mail yet. The map is a schematic, not to scale.</p>
      <Schematic />
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {markets.map((market) => (
          <article key={market.id} className="rounded-2xl border border-[var(--line)] bg-white p-5">
            <p className="text-xs uppercase tracking-wide text-muted">{market.status === "ACTIVE" ? "Mailing" : "Planned"} · {market.city}</p>
            <h2 className="mt-1 font-serif text-3xl">{market.name}</h2>
            <p className="mt-2 text-sm text-muted">{market.description}</p>
            <p className="mt-2 text-sm">ZIP {market.zips.join(", ") || "to be chosen"} · about {market.householdCount.toLocaleString("en-US")} homes</p>
            {market.domain && market.status === "ACTIVE" ? (
              <Link className="mt-3 inline-block text-sm font-semibold text-[var(--brand)]" href={crossSiteHref(dev, market.domain)}>
                {market.domain}
              </Link>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}

function Schematic() {
  const dots = [
    ["Fort Collins", 32, 22],
    ["Timnath", 48, 30],
    ["Windsor", 58, 40],
    ["Loveland", 34, 48],
    ["Greeley", 72, 46],
    ["Johnstown", 50, 58],
    ["Berthoud", 30, 66],
  ];
  return (
    <svg viewBox="0 0 100 80" className="mt-8 h-64 w-full rounded-2xl bg-[var(--brand-deep)]" role="img" aria-label="Schematic of Northern Colorado markets">
      {dots.map(([label, x, y]) => (
        <g key={label as string}>
          <circle cx={x} cy={y} r="1.6" fill="#F4C56D" />
          <text x={Number(x) + 2.2} y={Number(y) + 1} fill="white" fontSize="3">{label as string}</text>
        </g>
      ))}
    </svg>
  );
}
