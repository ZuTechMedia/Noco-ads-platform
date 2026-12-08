import QRCode from "qrcode";
import { withTenant } from "@/lib/db";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return new Response("Not found", { status: 404 });
  const { code } = await context.params;
  const link = await withTenant(site.tenant.id, (tx) =>
    tx.trackingLink.findFirst({ where: { tenantId: site.tenant.id, code }, include: { placement: { include: { issue: { include: { market: true } } } } } }),
  );
  if (!link) return new Response("Not found", { status: 404 });
  const domain = link.placement.issue.market.domain || site.tenant.hubDomain;
  const target = `https://${domain}/r/${code}`;
  const format = new URL(request.url).searchParams.get("format");
  if (format === "png") {
    const png = await QRCode.toBuffer(target, { type: "png", width: 512, margin: 1 });
    return new Response(new Uint8Array(png), {
      headers: { "content-type": "image/png", "content-disposition": `attachment; filename="${code}.png"` },
    });
  }
  const svg = await QRCode.toString(target, { type: "svg", margin: 1 });
  return new Response(svg, {
    headers: { "content-type": "image/svg+xml", "content-disposition": `attachment; filename="${code}.svg"` },
  });
}
