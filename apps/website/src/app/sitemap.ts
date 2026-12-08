import type { MetadataRoute } from "next";
import { getSite } from "@/lib/tenancy/get-site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSite();
  if (site.type === "unknown") return [];
  const domain = site.type === "hub" ? site.tenant.hubDomain : site.market.domain || site.tenant.hubDomain;
  const paths = site.type === "hub"
    ? ["", "/how-it-works", "/markets", "/availability", "/pricing", "/media-kit", "/contact", "/terms", "/privacy", "/advertise"]
    : ["", "/postcard", "/advertisers", "/availability", "/pricing", "/how-it-works", "/media-kit", "/contact", "/reserve", "/terms", "/privacy"];
  return paths.map((path) => ({ url: `https://${domain}${path || "/"}`, changeFrequency: "weekly", priority: path === "" ? 1 : 0.6 }));
}
