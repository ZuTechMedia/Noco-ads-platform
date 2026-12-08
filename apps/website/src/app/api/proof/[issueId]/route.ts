import QRCode from "qrcode";
import { canAdmin, currentSession } from "@/lib/auth/guards";
import { consumerCardUrl } from "@/lib/consumer/card";
import { loadBoard } from "@/lib/booking/service";
import { monthName } from "@/lib/format";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { buildFace, type FacePlacement } from "@/lib/layout/view";
import { renderProof, type ProofItem } from "@/lib/print/proof";
import { readBuffer } from "@/lib/storage";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET(_request: Request, context: { params: Promise<{ issueId: string }> }) {
  const [site, session] = await Promise.all([getSite(), currentSession()]);
  if (site.type === "unknown" || !session || !canAdmin(session, site.tenant.id)) return new Response("Forbidden", { status: 403 });
  const { issueId } = await context.params;
  const board = await loadBoard(site.tenant.id);
  const issue = board.issues.find((item) => item.id === issueId);
  const market = board.markets.find((item) => item.id === issue?.marketId);
  if (!issue || !market) return new Response("Not found", { status: 404 });
  const current = issue;
  const config = parseSlotConfig(market.slotConfig);
  async function items(side: "FRONT" | "BACK"): Promise<ProofItem[]> {
    const face = buildFace({
      config,
      side,
      placements: current.placements as unknown as FacePlacement[],
      demoVisible: true,
      reserveHref: "/reserve",
    });
    const output: ProofItem[] = [];
    for (const item of face) {
      let png: Buffer | undefined;
      const placement = current.placements.find((entry) => entry.id === item.placementId);
      if (placement?.creative?.approvedVariant != null) {
        try {
          png = await readBuffer(`placements/${placement.id}/variant-${placement.creative.approvedVariant}.png`);
        } catch {
          png = undefined;
        }
      }
      output.push({
        spotLabel: item.numberLabel,
        rect: item.rect,
        title: item.title,
        lines: [item.detail],
        png,
      });
    }
    return output;
  }
  const cardUrl = market.domain ? consumerCardUrl(market.domain) : "";
  const cardQr = cardUrl ? await QRCode.toBuffer(cardUrl, { type: "png", margin: 0, width: 180, errorCorrectionLevel: "M" }) : undefined;
  const pdf = await renderProof({
    config,
    marketName: market.name,
    monthLabel: monthName(issue.year, issue.month),
    brand: market.deepColor,
    paper: market.paperColor,
    ink: market.inkColor,
    front: await items("FRONT"),
    back: await items("BACK"),
    cardQr,
  });
  return new Response(Buffer.from(pdf), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${market.slug}-${issue.year}-${issue.month}.pdf"` },
  });
}
