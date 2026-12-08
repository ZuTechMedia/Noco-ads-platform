import Link from "next/link";
import { loadBoard } from "@/lib/booking/service";
import { effectiveIssueStatus } from "@/lib/catalog";
import { formatMoney, monthName } from "@/lib/format";
import { summarizeRevenue } from "@/lib/payments/revenue";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Admin" };

export default async function AdminHome() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const board = await loadBoard(site.tenant.id);
  const units = board.tenant?.breakEvenSlots ?? site.tenant.breakEvenSlots;
  const active = board.markets.filter((market) => market.status === "ACTIVE");
  return (
    <div>
      <h1 className="font-serif text-4xl">Issue decisions</h1>
      <p className="mt-2 max-w-2xl text-sm text-[#5c564e]">Break-even is {units} standard ads. A half or a double counts as its own price, so the line is {units} × the market&apos;s standard price. Deposits are not enough to print.</p>
      <div className="mt-6 grid gap-4">
        {active.map((market) => {
          const issue = board.issues.find((item) => item.marketId === market.id && effectiveIssueStatus(item) === "OPEN")
            ?? board.issues.filter((item) => item.marketId === market.id).at(-1);
          if (!issue) return null;
          const standard = market.products.find((product) => product.key === "standard")?.priceCents ?? 0;
          const summary = summarizeRevenue(issue.placements, standard, units);
          const go = summary.decision === "GO";
          return (
            <article key={market.id} className="rounded-2xl bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl">{market.name}</h2>
                  <p className="text-sm text-[#5c564e]">{monthName(issue.year, issue.month)} · {issue.placements.length} ads on the card</p>
                </div>
                <p className={`rounded-full px-3 py-1 text-sm font-semibold ${go ? "bg-[#1f6b45] text-white" : "bg-[#8a3b12] text-white"}`}>{summary.decision === "GO" ? "Go" : "No-go"}</p>
              </div>
              <p className="mt-4 font-serif text-4xl">{formatMoney(summary.paidCents)} <span className="text-lg text-[#5c564e]">paid of {formatMoney(summary.goalCents)}</span></p>
              <p className="text-sm text-[#5c564e]">Held with a deposit: {formatMoney(summary.heldCents)}. Paid revenue equals {summary.equivalents.toFixed(1)} standard ads.</p>
              <Link className="mt-3 inline-block text-sm font-semibold" href={`/admin/issues/${issue.id}`}>Open the issue builder</Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
