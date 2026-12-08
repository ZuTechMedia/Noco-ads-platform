import { describe, expect, it } from "vitest";
import { indiciaText, EDDM_ADDRESS, EDDM_INDICIA_LINES } from "@/lib/print/indicia";
import { aggregateEvents, isClientEvent, statsToCsv } from "@/lib/tracking/stats";
import { buildReportEmail } from "@/lib/email/report-copy";
import { publicAdvertiserSelect, toAvailabilityRow } from "@/lib/catalog";

describe("event tracking", () => {
  it("counts only known events inside the requested days", () => {
    const days = ["2027-01-04", "2027-01-05", "2027-01-06"];
    const stats = aggregateEvents(
      [
        { type: "SCAN", occurredAt: new Date("2027-01-05T18:00:00Z") },
        { type: "PAGE_VIEW", occurredAt: new Date("2027-01-05T18:05:00Z") },
        { type: "CALL_CLICK", occurredAt: new Date("2027-01-06T18:00:00Z") },
        { type: "WEBSITE_CLICK", occurredAt: new Date("2027-01-06T19:00:00Z") },
        { type: "DIRECTION_CLICK", occurredAt: new Date("2027-01-04T18:00:00Z") },
        { type: "SCAN", occurredAt: new Date("2026-12-01T18:00:00Z") },
        { type: "NOT_AN_EVENT", occurredAt: new Date("2027-01-05T18:00:00Z") },
      ],
      days,
    );
    expect(stats.scans).toBe(1);
    expect(stats.views).toBe(1);
    expect(stats.calls).toBe(1);
    expect(stats.websiteClicks).toBe(1);
    expect(stats.directionClicks).toBe(1);
    expect(stats.topDays[0]?.total).toBe(2);
    expect(statsToCsv(stats).split("\n")).toHaveLength(4);
    expect(isClientEvent("SCAN")).toBe(false);
    expect(isClientEvent("CALL_CLICK")).toBe(true);
  });

  it("puts the counts in the weekly report without a third-party tracker", () => {
    const stats = aggregateEvents(
      [{ type: "SCAN", occurredAt: new Date("2027-01-05T18:00:00Z") }],
      ["2027-01-05"],
    );
    const email = buildReportEmail({
      kind: "weekly",
      business: "Pine Test Plumbing",
      market: "Old Town Dispatch",
      rangeLabel: "Jan 5",
      stats,
      portalUrl: "https://oldtowndispatch.com/portal",
    });
    expect(email.subject).toContain("Pine Test Plumbing");
    expect(email.html).toContain("Scans");
    expect(email.html).toContain(">1<");
    expect(email.html).not.toMatch(/facebook|google-analytics|doubleclick/i);
  });
});

describe("public data and indicia", () => {
  it("uses the EDDM Retail indicia with no permit number or MID", () => {
    expect([...EDDM_INDICIA_LINES]).toEqual(["PRSRT STD", "ECRWSS", "U.S. POSTAGE", "PAID", "EDDM RETAIL"]);
    expect(EDDM_ADDRESS).toBe("Local Postal Customer");
    expect(indiciaText()).not.toMatch(/permit|mid/i);
  });

  it("keeps advertiser email and contact names off the public select and the availability row", () => {
    expect(publicAdvertiserSelect).not.toHaveProperty("email");
    expect(publicAdvertiserSelect).not.toHaveProperty("contactName");
    expect(toAvailabilityRow({ name: "Plumbing", hold: "filled" })).toEqual({
      name: "Plumbing",
      status: "booked",
    });
  });
});
