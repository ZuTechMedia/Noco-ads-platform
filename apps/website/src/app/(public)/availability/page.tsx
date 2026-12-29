import { effectiveIssueStatus } from "@/lib/catalog";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentSession } from "@/lib/auth/guards";
import { loadBoard } from "@/lib/booking/service";
import { formatMoney, monthName } from "@/lib/format";
import { devPreview, getSite } from "@/lib/tenancy/get-site";
import { crossSiteHref } from "@/lib/tenancy/urls";
import { categoryRows, facesFor } from "@/lib/view/selectors";

export const metadata = { title: "Availability" };

export default async function AvailabilityPage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const session = await currentSession();
  if (!session || session.tenantId !== site.tenant.id) redirect("/portal/login?next=/availability");
  const [board, dev] = await Promise.all([loadBoard(site.tenant.id), devPreview()]);
  const markets = site.type === "market" ? board.markets.filter((market) => market.id === site.market.id) : board.markets.filter((market) => market.status === "ACTIVE");
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-serif text-5xl">Category availability</h1>
      <p className="mt-3 max-w-2xl text-muted">Every specialty this company sells, highest lifetime value first. Open means that exact category is free. Held means the $50 deposit has it. Booked means the size is paid. A narrower specialty stays open unless admin marked it as a conflict. The postcard still has 16 physical spots.</p>
      <div className="mt-8 grid gap-8">
        {markets.map((market) => {
          const issue = board.issues.find((item) => item.marketId === market.id && effectiveIssueStatus(item) === "OPEN")
            ?? board.issues.filter((item) => item.marketId === market.id).at(-1);
          if (!issue) return null;
          const rows = categoryRows(board, market.id, issue.id, board.conflicts);
          const face = facesFor(board, market.id, issue.id);
          return (
            <section key={market.id} className="rounded-2xl border border-[var(--line)] bg-white p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-serif text-3xl">{market.name}</h2>
                  <p className="text-sm text-muted">{monthName(issue.year, issue.month)} · {rows.length} categories · {face?.inventory.standard ?? 0} standard spaces · {face?.inventory.half ?? 0} halves · {face?.inventory.double ?? 0} doubles</p>
                </div>
                <Link className="text-sm font-semibold text-[var(--brand)]" href={crossSiteHref(dev, site.tenant.hubDomain, `/book/${market.slug}`)}>Reserve on {site.tenant.name}</Link>
              </div>
              <label className="mt-4 block text-sm font-semibold">
                Categories
                <select className="mt-1 h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3" aria-label={`${market.name} categories`} defaultValue="">
                  <option value="">{rows.length} categories, A to Z</option>
                  {[...rows].sort((a, b) => a.name.localeCompare(b.name)).map((row) => (
                    <option key={row.id} value={row.id}>{row.name} — {row.status === "open" ? "Open" : "Closed"}</option>
                  ))}
                </select>
              </label>
              <p className="mt-3 text-xs text-muted">Standard {formatMoney(market.products.find((product) => product.key === "standard")?.priceCents ?? 0)} · Half {formatMoney(market.products.find((product) => product.key === "half")?.priceCents ?? 0)} · Double {formatMoney(market.products.find((product) => product.key === "double")?.priceCents ?? 0)}</p>
            </section>
          );
        })}
      </div>
    </div>
  );
}
