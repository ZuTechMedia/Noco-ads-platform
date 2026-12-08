import { isValidDoublePair } from "@/lib/layout/spots";

export type SideName = "FRONT" | "BACK";
export type PartName = "FULL" | "TOP" | "BOTTOM";

export type Occupancy = {
  side: SideName;
  col: number;
  row: number;
  part: PartName;
};

export type ProductShape = {
  cellSpan: number;
  part: "FULL" | "HALF";
  categoryCount: number;
};

export type PlannedCell = {
  side: SideName;
  col: number;
  row: number;
  part: PartName;
};

export type Allocation =
  | {
      ok: true;
      side: SideName;
      anchorCol: number;
      anchorRow: number;
      cells: PlannedCell[];
    }
  | {
      ok: false;
      reason: "category_taken" | "need_categories" | "duplicate_category" | "no_space" | "bad_product";
    };

const SIDES: SideName[] = ["FRONT", "BACK"];

export function cellKey(side: SideName, col: number, row: number) {
  return `${side}:${col}:${row}`;
}

type CellState = "empty" | "full" | "top" | "bottom" | "both" | "invalid";

function stateOf(parts: PartName[] | undefined): CellState {
  if (!parts || parts.length === 0) return "empty";
  const full = parts.includes("FULL");
  const top = parts.includes("TOP");
  const bottom = parts.includes("BOTTOM");
  if (full && (top || bottom)) return "invalid";
  if (full) return "full";
  if (top && bottom) return "both";
  if (top) return "top";
  if (bottom) return "bottom";
  return "invalid";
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

type Spot = { side: SideName; col: number; row: number };

function eachCell(cols: number, rows: number, visit: (spot: Spot, state: CellState) => void, map: Map<string, PartName[]>) {
  for (const side of SIDES) {
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        visit({ side, col, row }, stateOf(map.get(cellKey(side, col, row))));
      }
    }
  }
}

function emptySpots(cols: number, rows: number, map: Map<string, PartName[]>) {
  const spots: Spot[] = [];
  eachCell(cols, rows, (spot, state) => {
    if (state === "empty") spots.push(spot);
  }, map);
  return spots;
}

function neighborCount(spots: Spot[], spot: Spot) {
  const keys = new Set(spots.map((item) => cellKey(item.side, item.col, item.row)));
  let count = 0;
  if (keys.has(cellKey(spot.side, spot.col - 1, spot.row))) count += 1;
  if (keys.has(cellKey(spot.side, spot.col + 1, spot.row))) count += 1;
  return count;
}

function preferOrphans(spots: Spot[]) {
  return [...spots].sort((a, b) => {
    const delta = neighborCount(spots, a) - neighborCount(spots, b);
    if (delta !== 0) return delta;
    if (a.side !== b.side) return a.side === "FRONT" ? -1 : 1;
    if (a.col !== b.col) return b.col - a.col;
    return a.row - b.row;
  });
}

export function inventory(cols: number, rows: number, occupancies: Occupancy[]) {
  const map = mapOf(occupancies);
  let emptyCells = 0;
  let partial = 0;
  eachCell(cols, rows, (_spot, state) => {
    if (state === "empty") emptyCells += 1;
    else if (state === "top" || state === "bottom") partial += 1;
  }, map);

  let doubles = 0;
  for (const side of SIDES) {
    for (let row = 0; row < rows; row += 1) {
      let col = 0;
      while (col < cols) {
        const left = stateOf(map.get(cellKey(side, col, row)));
        const right = col + 1 < cols ? stateOf(map.get(cellKey(side, col + 1, row))) : "full";
        if (left === "empty" && right === "empty") {
          doubles += 1;
          col += 2;
        } else {
          col += 1;
        }
      }
    }
  }

  return { standard: emptyCells, half: emptyCells * 2 + partial, double: doubles };
}

export function planAllocation(input: {
  cols: number;
  rows: number;
  product: ProductShape;
  categoryIds: string[];
  occupancies: Occupancy[];
  heldCategoryIds: string[];
}): Allocation {
  const { product, categoryIds } = input;
  if (new Set(categoryIds).size !== categoryIds.length) {
    return { ok: false, reason: "duplicate_category" };
  }
  if (categoryIds.length !== product.categoryCount) {
    return { ok: false, reason: "need_categories" };
  }
  const held = new Set(input.heldCategoryIds);
  if (categoryIds.some((id) => held.has(id))) {
    return { ok: false, reason: "category_taken" };
  }

  const half = product.part === "HALF" && product.cellSpan === 1;
  const standard = product.part === "FULL" && product.cellSpan === 1;
  const double = product.part === "FULL" && product.cellSpan === 2;
  if (!half && !standard && !double) return { ok: false, reason: "bad_product" };

  const map = mapOf(input.occupancies);

  if (half) {
    for (const side of SIDES) {
      for (let row = 0; row < input.rows; row += 1) {
        for (let col = 0; col < input.cols; col += 1) {
          const state = stateOf(map.get(cellKey(side, col, row)));
          if (state === "top" || state === "bottom") {
            const part: PartName = state === "top" ? "BOTTOM" : "TOP";
            return {
              ok: true,
              side,
              anchorCol: col,
              anchorRow: row,
              cells: [{ side, col, row, part }],
            };
          }
        }
      }
    }
  }

  if (half || standard) {
    const spots = preferOrphans(emptySpots(input.cols, input.rows, map));
    const spot = spots[0];
    if (!spot) return { ok: false, reason: "no_space" };
    const part: PartName = half ? "TOP" : "FULL";
    return {
      ok: true,
      side: spot.side,
      anchorCol: spot.col,
      anchorRow: spot.row,
      cells: [{ side: spot.side, col: spot.col, row: spot.row, part }],
    };
  }

  for (const side of SIDES) {
    for (let row = 0; row < input.rows; row += 1) {
      for (let col = 0; col < input.cols - 1; col += 1) {
        const left = stateOf(map.get(cellKey(side, col, row)));
        const right = stateOf(map.get(cellKey(side, col + 1, row)));
        if (left === "empty" && right === "empty" && isValidDoublePair(input.cols, input.rows, side, col, row)) {
          return {
            ok: true,
            side,
            anchorCol: col,
            anchorRow: row,
            cells: [
              { side, col, row, part: "FULL" },
              { side, col: col + 1, row, part: "FULL" },
            ],
          };
        }
      }
    }
  }
  return { ok: false, reason: "no_space" };
}
