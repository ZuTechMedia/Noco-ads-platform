import { describe, expect, it } from "vitest";
import { inventory, planAllocation, type Occupancy } from "@/lib/layout/allocate";

const grid = { cols: 4, rows: 2 };

describe("slot allocation", () => {
  it("gives a standard the first orphan-friendly cell and a double an adjacent pair", () => {
    const standard = planAllocation({
      ...grid,
      product: { cellSpan: 1, part: "FULL", categoryCount: 1 },
      categoryIds: ["plumbing"],
      occupancies: [],
      heldCategoryIds: [],
    });
    expect(standard).toMatchObject({ ok: true, side: "FRONT", anchorCol: 3, anchorRow: 0 });

    const doubled = planAllocation({
      ...grid,
      product: { cellSpan: 2, part: "FULL", categoryCount: 2 },
      categoryIds: ["hvac", "roofing"],
      occupancies: [],
      heldCategoryIds: [],
    });
    expect(doubled.ok).toBe(true);
    if (doubled.ok) {
      expect(doubled.cells).toEqual([
        { side: "FRONT", col: 0, row: 0, part: "FULL" },
        { side: "FRONT", col: 1, row: 0, part: "FULL" },
      ]);
    }
  });

  it("stacks a second half into the open half of a cell", () => {
    const occupancies: Occupancy[] = [{ side: "FRONT", col: 0, row: 0, part: "TOP" }];
    const next = planAllocation({
      ...grid,
      product: { cellSpan: 1, part: "HALF", categoryCount: 1 },
      categoryIds: ["salon"],
      occupancies,
      heldCategoryIds: ["dentist"],
    });
    expect(next).toMatchObject({
      ok: true,
      cells: [{ side: "FRONT", col: 0, row: 0, part: "BOTTOM" }],
    });
  });

  it("refuses a taken category, a short category list, and a double over a half", () => {
    const taken = planAllocation({
      ...grid,
      product: { cellSpan: 1, part: "FULL", categoryCount: 1 },
      categoryIds: ["plumbing"],
      occupancies: [],
      heldCategoryIds: ["plumbing"],
    });
    expect(taken).toEqual({ ok: false, reason: "category_taken" });

    const short = planAllocation({
      ...grid,
      product: { cellSpan: 2, part: "FULL", categoryCount: 2 },
      categoryIds: ["hvac"],
      occupancies: [],
      heldCategoryIds: [],
    });
    expect(short).toEqual({ ok: false, reason: "need_categories" });

    const blocked = planAllocation({
      ...grid,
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

  it("counts non-overlapping doubles and half spaces", () => {
    expect(inventory(4, 2, [])).toEqual({ standard: 16, half: 32, double: 8 });
    expect(inventory(3, 1, [])).toEqual({ standard: 6, half: 12, double: 2 });
    const open = inventory(4, 2, [{ side: "FRONT", col: 0, row: 0, part: "TOP" }]);
    expect(open.half).toBe(1 + 15 * 2);
    expect(open.standard).toBe(15);
  });
});
