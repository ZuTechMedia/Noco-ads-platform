import Link from "next/link";
import { markMailed, markPaid, releaseHold } from "@/app/actions/admin";
import { loadBoard } from "@/lib/booking/service";
import { formatMoney, monthName } from "@/lib/format";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { placementSpotLabel } from "@/lib/layout/spots";
import { summarizeRevenue } from "@/lib/payments/revenue";
import { getSite } from "@/lib/tenancy/get-site";
import { notFound } from "next/navigation";

export default async function IssueAdmin({ params }: { params: Promise<{ id: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const { id } = await params;
  const board = await loadBoard(site.tenant.id);
  const issue = board.issues.find((item) => item.id === id);
  if (!issue) notFound();
  const market = board.markets.find((item) => item.id === issue.marketId);
  const standard = market?.products.find((product) => product.key === "standard")?.priceCents ?? 0;
  const summary = summarizeRevenue(issue.placements, standard, board.tenant?.breakEvenSlots ?? 9);
  const config = market ? parseSlotConfig(market.slotConfig) : null;
  return (
    <div>
      <h1 className="font-serif text-4xl">{market?.name} · {monthName(issue.year, issue.month)}</h1>
      <p className="mt-2 text-sm">{summary.decision === "GO" ? "Go" : "No-go"} · {formatMoney(summary.paidCents)} paid · goal {formatMoney(summary.goalCents)}</p>
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        <a className="font-semibold" href={`/api/proof/${issue.id}`}>Download print proof</a>
        <form action={markMailed}><input type="hidden" name="issueId" value={issue.id} /><button type="submit">Mark mailed and lock files</button></form>
      </div>
      <table className="mt-6 w-full text-left text-sm">
        <thead><tr><th>Spot</th><th>Business</th><th>Size</th><th>Categories</th><th>Status</th><th>Price</th><th></th></tr></thead>
        <tbody>
          {issue.placements.map((placement) => (
            <tr key={placement.id} className="border-t border-[#ddd]">
              <td>{config ? placementSpotLabel({ cols: config.cols, rows: config.rows, side: placement.side, anchorCol: placement.anchorCol, anchorRow: placement.anchorRow, cellSpan: placement.product.cellSpan, part: placement.occupancies.find((cell) => cell.part === "TOP" || cell.part === "BOTTOM")?.part ?? "FULL" }) : ""}</td>
              <td>{placement.advertiser.businessName}</td>
              <td>{placement.product.name}</td>
              <td>{placement.categories.map((item) => item.category.name).join(", ")}</td>
              <td>{placement.status}</td>
              <td>{formatMoney(placement.priceCents)}</td>
              <td className="space-x-2">
                {placement.status === "HELD" ? <form className="inline" action={markPaid}><input type="hidden" name="placementId" value={placement.id} /><input type="hidden" name="issueId" value={issue.id} /><button type="submit">Mark paid</button></form> : null}
                {placement.status === "HELD" ? <form className="inline" action={releaseHold}><input type="hidden" name="placementId" value={placement.id} /><input type="hidden" name="issueId" value={issue.id} /><button type="submit">{placement.depositPaid ? "Back out, keep deposit" : "Release unpaid hold"}</button></form> : null}
                {placement.creative ? <Link href={`/api/creative/${placement.creative.id}/file?variant=${placement.creative.approvedVariant ?? 0}`}>Art</Link> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
