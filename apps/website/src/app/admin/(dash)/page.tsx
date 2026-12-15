import Link from "next/link";
import { loadBoard } from "@/lib/booking/service";
import { effectiveIssueStatus } from "@/lib/catalog";
import { formatMoney, monthName } from "@/lib/format";
import { placementFilled } from "@/lib/issues/cycle";
import { CARD_SPOTS } from "@/lib/issues/fill";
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
      <p className="mt-2 max-w-2xl text-sm text-[#5c564e]">A card is ready for Chuck&apos;s print approval when all 16 spots have an approved ad that is paid in full or comped. The print deadline is the 23rd. Nothing is sent to print before that approval.</p>
      <div className="mt-6 grid gap-4">
        {active.map((market) => {
          const issue = board.issues.find((item) => item.marketId === market.id && effectiveIssueStatus(item) === "OPEN")
            ?? board.issues.filter((item) => item.marketId === market.id).at(-1);
          if (!issue) return null;
          const standard = market.products.find((product) => product.key === "standard")?.priceCents ?? 0;
          const summary = summarizeRevenue(issue.placements, standard, units);
          const filled = issue.placements.filter((placement) => placementFilled({ ...placement, creative: placement.creative ? { approvedVariant: placement.creative.approvedVariant } : null })).reduce((sum, placement) => sum + placement.occupancies.length, 0);
          const ready = filled >= CARD_SPOTS;
          return (
            <article key={market.id} className="rounded-2xl bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl">{market.name}</h2>
                  <p className="text-sm text-[#5c564e]">{monthName(issue.year, issue.month)} · {issue.status}</p>
                </div>
                <p className={`rounded-full px-3 py-1 text-sm font-semibold ${ready ? "bg-[#1f6b45] text-white" : "bg-[#8a3b12] text-white"}`}>{filled} / 16 filled</p>
              </div>
              <p className="mt-4 font-serif text-4xl">{formatMoney(summary.paidCents)} <span className="text-lg text-[#5c564e]">paid · {formatMoney(summary.heldCents)} held on deposit</span></p>
              <Link className="mt-3 inline-block text-sm font-semibold" href={`/admin/issues/${issue.id}`}>Open the issue builder</Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
