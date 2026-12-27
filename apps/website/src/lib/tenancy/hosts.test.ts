import { describe, expect, it } from "vitest";
import { normalizeHost, planRequest, resolveSite, type DirectoryTenant } from "@/lib/tenancy/hosts";

const market = (domain: string, slug: string, name: string) => ({
  id: slug,
  slug,
  name,
  domain,
  status: "ACTIVE" as const,
  themeKey: slug,
  tagline: "",
  description: "",
  city: "Fort Collins",
  state: "CO",
  primaryColor: "#000",
  deepColor: "#000",
  accentColor: "#000",
  paperColor: "#fff",
  inkColor: "#000",
  mutedColor: "#666",
  italicColor: "#ccc",
  statColor: "#111",
  zips: [],
  householdCount: 10000,
  sortOrder: 1,
});

const directory: DirectoryTenant[] = [
  {
    id: "noco",
    slug: "noco",
    name: "NOCO Ads Company",
    legalName: "NOCO Ads Company",
    hubDomain: "nocoadsco.com",
    tagline: "",
    description: "",
    regionLabel: "Northern Colorado",
    primaryColor: "#123",
    deepColor: "#012",
    accentColor: "#abc",
    paperColor: "#fff",
    inkColor: "#111",
    mutedColor: "#666",
    italicColor: "#def",
    statColor: "#000",
    contactEmail: "",
    contactPhone: "",
    ownerEmail: "",
    depositCents: 5000,
    breakEvenSlots: 9,
    markets: [
      market("oldtowndispatch.com", "old-town", "Old Town Dispatch"),
      market("foothillsflyer.com", "foothills", "Foothills Flyer"),
      market("harmonyherald.net", "harmony", "Harmony Herald"),
      market("ramroundup.net", "ram", "Ram Roundup"),
    ],
  },
];

describe("tenant resolution", () => {
  it("strips www and ports", () => {
    expect(normalizeHost("WWW.OldTownDispatch.com:443")).toBe("oldtowndispatch.com");
  });

  it("maps each launch domain to its own market and the hub to the tenant", () => {
    expect(resolveSite("nocoadsco.com", directory).type).toBe("hub");
    expect(resolveSite("www.nocoadsco.com", directory).type).toBe("hub");
    const oldTown = resolveSite("oldtowndispatch.com", directory);
    expect(oldTown.type).toBe("market");
    if (oldTown.type === "market") expect(oldTown.market.slug).toBe("old-town");
    const flyer = resolveSite("www.foothillsflyer.com", directory);
    if (flyer.type === "market") expect(flyer.market.slug).toBe("foothills");
    expect(resolveSite("harmonyherald.net", directory)).toMatchObject({ type: "market", market: { slug: "harmony" } });
    expect(resolveSite("ramroundup.net", directory)).toMatchObject({ type: "market", market: { slug: "ram" } });
    expect(resolveSite("example.com", directory).type).toBe("unknown");
  });

  it("plans https, www, and the local host fallback", () => {
    expect(planRequest({ hostHeader: "www.oldtowndispatch.com", proto: "http" })).toEqual({
      kind: "redirect-www",
      apex: "oldtowndispatch.com",
      protocol: "https",
    });
    expect(planRequest({ hostHeader: "oldtowndispatch.com", proto: "http" })).toEqual({ kind: "redirect-https" });
    expect(planRequest({ hostHeader: "localhost:43123", proto: "http" })).toMatchObject({
      kind: "next",
      effectiveHost: "nocoadsco.com",
      dev: true,
    });
    expect(
      planRequest({ hostHeader: "127.0.0.1:43123", proto: "http", cookieHost: "foothillsflyer.com" }),
    ).toMatchObject({ kind: "next", effectiveHost: "foothillsflyer.com", dev: true });
    expect(planRequest({ hostHeader: "localhost:43123", proto: "http", queryHost: "ramroundup.net" })).toEqual({
      kind: "redirect-clean",
      setCookie: "ramroundup.net",
    });
  });

  it("supports vercel preview hosts only when a preview default is given", () => {
    const host = "noco-abc.vercel.app";
    expect(planRequest({ hostHeader: host, proto: "https" })).toMatchObject({ kind: "next", effectiveHost: host, dev: false });
    expect(planRequest({ hostHeader: host, proto: "https", previewDefaultHost: "nocoadsco.com" })).toEqual({
      kind: "next",
      effectiveHost: "nocoadsco.com",
      dev: true,
    });
    expect(
      planRequest({ hostHeader: host, proto: "https", previewDefaultHost: "nocoadsco.com", cookieHost: "ramroundup.net" }),
    ).toMatchObject({ effectiveHost: "ramroundup.net", dev: true });
    expect(
      planRequest({ hostHeader: host, proto: "https", previewDefaultHost: "nocoadsco.com", queryHost: "foothillsflyer.com" }),
    ).toEqual({ kind: "redirect-clean", setCookie: "foothillsflyer.com" });
    expect(planRequest({ hostHeader: "example.com", proto: "https", previewDefaultHost: "nocoadsco.com" })).toMatchObject({
      effectiveHost: "example.com",
      dev: false,
    });
  });
});
