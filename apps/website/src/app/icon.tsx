import { ImageResponse } from "next/og";
import { getSite } from "@/lib/tenancy/get-site";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";
export const runtime = "nodejs";

export default async function Icon() {
  const site = await getSite();
  const background = site.type === "market" ? site.market.primaryColor : "#1C4E89";
  return new ImageResponse(
    <div style={{ width: 64, height: 64, background, color: "white", fontSize: 28, display: "flex", alignItems: "center", justifyContent: "center" }}>N</div>,
    size,
  );
}
