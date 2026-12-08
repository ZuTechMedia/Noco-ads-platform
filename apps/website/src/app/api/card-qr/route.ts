import QRCode from "qrcode";
import { consumerCardUrl } from "@/lib/consumer/card";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET() {
  const site = await getSite();
  const domain = site.type === "market" ? site.market.domain : "";
  const url = domain ? consumerCardUrl(domain) : "";
  if (!url) return new Response("Not found", { status: 404 });
  const png = await QRCode.toBuffer(url, { type: "png", margin: 1, width: 280, errorCorrectionLevel: "M" });
  return new Response(new Uint8Array(png), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
