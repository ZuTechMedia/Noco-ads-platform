import { describe, expect, it } from "vitest";
import { safeNext, tenantHosts } from "@/lib/auth/handoff";

describe("portal return addresses", () => {
  const hosts = tenantHosts({
    hubDomain: "nocoadsco.com",
    markets: [{ domain: "oldtowndispatch.com" }, { domain: null }],
  });

  it("keeps one login return on the company site and its market sites", () => {
    expect(hosts).toEqual(["nocoadsco.com", "oldtowndispatch.com"]);
    expect(safeNext("/portal", hosts)).toBe("/portal");
    expect(safeNext("https://oldtowndispatch.com/portal", hosts)).toBe("https://oldtowndispatch.com/portal");
    expect(safeNext("https://evil.example/portal", hosts)).toBe("");
    expect(safeNext("//evil.example", hosts)).toBe("");
  });
});
