import { describe, expect, it } from "vitest";
import { optionalHttpUrl } from "@/lib/pipeline/form";

describe("onboarding web addresses", () => {
  it("accepts a bare domain the way people type it", () => {
    expect(optionalHttpUrl("newbakery.com")).toEqual({ ok: true, value: "https://newbakery.com/" });
    expect(optionalHttpUrl("www.newbakery.com/menu")).toEqual({ ok: true, value: "https://www.newbakery.com/menu" });
    expect(optionalHttpUrl("http://newbakery.com")).toEqual({ ok: true, value: "http://newbakery.com/" });
    expect(optionalHttpUrl("")).toEqual({ ok: true, value: "" });
  });

  it("rejects things that are not web addresses", () => {
    expect(optionalHttpUrl("javascript:alert(1)").ok).toBe(false);
    expect(optionalHttpUrl("just words").ok).toBe(false);
    expect(optionalHttpUrl("newbakery").ok).toBe(false);
  });
});
