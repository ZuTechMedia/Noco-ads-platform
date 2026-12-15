import { describe, expect, it } from "vitest";
import { consumerCardUrl, consumerIssue, offerLinkLabel } from "@/lib/consumer/card";

describe("consumer postcard", () => {
  it("points the card QR at the market homepage", () => {
    expect(consumerCardUrl("www.oldtowndispatch.com")).toBe("https://oldtowndispatch.com/");
  });

  it("uses the featured offer as the website link, or the main site when there is no offer", () => {
    expect(offerLinkLabel("Free estimate this month", "https://example.com")).toBe("Free estimate this month");
    expect(offerLinkLabel("", "https://example.com")).toBe("Visit website");
    expect(offerLinkLabel("Free estimate", "")).toBe("");
  });

  it("flips the public card on the 3rd and leaves the later month for booking", () => {
    const issues = [
      { id: "nov", year: 2026, month: 11 },
      { id: "dec", year: 2026, month: 12 },
      { id: "jan", year: 2027, month: 1 },
    ];
    expect(consumerIssue(issues, new Date("2026-12-02T18:00:00Z"))?.id).toBe("nov");
    expect(consumerIssue(issues, new Date("2026-12-03T18:00:00Z"))?.id).toBe("dec");
  });
});
