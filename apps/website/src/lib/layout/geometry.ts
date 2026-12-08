import { z } from "zod";

/**
 * Default cell is 2.8in wide by 3.8in tall on a 12×9 landscape card.
 * Two stacked halves (2.8 × 1.9) fill that cell with no gutter between them.
 * A 3.8 × 2.8 landscape cell cannot be filled by those halves, and four
 * columns of 3.8in cells do not fit a 12in card.
 */
export const slotConfigSchema = z.object({
  postcardWidthIn: z.number().positive(),
  postcardHeightIn: z.number().positive(),
  bleedIn: z.number().min(0),
  cols: z.number().int().min(1).max(8),
  rows: z.number().int().min(1).max(8),
  slotWidthIn: z.number().positive(),
  slotHeightIn: z.number().positive(),
  gutterIn: z.number().min(0),
  marginXIn: z.number().min(0),
  headerHeightIn: z.number().min(0),
  headerGapIn: z.number().min(0),
  marginTopIn: z.number().min(0),
  marginBottomIn: z.number().min(0),
  doubleAxis: z.literal("horizontal"),
});

export type SlotConfig = z.infer<typeof slotConfigSchema>;

export const DEFAULT_SLOT_CONFIG: SlotConfig = {
  postcardWidthIn: 12,
  postcardHeightIn: 9,
  bleedIn: 0.125,
  cols: 4,
  rows: 2,
  slotWidthIn: 2.8,
  slotHeightIn: 3.8,
  gutterIn: 0.1,
  marginXIn: 0.25,
  headerHeightIn: 1,
  headerGapIn: 0.1,
  marginTopIn: 0.1,
  marginBottomIn: 0.1,
  doubleAxis: "horizontal",
};

export function roundIn(value: number) {
  return Math.round(value * 1000) / 1000;
}

export type InchSize = { widthIn: number; heightIn: number };

export function derivedSizes(config: SlotConfig) {
  const standard: InchSize = {
    widthIn: roundIn(config.slotWidthIn),
    heightIn: roundIn(config.slotHeightIn),
  };
  const half: InchSize = {
    widthIn: standard.widthIn,
    heightIn: roundIn(standard.heightIn / 2),
  };
  const double: InchSize = {
    widthIn: roundIn(standard.widthIn * 2 + config.gutterIn),
    heightIn: standard.heightIn,
  };
  return { standard, half, double };
}

export function layoutFootprint(config: SlotConfig) {
  const width = roundIn(
    config.marginXIn * 2 +
      config.cols * config.slotWidthIn +
      (config.cols - 1) * config.gutterIn,
  );
  const height = roundIn(
    config.marginTopIn +
      config.headerHeightIn +
      config.headerGapIn +
      config.rows * config.slotHeightIn +
      (config.rows - 1) * config.gutterIn +
      config.marginBottomIn,
  );
  return {
    width,
    height,
    fitsWidth: width <= config.postcardWidthIn + 0.001,
    fitsHeight: height <= config.postcardHeightIn + 0.001,
    fits:
      width <= config.postcardWidthIn + 0.001 &&
      height <= config.postcardHeightIn + 0.001,
  };
}

export function explainGeometry(config: SlotConfig) {
  const sizes = derivedSizes(config);
  const footprint = layoutFootprint(config);
  const portraitSlot = sizes.standard.heightIn > sizes.standard.widthIn;
  return {
    ...sizes,
    footprint,
    formula: `Double width = 2 × ${sizes.standard.widthIn} in + ${roundIn(config.gutterIn)} in gutter = ${sizes.double.widthIn} in. Double height = the standard cell height, ${sizes.double.heightIn} in.`,
    halfFormula: `Half = ${sizes.half.widthIn} in wide × ${sizes.half.heightIn} in tall. Two halves stacked fill one ${sizes.standard.widthIn} × ${sizes.standard.heightIn} in cell, with no gutter between them.`,
    orientation: portraitSlot
      ? "Cells are portrait (taller than wide) on the landscape card so two stacked  halves fill one standard slot."
      : "Cells are wider than they are tall. Halves are still a vertical split of the cell, so they will not match a 2.8 × 1.9 in stack unless the cell itself is 2.8 in wide and 3.8 in tall.",
  };
}

export type Rect = { xIn: number; yIn: number; widthIn: number; heightIn: number };
export type CellPartName = "FULL" | "TOP" | "BOTTOM";

export function headerRect(config: SlotConfig): Rect {
  return {
    xIn: config.marginXIn,
    yIn: config.marginTopIn,
    widthIn: roundIn(config.postcardWidthIn - config.marginXIn * 2),
    heightIn: config.headerHeightIn,
  };
}

export function cellRect(config: SlotConfig, col: number, row: number): Rect {
  return {
    xIn: roundIn(config.marginXIn + col * (config.slotWidthIn + config.gutterIn)),
    yIn: roundIn(
      config.marginTopIn +
        config.headerHeightIn +
        config.headerGapIn +
        row * (config.slotHeightIn + config.gutterIn),
    ),
    widthIn: roundIn(config.slotWidthIn),
    heightIn: roundIn(config.slotHeightIn),
  };
}

export function partRect(config: SlotConfig, col: number, row: number, part: CellPartName): Rect {
  const cell = cellRect(config, col, row);
  if (part === "FULL") return cell;
  const heightIn = roundIn(cell.heightIn / 2);
  if (part === "TOP") return { ...cell, heightIn };
  return { ...cell, yIn: roundIn(cell.yIn + heightIn), heightIn };
}

export function doubleRect(config: SlotConfig, col: number, row: number): Rect {
  const anchor = cellRect(config, col, row);
  return {
    xIn: anchor.xIn,
    yIn: anchor.yIn,
    widthIn: roundIn(anchor.widthIn * 2 + config.gutterIn),
    heightIn: anchor.heightIn,
  };
}

export function rectPercent(config: SlotConfig, rect: Rect) {
  return {
    left: (rect.xIn / config.postcardWidthIn) * 100,
    top: (rect.yIn / config.postcardHeightIn) * 100,
    width: (rect.widthIn / config.postcardWidthIn) * 100,
    height: (rect.heightIn / config.postcardHeightIn) * 100,
  };
}

export function parseSlotConfig(value: unknown): SlotConfig {
  const parsed = slotConfigSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error("This market's postcard layout is not valid.");
  }
  return parsed.data;
}

export function pixels(inches: number, dpi = 300) {
  return Math.round(inches * dpi);
}
