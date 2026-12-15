import { describe, expect, it } from "vitest";

/** A timestamp without a zone is a UTC clock reading. Do not parse it as Denver local time. */
export function parseUtcTimestamp(value: string) {
  const trimmed = value.trim();
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(trimmed)) return new Date(trimmed);
  return new Date(`${trimmed.replace(" ", "T")}Z`);
}

describe("UTC timestamps", () => {
  it("keeps 23:18Z on Dec 14 instead of shifting it seven hours into Dec 15", () => {
    const sent = new Date("2026-12-14T23:18:00.000Z");
    expect(sent.toISOString()).toBe("2026-12-14T23:18:00.000Z");
    expect(parseUtcTimestamp("2026-12-14 23:18:00").toISOString()).toBe("2026-12-14T23:18:00.000Z");
    expect(parseUtcTimestamp("2026-12-14T23:18:00.000Z").toISOString()).toBe("2026-12-14T23:18:00.000Z");
  });
});
