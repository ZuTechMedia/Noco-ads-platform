import { approveForPrint, approveSpotCreative, markMailed, markPaid, markSentToPrint, placeHouseAd, releaseHold, savePrintPdf } from "@/app/actions/admin";
import { loadBoard } from "@/lib/booking/service";
import { formatDateTime, formatMoney, monthName } from "@/lib/format";
import { cardIsFull } from "@/lib/issues/fill";
import { placementFilled } from "@/lib/issues/cycle";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { placementSpotLabel } from "@/lib/layout/spots";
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
  const config = market ? parseSlotConfig(market.slotConfig) : null;
  const filled = issue.placements.filter((placement) => placementFilled({ ...placement, creative: placement.creative ? { approvedVariant: placement.creative.approvedVariant } : null })).reduce((sum, placement) => sum + placement.occupancies.length, 0);
  const full = cardIsFull([filled]);
  const openCategories = board.categories.filter((category) => category.active && !issue.placements.some((placement) => placement.categories.some((item) => item.category.id === category.id)));
  return (
    <div>
      <h1 className="font-serif text-4xl">{market?.name} · {monthName(issue.year, issue.month)}</h1>
      <p className="mt-2 text-sm">{filled} of 16 spots filled with an approved ad that is paid in full or comped. Status: {issue.status}. A card does not go to print with an open spot.</p>
      {issue.approvedAt ? <p className="mt-2 text-sm">Approved by {issue.approvedBy} on {formatDateTime(issue.approvedAt)}.</p> : null}
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        <a className="font-semibold" href={`/api/proof/${issue.id}`}>Download print proof</a>
        {full && issue.status === "OPEN" ? <form action={approveForPrint}><input type="hidden" name="issueId" value={issue.id} /><button type="submit">Approve for print</button></form> : <p>Approve for print stays off until all 16 spots are filled.</p>}
        {issue.status === "APPROVED" ? <form action={markSentToPrint}><input type="hidden" name="issueId" value={issue.id} /><button type="submit">Mark sent to print</button></form> : null}
        {issue.status === "SENT_TO_PRINT" ? <form action={markMailed}><input type="hidden" name="issueId" value={issue.id} /><button type="submit">Mark mailed</button></form> : null}
      </div>
      <form action={savePrintPdf} className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <input type="hidden" name="issueId" value={issue.id} />
        <label>Printed mailer PDF <input name="pdf" type="file" accept="application/pdf" /></label>
        <button type="submit">Save the backup PDF</button>
      </form>
      {issue.status === "OPEN" || issue.status === "LOCKED" ? (
        <form action={placeHouseAd} className="mt-4 grid gap-2 rounded-xl bg-white p-4 text-sm md:grid-cols-4">
          <input type="hidden" name="issueId" value={issue.id} />
          <input name="businessName" required placeholder="House ad or trade business" className="rounded border px-2 py-2" />
          <select name="categoryId" required className="rounded border px-2 py-2" aria-label="Category for the open spot">
            {openCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <label className="flex items-center gap-2"><input type="checkbox" name="comped" defaultChecked /> Comp or trade</label>
          <button type="submit">Place in an open spot</button>
        </form>
      ) : null}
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
              <td>{placement.comped ? "Comp" : formatMoney(placement.priceCents)}</td>
              <td className="space-x-2">
                {placement.status === "HELD" ? <form className="inline" action={markPaid}><input type="hidden" name="placementId" value={placement.id} /><input type="hidden" name="issueId" value={issue.id} /><button type="submit">Mark paid</button></form> : null}
                {placement.status === "HELD" ? <form className="inline" action={releaseHold}><input type="hidden" name="placementId" value={placement.id} /><input type="hidden" name="issueId" value={issue.id} /><button type="submit">{placement.depositPaid ? "Back out, keep deposit" : "Release unpaid hold"}</button></form> : null}
                {placement.creative?.approvedVariant == null ? <form className="inline" action={approveSpotCreative}><input type="hidden" name="placementId" value={placement.id} /><input type="hidden" name="issueId" value={issue.id} /><button type="submit">Approve creative</button></form> : <span>Creative approved</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
