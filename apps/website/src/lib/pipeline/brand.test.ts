import { describe, expect, it } from "vitest";
import { applyBrandSignal, emptyBrand } from "@/lib/pipeline/brand";
import { parseOnboarding } from "@/lib/pipeline/form";
import { aiConfig, parseBrandHtml, previewDrafts } from "@/lib/creative/agent";
import { platformsFromUrls, sizesForPlatforms } from "@/lib/creative/social-pack";
import { checkoutLineItem } from "@/lib/payments/checkout";

describe("brand profile and preview generation", () => {
  it("learns an approval and keeps an admin override in charge", () => {
    const approved = applyBrandSignal(emptyBrand(), {
      at: "2026-12-01",
      action: "approve",
      variant: 1,
      colors: ["#123456", "#abcdef"],
      layout: "split-panel",
      offerStyle: "$50 off",
    });
    expect(approved.layout).toBe("split-panel");
    expect(approved.colors).toEqual(["#123456", "#abcdef"]);
    const locked = applyBrandSignal({ ...approved, adminOverride: true, layout: "offer-bar" }, {
      at: "2026-12-02",
      action: "approve",
      layout: "brand-band",
    });
    expect(locked.layout).toBe("offer-bar");
    expect(locked.learned).toHaveLength(2);
    const revised = applyBrandSignal(approved, { at: "2026-12-03", action: "revise", note: "Make the phone larger." });
    expect(revised.notes).toContain("Make the phone larger.");
  });

  it("rejects a bad URL and still saves a draft", () => {
    const bad = parseOnboarding({
      intent: "submit",
      businessName: "North Glass",
      legalName: "North Glass LLC",
      contactName: "Ada",
      email: "ada@example.com",
      address: "1 Oak St",
      phone: "9705550100",
      website: "north glass dot com",
      facebookUrl: "",
      instagramUrl: "",
      tiktokUrl: "",
      linkedinUrl: "",
      categoryIds: ["glass"],
      slotKey: "FRONT:0:0:FULL",
      offer: "Free estimate",
    }, 1);
    expect(bad.ok).toBe(false);
    const draft = parseOnboarding({
      intent: "draft",
      businessName: "North",
      legalName: "",
      contactName: "",
      email: "",
      address: "",
      phone: "",
      website: "",
      facebookUrl: "https://facebook.com/north",
      instagramUrl: "",
      tiktokUrl: "",
      linkedinUrl: "",
      categoryIds: [],
      slotKey: "",
      offer: "",
    }, 1);
    expect(draft.ok).toBe(true);
  });

  it("builds three preview ads without an AI key and only the platforms that were given", () => {
    const previous = process.env.AI_API_KEY;
    delete process.env.AI_API_KEY;
    expect(aiConfig().mode).toBe("preview");
    const drafts = previewDrafts({ business: "North Glass", offer: "Free estimate", scrapedDescription: "Windows and doors.", revisionNote: "", tone: "" });
    expect(drafts).toHaveLength(3);
    expect(parseBrandHtml(`<title>North Glass</title><meta name="description" content="Windows."><meta name="theme-color" content="#112233">`).color).toBe("#112233");
    const sizes = sizesForPlatforms(platformsFromUrls({ facebookUrl: "https://facebook.com/north", instagramUrl: "", tiktokUrl: "https://tiktok.com/@north", linkedinUrl: "" }));
    expect(sizes.map((size) => size.id)).toEqual(["feed-square", "story", "link"]);
    if (previous === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = previous;
  });

  it("uses a catalog price for the size and keeps the deposit as its own amount", () => {
    const balance = checkoutLineItem({ kind: "BALANCE", amountCents: 55000, stripePriceId: "price_standard", title: "Standard" });
    expect(balance).toEqual({ quantity: 1, price: "price_standard" });
    const deposit = checkoutLineItem({ kind: "DEPOSIT", amountCents: 5000, stripePriceId: "price_standard", title: "Deposit" });
    expect(deposit).toMatchObject({ price_data: { unit_amount: 5000 } });
  });
});
