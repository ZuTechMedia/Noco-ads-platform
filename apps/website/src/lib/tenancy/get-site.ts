import { cache } from "react";
import { headers } from "next/headers";
import { loadDirectory } from "@/lib/tenancy/directory";
import { bareHost, resolveSite } from "@/lib/tenancy/hosts";

export const getDirectory = cache(loadDirectory);

export const getSite = cache(async () => {
  const headerList = await headers();
  const host = headerList.get("x-noco-host") || headerList.get("host") || "";
  return resolveSite(host, await getDirectory());
});

export async function devPreview() {
  const headerList = await headers();
  return headerList.get("x-noco-dev") === "1";
}

export async function requestOrigin() {
  const headerList = await headers();
  const host = (headerList.get("x-forwarded-host") || headerList.get("host") || "127.0.0.1:43123").split(",")[0]?.trim() || "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  if (local) return `http://${host}`;
  const bare = bareHost(host);
  if (bare && resolveSite(bare, await getDirectory()).type !== "unknown") return `https://${bare}`;
  // A Vercel preview must send people back to the preview, never to the live APP_ORIGIN.
  if (bare.endsWith(".vercel.app") && process.env.VERCEL_ENV !== "production") return `https://${bare}`;
  return (process.env.APP_ORIGIN || `https://${bare}`).replace(/\/$/, "");
}
