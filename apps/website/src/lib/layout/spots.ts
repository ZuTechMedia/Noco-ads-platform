export type SpotSide = "FRONT" | "BACK";
export type HalfPart = "TOP" | "BOTTOM";

export function spotNumber(cols: number, rows: number, side: SpotSide, col: number, row: number) {
  const perSide = cols * rows;
  const index = row * cols + col + 1;
  return side === "BACK" ? perSide + index : index;
}

export function halfSpotLabel(number: number, part: HalfPart) {
  return `${number}-${part === "TOP" ? "A" : "B"}`;
}

export function doubleSpotLabel(start: number) {
  return `${start}-${start + 1}`;
}

export type SpotPair = {
  side: SpotSide;
  row: number;
  col: number;
  label: string;
  spots: [number, number];
};

/** Horizontal neighbors in the same row. Never crosses a row or a side. */
export function validDoublePairs(cols: number, rows: number): SpotPair[] {
  const pairs: SpotPair[] = [];
  for (const side of ["FRONT", "BACK"] as const) {
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols - 1; col += 1) {
        const left = spotNumber(cols, rows, side, col, row);
        const right = spotNumber(cols, rows, side, col + 1, row);
        pairs.push({ side, row, col, label: `${left}-${right}`, spots: [left, right] });
      }
    }
  }
  return pairs;
}

export function isValidDoublePair(cols: number, rows: number, side: SpotSide, col: number, row: number) {
  return validDoublePairs(cols, rows).some((pair) => pair.side === side && pair.col === col && pair.row === row);
}

export function placementSpotLabel(input: {
  cols: number;
  rows: number;
  side: SpotSide;
  anchorCol: number;
  anchorRow: number;
  cellSpan: number;
  part?: HalfPart | "FULL";
}) {
  const number = spotNumber(input.cols, input.rows, input.side, input.anchorCol, input.anchorRow);
  if (input.cellSpan === 2) return doubleSpotLabel(number);
  if (input.part === "TOP" || input.part === "BOTTOM") return halfSpotLabel(number, input.part);
  return String(number);
}
