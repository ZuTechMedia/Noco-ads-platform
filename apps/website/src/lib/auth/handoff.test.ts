import { describe, expect, it, vi } from "vitest";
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
    expect(safeNext("/\\evil.example", hosts)).toBe("");
    expect(safeNext("/\tevil", hosts)).toBe("");
    expect(safeNext("/a\nb", hosts)).toBe("");
    expect(safeNext("https://oldtowndispatch.com\\@evil.example/", hosts)).toBe("");
    expect(safeNext("javascript:alert(1)", hosts)).toBe("");
  });

  it("requires https for absolute urls in production", () => {
    const prev = process.env.NODE_ENV;
    vi.stubEnv("NODE_ENV", "production");
    expect(safeNext("http://oldtowndispatch.com/portal", hosts)).toBe("");
    expect(safeNext("https://oldtowndispatch.com/portal", hosts)).toBe("https://oldtowndispatch.com/portal");
    vi.unstubAllEnvs();
    expect(process.env.NODE_ENV).toBe(prev);
  });
});
