import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { DirectoryMarket } from "@/lib/tenancy/hosts";
import { effectiveIssueStatus } from "@/lib/catalog";
import { formatDate, monthName } from "@/lib/format";

export function MarketHero({ market }: { market: DirectoryMarket }) {
  const zips = market.zips.join(" & ");
  if (market.themeKey === "dispatch") {
    return (
      <section className="border-b border-[var(--line)] bg-[var(--paper)]">
        <div className="bg-[var(--hero)] text-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 text-xs tracking-[0.18em] uppercase">
            <span>{market.city}</span>
            <span>ZIP {zips}</span>
          </div>
        </div>
        <div className="mx-auto max-w-3xl px-4 py-12 text-center">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[var(--brand)]">Monthly neighborhood postcard · {market.city}</p>
          <h1 className="mt-4 font-serif text-5xl text-[var(--ink)] md:text-6xl">{market.name}</h1>
          <p className="mt-3 font-serif text-2xl">{market.tagline}</p>
          <p className="mx-auto mt-4 max-w-xl text-muted">{market.description}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild variant="outline" size="lg"><Link href="/">This month&apos;s card</Link></Button>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="bg-[var(--hero)] text-white">
      <div className="mx-auto max-w-6xl px-4 py-16">
        <p className="text-xs tracking-[0.2em] uppercase text-white/70">{market.city} · ZIP {zips}</p>
        <h1 className="mt-3 max-w-3xl font-serif text-5xl leading-none md:text-7xl">{market.name}</h1>
        <p className="mt-4 max-w-xl font-serif text-2xl text-[var(--italic)]">{market.tagline}</p>
        <p className="mt-4 max-w-xl text-white/80">{market.description}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" variant="outline" className="border-white/40 text-white"><Link href="/">This month&apos;s card</Link></Button>
        </div>
      </div>
    </section>
  );
}

export function Timeline({
  issues,
}: {
  issues: { id: string; year: number; month: number; status: string; printDeadline: Date; dropDate: Date }[];
}) {
  return (
    <ol className="grid gap-3 md:grid-cols-3">
      {issues.map((issue) => (
        <li key={issue.id} className="rounded-2xl border border-[var(--line)] bg-white p-4">
          <p className="text-xs tracking-wide uppercase text-muted">{issueStatusLabel(issue)}</p>
          <h3 className="mt-1 font-serif text-2xl">{monthName(issue.year, issue.month)}</h3>
          <p className="mt-2 text-sm">Drop {formatDate(issue.dropDate)}</p>
          <p className="text-sm text-muted">Print deadline {formatDate(issue.printDeadline)}</p>
        </li>
      ))}
    </ol>
  );
}

/** Past its print deadline an issue reads "Locked" even before the cron flips it. */
function issueStatusLabel(issue: { status: string; printDeadline: Date }) {
  const status = effectiveIssueStatus(issue);
  return status === "OPEN" ? "Open" : status === "LOCKED" ? "Locked" : "Mailed";
}
