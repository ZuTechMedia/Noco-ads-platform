import { describe, expect, it } from "vitest";
import { cellsForChoice, openSlotChoices } from "@/lib/pipeline/slots";

const standard = { cellSpan: 1, part: "FULL" as const };
const half = { cellSpan: 1, part: "HALF" as const };
const double = { cellSpan: 2, part: "FULL" as const };

describe("open slots", () => {
  it("numbers an empty card from 1 through 16 and only offers same-row doubles", () => {
    const standards = openSlotChoices({ cols: 4, rows: 2, product: standard, occupancies: [] });
    expect(standards.map((slot) => slot.label)).toContain("Spot 1");
    expect(standards.map((slot) => slot.label)).toContain("Spot 16");
    expect(standards).toHaveLength(16);
    const doubles = openSlotChoices({ cols: 4, rows: 2, product: double, occupancies: [] });
    const labels = doubles.map((slot) => slot.label);
    expect(labels).toContain("Spots 1-2");
    expect(labels).toContain("Spots 3-4");
    expect(labels).not.toContain("Spots 4-5");
    expect(labels).not.toContain("Spots 8-9");
    expect(labels).not.toContain("Spots 12-13");
  });

  it("keeps the unsold half available and refuses a double on a split cell", () => {
    const occupancies = [{ side: "FRONT" as const, col: 3, row: 0, part: "TOP" as const }];
    const halves = openSlotChoices({ cols: 4, rows: 2, product: half, occupancies });
    expect(halves.some((slot) => slot.label === "Spot 4-B · bottom half")).toBe(true);
    expect(halves.some((slot) => slot.label === "Spot 4-A · top half")).toBe(false);
    const doubles = openSlotChoices({ cols: 4, rows: 2, product: double, occupancies });
    expect(doubles.some((slot) => slot.label === "Spots 3-4")).toBe(false);
    const taken = doubles.find((slot) => slot.label === "Spots 1-2");
    expect(taken && cellsForChoice(taken).map((cell) => cell.part)).toEqual(["FULL", "FULL"]);
  });
});
