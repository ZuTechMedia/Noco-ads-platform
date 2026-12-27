export function isLocalHost(host: string) {
  const name = host.split(":")[0]?.toLowerCase() ?? "";
  return name === "localhost" || name === "127.0.0.1" || name.endsWith(".localhost");
}

export function bareHost(hostHeader: string) {
  return hostHeader.split(",")[0]?.trim().toLowerCase().replace(/:\d+$/, "") ?? "";
}

export function normalizeHost(input: string) {
  let host = input.trim().toLowerCase();
  if (!host) return "";
  if (host.includes("://")) {
    try {
      host = new URL(host).host;
    } catch {
      /* keep the raw value */
    }
  }
  host = host.split(",")[0]?.trim() ?? host;
  host = host.replace(/:\d+$/, "");
  if (host.startsWith("www.")) host = host.slice(4);
  return host;
}

export type DirectoryMarket = {
  id: string;
  slug: string;
  name: string;
  domain: string | null;
  status: "ACTIVE" | "PLANNED";
  themeKey: string;
  tagline: string;
  description: string;
  city: string;
  state: string;
  primaryColor: string;
  deepColor: string;
  accentColor: string;
  paperColor: string;
  inkColor: string;
  mutedColor: string;
  italicColor: string;
  statColor: string;
  zips: string[];
  householdCount: number;
  sortOrder: number;
};

export type DirectoryTenant = {
  id: string;
  slug: string;
  name: string;
  legalName: string;
  hubDomain: string;
  tagline: string;
  description: string;
  regionLabel: string;
  primaryColor: string;
  deepColor: string;
  accentColor: string;
  paperColor: string;
  inkColor: string;
  mutedColor: string;
  italicColor: string;
  statColor: string;
  contactEmail: string;
  contactPhone: string;
  ownerEmail: string;
  depositCents: number;
  breakEvenSlots: number;
  markets: DirectoryMarket[];
};

export type ResolvedSite =
  | { type: "hub"; tenant: DirectoryTenant; host: string }
  | { type: "market"; tenant: DirectoryTenant; market: DirectoryMarket; host: string }
  | { type: "unknown"; host: string };

export function resolveSite(host: string, directory: DirectoryTenant[]): ResolvedSite {
  const normalized = normalizeHost(host);
  for (const tenant of directory) {
    if (normalizeHost(tenant.hubDomain) === normalized) {
      return { type: "hub", tenant, host: normalized };
    }
    const market = tenant.markets.find(
      (item) => item.domain && item.status === "ACTIVE" && normalizeHost(item.domain) === normalized,
    );
    if (market) return { type: "market", tenant, market, host: normalized };
  }
  return { type: "unknown", host: normalized };
}

export type RequestPlan =
  | { kind: "redirect-www"; apex: string; protocol: "https" | "http" }
  | { kind: "redirect-https" }
  | { kind: "redirect-clean"; setCookie: string }
  | { kind: "next"; effectiveHost: string; dev: boolean };

export function planRequest(input: {
  hostHeader: string;
  proto: string;
  queryHost?: string | null;
  cookieHost?: string | null;
  defaultHost?: string;
  previewDefaultHost?: string;
}): RequestPlan {
  const bare = bareHost(input.hostHeader);
  const local = isLocalHost(bare);
  const preview = !local && Boolean(input.previewDefaultHost) && bare.endsWith(".vercel.app");
  const proto = input.proto.replace(":", "");

  if (bare.startsWith("www.")) {
    return { kind: "redirect-www", apex: bare.slice(4), protocol: local ? "http" : "https" };
  }
  if (proto === "http" && !local && bare) {
    return { kind: "redirect-https" };
  }
  if ((local || preview) && input.queryHost) {
    const chosen = normalizeHost(input.queryHost);
    if (chosen) return { kind: "redirect-clean", setCookie: chosen };
  }
  if (local || preview) {
    const fromCookie = input.cookieHost ? normalizeHost(input.cookieHost) : "";
    const fallback = local ? input.defaultHost || "nocoadsco.com" : input.previewDefaultHost || "nocoadsco.com";
    return { kind: "next", effectiveHost: fromCookie || fallback, dev: true };
  }
  return { kind: "next", effectiveHost: normalizeHost(bare), dev: false };
}
