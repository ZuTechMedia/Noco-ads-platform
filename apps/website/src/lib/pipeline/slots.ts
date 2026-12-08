import { cellKey, type Occupancy, type PartName, type SideName } from "@/lib/layout/allocate";
import { isValidDoublePair, placementSpotLabel } from "@/lib/layout/spots";

export type SlotKind = "FULL" | "TOP" | "BOTTOM" | "DOUBLE";

export type SlotChoice = {
  key: string;
  label: string;
  side: SideName;
  col: number;
  row: number;
  kind: SlotKind;
};

const SIDES: SideName[] = ["FRONT", "BACK"];

function stateOf(parts: PartName[] | undefined) {
  if (!parts || parts.length === 0) return "empty";
  const full = parts.includes("FULL");
  const top = parts.includes("TOP");
  const bottom = parts.includes("BOTTOM");
  if (full) return "full";
  if (top && bottom) return "both";
  if (top) return "top";
  if (bottom) return "bottom";
  return "empty";
}

function mapOf(occupancies: Occupancy[]) {
  const map = new Map<string, PartName[]>();
  for (const item of occupancies) {
    const key = cellKey(item.side, item.col, item.row);
    const list = map.get(key) ?? [];
    list.push(item.part);
    map.set(key, list);
  }
  return map;
}

export function slotKey(side: SideName, col: number, row: number, kind: SlotKind) {
  return `${side}:${col}:${row}:${kind}`;
}

function labelFor(cols: number, rows: number, side: SideName, col: number, row: number, kind: SlotKind) {
  const spot = placementSpotLabel({
    cols,
    rows,
    side,
    anchorCol: col,
    anchorRow: row,
    cellSpan: kind === "DOUBLE" ? 2 : 1,
    part: kind === "TOP" || kind === "BOTTOM" ? kind : "FULL",
  });
  if (kind === "DOUBLE") return `Spots ${spot}`;
  if (kind === "TOP") return `Spot ${spot} · top half`;
  if (kind === "BOTTOM") return `Spot ${spot} · bottom half`;
  return `Spot ${spot}`;
}

function choice(cols: number, rows: number, side: SideName, col: number, row: number, kind: SlotKind): SlotChoice {
  return { key: slotKey(side, col, row, kind), label: labelFor(cols, rows, side, col, row, kind), side, col, row, kind };
}

export function openSlotChoices(input: {
  cols: number;
  rows: number;
  product: { cellSpan: number; part: "FULL" | "HALF" };
  occupancies: Occupancy[];
}) {
  const map = mapOf(input.occupancies);
  const choices: SlotChoice[] = [];
  const half = input.product.part === "HALF" && input.product.cellSpan === 1;
  const standard = input.product.part === "FULL" && input.product.cellSpan === 1;
  const double = input.product.part === "FULL" && input.product.cellSpan === 2;

  for (const side of SIDES) {
    for (let row = 0; row < input.rows; row += 1) {
      for (let col = 0; col < input.cols; col += 1) {
        const state = stateOf(map.get(cellKey(side, col, row)));
        if (half) {
          if (state === "empty" || state === "bottom") choices.push(choice(input.cols, input.rows, side, col, row, "TOP"));
          if (state === "empty" || state === "top") choices.push(choice(input.cols, input.rows, side, col, row, "BOTTOM"));
        }
        if (standard && state === "empty") choices.push(choice(input.cols, input.rows, side, col, row, "FULL"));
      }
      if (!double) continue;
      for (let col = 0; col < input.cols - 1; col += 1) {
        const left = stateOf(map.get(cellKey(side, col, row)));
        const right = stateOf(map.get(cellKey(side, col + 1, row)));
        if (left === "empty" && right === "empty" && isValidDoublePair(input.cols, input.rows, side, col, row)) {
          choices.push(choice(input.cols, input.rows, side, col, row, "DOUBLE"));
        }
      }
    }
  }
  return choices;
}

export function cellsForChoice(choice: Pick<SlotChoice, "side" | "col" | "row" | "kind">): Occupancy[] {
  if (choice.kind === "DOUBLE") {
    return [
      { side: choice.side, col: choice.col, row: choice.row, part: "FULL" },
      { side: choice.side, col: choice.col + 1, row: choice.row, part: "FULL" },
    ];
  }
  const part: PartName = choice.kind === "TOP" || choice.kind === "BOTTOM" ? choice.kind : "FULL";
  return [{ side: choice.side, col: choice.col, row: choice.row, part }];
}

export function placementSlotKey(input: { side: SideName; anchorCol: number; anchorRow: number; cellSpan: number; part?: PartName }) {
  const kind: SlotKind = input.cellSpan === 2 ? "DOUBLE" : input.part === "TOP" || input.part === "BOTTOM" ? input.part : "FULL";
  return slotKey(input.side, input.anchorCol, input.anchorRow, kind);
}
