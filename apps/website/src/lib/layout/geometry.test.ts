import { describe, expect, it } from "vitest";
import {
  DEFAULT_SLOT_CONFIG,
  cellRect,
  derivedSizes,
  doubleRect,
  layoutFootprint,
  partRect,
} from "@/lib/layout/geometry";

describe("postcard geometry", () => {
  it("fits the default 4×2 portrait grid on a 12×9 card", () => {
    const footprint = layoutFootprint(DEFAULT_SLOT_CONFIG);
    expect(footprint.width).toBe(12);
    expect(footprint.height).toBe(9);
    expect(footprint.fits).toBe(true);
  });

  it("stacks two 2.8×1.9 halves into the standard cell", () => {
    const sizes = derivedSizes(DEFAULT_SLOT_CONFIG);
    expect(sizes.standard).toEqual({ widthIn: 2.8, heightIn: 3.8 });
    expect(sizes.half).toEqual({ widthIn: 2.8, heightIn: 1.9 });
    const top = partRect(DEFAULT_SLOT_CONFIG, 0, 0, "TOP");
    const bottom = partRect(DEFAULT_SLOT_CONFIG, 0, 0, "BOTTOM");
    expect(top.widthIn).toBe(2.8);
    expect(top.heightIn + bottom.heightIn).toBeCloseTo(3.8);
    expect(bottom.yIn).toBeCloseTo(top.yIn + top.heightIn);
    expect(bottom.yIn + bottom.heightIn).toBeCloseTo(cellRect(DEFAULT_SLOT_CONFIG, 0, 0).yIn + 3.8);
  });

  it("computes a double as two cells plus the gutter", () => {
    const sizes = derivedSizes(DEFAULT_SLOT_CONFIG);
    expect(sizes.double).toEqual({ widthIn: 5.7, heightIn: 3.8 });
    const rect = doubleRect(DEFAULT_SLOT_CONFIG, 0, 0);
    const second = cellRect(DEFAULT_SLOT_CONFIG, 1, 0);
    expect(rect.widthIn).toBe(5.7);
    expect(rect.heightIn).toBe(3.8);
    expect(rect.xIn + rect.widthIn).toBeCloseTo(second.xIn + second.widthIn);
  });

  it("does not use a 3.8×2.8 landscape cell, because halves would not match", () => {
    const landscape = derivedSizes({ ...DEFAULT_SLOT_CONFIG, slotWidthIn: 3.8, slotHeightIn: 2.8 });
    expect(landscape.half).not.toEqual({ widthIn: 2.8, heightIn: 1.9 });
    const footprint = layoutFootprint({ ...DEFAULT_SLOT_CONFIG, slotWidthIn: 3.8, slotHeightIn: 2.8 });
    expect(footprint.fitsWidth).toBe(false);
  });
});
