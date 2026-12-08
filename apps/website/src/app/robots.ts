import type { MetadataRoute } from "next";
import { getSite } from "@/lib/tenancy/get-site";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await getSite();
  if (site.type === "unknown") return { rules: { userAgent: "*", disallow: "/" } };
  const domain = site.type === "hub" ? site.tenant.hubDomain : site.market.domain || site.tenant.hubDomain;
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/portal", "/api"] },
    sitemap: `https://${domain}/sitemap.xml`,
    host: `https://${domain}`,
  };
}
