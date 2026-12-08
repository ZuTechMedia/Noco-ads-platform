import { ImageResponse } from "next/og";
import { getSite } from "@/lib/tenancy/get-site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "nodejs";

export default async function OpenGraphImage() {
  const site = await getSite();
  const name = site.type === "market" ? site.market.name : site.type === "hub" ? site.tenant.name : "Postcard";
  const detail = site.type === "market" ? site.market.tagline : site.type === "hub" ? site.tenant.tagline : "";
  const background = site.type === "market" ? site.market.deepColor : site.type === "hub" ? site.tenant.deepColor : "#0E2438";
  return new ImageResponse(
    (
      <div style={{ background, color: "white", width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 72 }}>
        <div style={{ fontSize: 72, lineHeight: 1 }}>{name}</div>
        <div style={{ fontSize: 28, marginTop: 18 }}>{detail || "Shared postcard advertising"}</div>
      </div>
    ),
    size,
  );
}
