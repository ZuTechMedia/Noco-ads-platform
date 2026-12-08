import { describe, expect, it } from "vitest";
import { DEFAULT_SLOT_CONFIG } from "@/lib/layout/geometry";
import { planAllocation } from "@/lib/layout/allocate";
import { buildFace } from "@/lib/layout/view";
import {
  doubleSpotLabel,
  halfSpotLabel,
  isValidDoublePair,
  placementSpotLabel,
  spotNumber,
  validDoublePairs,
} from "@/lib/layout/spots";

const { cols, rows } = DEFAULT_SLOT_CONFIG;

describe("spot numbering", () => {
  it("numbers the front 1-8 and the back 9-16, left to right by row", () => {
    const front = [0, 1].flatMap((row) => [0, 1, 2, 3].map((col) => spotNumber(cols, rows, "FRONT", col, row)));
    const back = [0, 1].flatMap((row) => [0, 1, 2, 3].map((col) => spotNumber(cols, rows, "BACK", col, row)));
    expect(front).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(back).toEqual([9, 10, 11, 12, 13, 14, 15, 16]);
  });

  it("labels halves 4-A and 4-B and a same-row double 2-3", () => {
    expect(halfSpotLabel(4, "TOP")).toBe("4-A");
    expect(halfSpotLabel(4, "BOTTOM")).toBe("4-B");
    expect(doubleSpotLabel(2)).toBe("2-3");
    expect(placementSpotLabel({ cols, rows, side: "FRONT", anchorCol: 3, anchorRow: 0, cellSpan: 1, part: "TOP" })).toBe("4-A");
    expect(placementSpotLabel({ cols, rows, side: "BACK", anchorCol: 1, anchorRow: 1, cellSpan: 2 })).toBe("14-15");
  });

  it("allows only same-row horizontal pairs", () => {
    expect(validDoublePairs(cols, rows).map((pair) => pair.label)).toEqual([
      "1-2", "2-3", "3-4", "5-6", "6-7", "7-8", "9-10", "10-11", "11-12", "13-14", "14-15", "15-16",
    ]);
    expect(isValidDoublePair(cols, rows, "FRONT", 2, 0)).toBe(true);
    expect(isValidDoublePair(cols, rows, "FRONT", 3, 0)).toBe(false);
    expect(validDoublePairs(cols, rows).some((pair) => ["4-5", "8-9", "12-13"].includes(pair.label))).toBe(false);
  });

  it("refuses a double on a spot that already has a half", () => {
    const blocked = planAllocation({
      cols,
      rows,
      product: { cellSpan: 2, part: "FULL", categoryCount: 2 },
      categoryIds: ["hvac", "roofing"],
      occupancies: [
        { side: "FRONT", col: 0, row: 0, part: "TOP" },
        { side: "FRONT", col: 1, row: 0, part: "FULL" },
        { side: "FRONT", col: 2, row: 0, part: "FULL" },
        { side: "FRONT", col: 3, row: 0, part: "FULL" },
        { side: "FRONT", col: 0, row: 1, part: "FULL" },
        { side: "FRONT", col: 1, row: 1, part: "FULL" },
        { side: "FRONT", col: 2, row: 1, part: "FULL" },
        { side: "FRONT", col: 3, row: 1, part: "FULL" },
        { side: "BACK", col: 0, row: 0, part: "FULL" },
        { side: "BACK", col: 1, row: 0, part: "FULL" },
        { side: "BACK", col: 2, row: 0, part: "FULL" },
        { side: "BACK", col: 3, row: 0, part: "FULL" },
        { side: "BACK", col: 0, row: 1, part: "FULL" },
        { side: "BACK", col: 1, row: 1, part: "FULL" },
        { side: "BACK", col: 2, row: 1, part: "FULL" },
        { side: "BACK", col: 3, row: 1, part: "FULL" },
      ],
      heldCategoryIds: [],
    });
    expect(blocked).toEqual({ ok: false, reason: "no_space" });
  });
});

describe("postcard face", () => {
  it("keeps the unsold half of a split spot available and labels the pair", () => {
    const items = buildFace({
      config: DEFAULT_SLOT_CONFIG,
      side: "FRONT",
      demoVisible: false,
      reserveHref: "/reserve",
      placements: [
        {
          id: "half",
          status: "HELD",
          depositPaid: true,
          side: "FRONT",
          anchorCol: 3,
          anchorRow: 0,
          product: { cellSpan: 1, split: "HALF", name: "Half" },
          occupancies: [{ side: "FRONT", col: 3, row: 0, part: "TOP" }],
          categories: [{ category: { name: "Salon" } }],
          advertiser: { id: "a", businessName: "North Salon", isDemo: false, status: "ACTIVE" },
          trackingLink: null,
          creative: null,
        },
        {
          id: "double",
          status: "PAID",
          depositPaid: true,
          side: "FRONT",
          anchorCol: 0,
          anchorRow: 1,
          product: { cellSpan: 2, split: "FULL", name: "Double" },
          occupancies: [
            { side: "FRONT", col: 0, row: 1, part: "FULL" },
            { side: "FRONT", col: 1, row: 1, part: "FULL" },
          ],
          categories: [{ category: { name: "HVAC" } }, { category: { name: "Roofing" } }],
          advertiser: { id: "b", businessName: "Wide Services", isDemo: false, status: "ACTIVE" },
          trackingLink: null,
          creative: null,
        },
      ],
    });
    const labels = items.map((item) => item.numberLabel);
    expect(labels).toContain("4-A");
    expect(labels).toContain("4-B");
    expect(items.find((item) => item.numberLabel === "4-B")?.title).toBe("Available");
    expect(items.find((item) => item.numberLabel === "5-6")?.title).toBe("Wide Services");
    expect(labels.filter((label) => label === "4")).toHaveLength(0);
    expect(labels).toEqual(["1", "2", "3", "4-A", "4-B", "5-6", "7", "8"]);
  });
});
