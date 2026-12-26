import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import { crossSiteHref } from "@/lib/tenancy/urls";
import type { DirectoryMarket, DirectoryTenant } from "@/lib/tenancy/hosts";

export function HubHome({
  tenant,
  markets,
  dev,
  standardPrice,
  categoryCount,
  signedIn,
}: {
  tenant: DirectoryTenant;
  markets: DirectoryMarket[];
  dev: boolean;
  standardPrice: number;
  categoryCount: number;
  signedIn: boolean;
}) {
  const active = markets.filter((market) => market.status === "ACTIVE");
  const planned = markets.filter((market) => market.status === "PLANNED");
  const homes = active[0]?.householdCount ?? 10000;
  return (
    <>
      <section className="relative overflow-hidden bg-[var(--hero)] text-white">
        <FrontRange />
        <div className="relative mx-auto max-w-6xl px-4 pb-28 pt-16 md:pt-24">
          <p className="text-xs font-semibold tracking-[0.22em] uppercase text-white/80">{tenant.regionLabel}&apos;s shared mailer</p>
          <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[0.95] md:text-7xl">
            Reach {homes.toLocaleString("en-US")}
            <span className="block font-light italic text-[var(--italic)]">local homes</span>
            for {formatMoney(standardPrice)} a month.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/85">
            {tenant.name} prints one 12×9 postcard for each Fort Collins market and mails it the first week of the month. {categoryCount} local categories share the card. Yours is exclusive.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="paper" size="lg"><Link href={signedIn ? "/availability" : "/portal/login"}>{signedIn ? "Check category availability" : "Portal login"}</Link></Button>
            <Button asChild variant="outline" size="lg" className="border-white/40 text-white"><Link href="/how-it-works">See how it works</Link></Button>
          </div>
        </div>
      </section>
      <section className="relative z-10 mx-auto -mt-16 max-w-6xl px-4">
        <video
          className="aspect-video w-full rounded-2xl bg-[#10233f] shadow-xl"
          controls
          playsInline
          preload="metadata"
          poster="/video/noco-home-poster.jpg"
          aria-label="NOCO Ads Company: one exclusive postcard category in front of 10,000 homes"
        >
          <source src="/video/noco-home.mp4" type="video/mp4" />
        </video>
        <p className="mt-3 text-sm text-muted">One exclusive category, mailed the first week. Scan the card for the live offers.</p>
      </section>
      <section className="relative z-10 mx-auto mt-8 grid max-w-6xl grid-cols-2 overflow-hidden rounded-2xl bg-[var(--stat)] text-white md:grid-cols-4">
        {[
          [homes.toLocaleString("en-US"), "Homes reached"],
          [formatMoney(standardPrice), "Standard ad / month"],
          [String(categoryCount), "Categories"],
          ["1st week", "Monthly delivery"],
        ].map(([value, label]) => (
          <div key={label} className="border border-white/10 px-4 py-5">
            <p className="font-serif text-3xl">{value}</p>
            <p className="mt-1 text-xs tracking-wide uppercase text-white/70">{label}</p>
          </div>
        ))}
      </section>
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-serif text-4xl">Fort Collins markets</h2>
          <Link href="/markets" className="text-sm font-semibold text-[var(--brand)]">All markets</Link>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {active.map((market) => (
            <Link key={market.id} href={crossSiteHref(dev, market.domain || tenant.hubDomain)} className="rounded-2xl border border-[var(--line)] bg-white p-5 hover:border-[var(--brand)]">
              <p className="text-xs tracking-[0.16em] uppercase text-muted">{market.zips.join(" · ")}</p>
              <h3 className="mt-2 font-serif text-3xl text-[var(--ink)]">{market.name}</h3>
              <p className="mt-2 text-sm text-muted">{market.tagline}</p>
              <p className="mt-3 text-sm font-semibold text-[var(--brand)]">See this month&apos;s card</p>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted">Planned next: {planned.map((market) => market.city).join(", ")}.</p>
      </section>
    </>
  );
}

function FrontRange() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-80" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice">
      <path d="M0 430 L180 250 L320 360 L470 180 L640 340 L820 160 L980 300 L1200 210 L1200 700 L0 700 Z" fill="#16385f" />
      <path d="M0 500 L220 390 L400 470 L610 340 L780 450 L980 360 L1200 430 L1200 700 L0 700 Z" fill="#1d4e7a" />
      <g fill="#245c3a" opacity="0.9">
        {Array.from({ length: 18 }).map((_, index) => (
          <circle key={index} cx={40 + (index % 9) * 130} cy={520 + (index % 3) * 28} r={10 + (index % 4) * 3} />
        ))}
      </g>
      <g stroke="#d7e6f5" strokeWidth="1" opacity="0.35">
        {Array.from({ length: 8 }).map((_, index) => (
          <line key={`h${index}`} x1="0" x2="1200" y1={540 + index * 18} y2={540 + index * 18} />
        ))}
        {Array.from({ length: 14 }).map((_, index) => (
          <line key={`v${index}`} y1="520" y2="700" x1={30 + index * 86} x2={30 + index * 86} />
        ))}
      </g>
    </svg>
  );
}
