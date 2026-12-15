import { describe, expect, it } from "vitest";
import { commitDeadline, currentPublication, printDeadline, shouldAlertBeforePrint } from "@/lib/issues/calendar";

describe("Denver midnight boundaries", () => {
  it("flips the card at midnight starting the 3rd in standard time and daylight time", () => {
    expect(currentPublication(new Date("2026-12-03T06:59:59.000Z"))).toEqual({ year: 2026, month: 11 });
    expect(currentPublication(new Date("2026-12-03T07:00:00.000Z"))).toEqual({ year: 2026, month: 12 });
    expect(currentPublication(new Date("2026-07-03T05:59:59.000Z"))).toEqual({ year: 2026, month: 6 });
    expect(currentPublication(new Date("2026-07-03T06:00:00.000Z"))).toEqual({ year: 2026, month: 7 });
  });

  it("ends the category hold at midnight after the 14th", () => {
    expect(commitDeadline(2026, 12).toISOString()).toBe("2026-12-15T07:00:00.000Z");
    expect(commitDeadline(2026, 7).toISOString()).toBe("2026-07-15T06:00:00.000Z");
  });

  it("keeps the print deadline through the 23rd and alerts only on the 20th through the 22nd", () => {
    expect(printDeadline(2026, 12).toISOString()).toBe("2026-12-24T07:00:00.000Z");
    expect(printDeadline(2026, 7).toISOString()).toBe("2026-07-24T06:00:00.000Z");
    expect(shouldAlertBeforePrint(new Date("2026-12-20T06:59:59.000Z"))).toBe(false);
    expect(shouldAlertBeforePrint(new Date("2026-12-20T07:00:00.000Z"))).toBe(true);
    expect(shouldAlertBeforePrint(new Date("2026-12-23T06:59:59.000Z"))).toBe(true);
    expect(shouldAlertBeforePrint(new Date("2026-12-23T07:00:00.000Z"))).toBe(false);
    expect(shouldAlertBeforePrint(new Date("2026-07-20T05:59:59.000Z"))).toBe(false);
    expect(shouldAlertBeforePrint(new Date("2026-07-20T06:00:00.000Z"))).toBe(true);
    expect(shouldAlertBeforePrint(new Date("2026-07-23T05:59:59.000Z"))).toBe(true);
    expect(shouldAlertBeforePrint(new Date("2026-07-23T06:00:00.000Z"))).toBe(false);
  });
});
