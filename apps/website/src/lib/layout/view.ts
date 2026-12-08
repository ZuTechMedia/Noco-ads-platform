import { cellKey } from "@/lib/layout/allocate";
import {
  cellRect,
  doubleRect,
  partRect,
  type CellPartName,
  type Rect,
  type SlotConfig,
} from "@/lib/layout/geometry";
import { doubleSpotLabel, halfSpotLabel, spotNumber } from "@/lib/layout/spots";

export type FaceItem = {
  key: string;
  numberLabel: string;
  rect: Rect;
  title: string;
  detail: string;
  tone: "open" | "held" | "booked" | "reserved";
  href: string;
  imageUrl?: string;
  placementId?: string;
};

export type FacePlacement = {
  id: string;
  status: string;
  depositPaid: boolean;
  side: "FRONT" | "BACK";
  anchorCol: number;
  anchorRow: number;
  product: { cellSpan: number; split: string; name: string };
  occupancies: { side: "FRONT" | "BACK"; col: number; row: number; part: "FULL" | "TOP" | "BOTTOM" }[];
  categories: { category: { name: string } }[];
  advertiser: { id: string; businessName: string; isDemo: boolean; status: string } | null;
  trackingLink: { code: string } | null;
  creative: { id: string; approvedVariant: number | null } | null;
};

function partKey(side: string, col: number, row: number, part: string) {
  return `${cellKey(side as "FRONT" | "BACK", col, row)}:${part}`;
}

function sortLabel(label: string) {
  const match = /^(\d+)(?:-(\d+|[AB]))?/.exec(label);
  const start = Number(match?.[1] ?? 0);
  const rest = match?.[2];
  const tie = rest === "A" ? 1 : rest === "B" ? 2 : 0;
  return start * 10 + tie;
}

export function buildFace(input: {
  config: SlotConfig;
  side: "FRONT" | "BACK";
  placements: FacePlacement[];
  demoVisible: boolean;
  reserveHref: string;
  linkOpenSlots?: boolean;
}): FaceItem[] {
  const { config, side } = input;
  const openHref = input.linkOpenSlots === false ? "" : input.reserveHref;
  const consumed = new Set<string>();
  const items: FaceItem[] = [];

  for (const placement of input.placements) {
    if (placement.status === "RELEASED" || placement.side !== side) continue;
    const names = placement.categories.map((item) => item.category.name);
    const hiddenDemo = Boolean(placement.advertiser?.isDemo) && !input.demoVisible;
    const named = Boolean(placement.advertiser) && (placement.depositPaid || placement.status === "PAID") && !hiddenDemo && placement.advertiser?.status === "ACTIVE";
    const title = named ? placement.advertiser?.businessName || "Advertiser" : hiddenDemo || placement.depositPaid || placement.status === "PAID" ? "Reserved" : "Held";
    const tone = named ? "booked" : placement.depositPaid || placement.status === "PAID" ? "reserved" : "held";
    const href = named && placement.trackingLink ? `/a/${placement.trackingLink.code}` : named ? `/advertisers/${placement.advertiser?.id}` : input.linkOpenSlots === false ? "" : input.reserveHref;
    const imageUrl =
      named && placement.creative?.approvedVariant != null
        ? `/api/creative/${placement.creative.id}/file?variant=${placement.creative.approvedVariant}`
        : undefined;
    const detail = names.join(" · ") || placement.product.name;

    if (placement.product.cellSpan === 2 && placement.product.split === "FULL") {
      const start = spotNumber(config.cols, config.rows, side, placement.anchorCol, placement.anchorRow);
      consumed.add(partKey(side, placement.anchorCol, placement.anchorRow, "FULL"));
      consumed.add(partKey(side, placement.anchorCol + 1, placement.anchorRow, "FULL"));
      items.push({
        key: placement.id,
        placementId: placement.id,
        numberLabel: doubleSpotLabel(start),
        rect: doubleRect(config, placement.anchorCol, placement.anchorRow),
        title,
        detail: `${detail} · Double`,
        tone: tone === "held" ? "held" : tone,
        href,
        imageUrl,
      });
      continue;
    }

    for (const cell of placement.occupancies.filter((item) => item.side === side)) {
      consumed.add(partKey(side, cell.col, cell.row, cell.part));
      const number = spotNumber(config.cols, config.rows, side, cell.col, cell.row);
      const numberLabel = cell.part === "FULL" ? String(number) : halfSpotLabel(number, cell.part);
      items.push({
        key: `${placement.id}-${cell.part}`,
        placementId: placement.id,
        numberLabel,
        rect: partRect(config, cell.col, cell.row, cell.part as CellPartName),
        title,
        detail: cell.part === "FULL" ? detail : `${detail} · Half`,
        tone,
        href,
        imageUrl,
      });
    }
  }

  for (let row = 0; row < config.rows; row += 1) {
    for (let col = 0; col < config.cols; col += 1) {
      const number = spotNumber(config.cols, config.rows, side, col, row);
      if (consumed.has(partKey(side, col, row, "FULL"))) continue;
      const topTaken = consumed.has(partKey(side, col, row, "TOP"));
      const bottomTaken = consumed.has(partKey(side, col, row, "BOTTOM"));
      if (!topTaken && !bottomTaken) {
        items.push({
          key: cellKey(side, col, row),
          numberLabel: String(number),
          rect: cellRect(config, col, row),
          title: "Available",
          detail: "Open category",
          tone: "open",
          href: openHref,
        });
        continue;
      }
      if (!topTaken) {
        items.push({
          key: `${cellKey(side, col, row)}:TOP`,
          numberLabel: halfSpotLabel(number, "TOP"),
          rect: partRect(config, col, row, "TOP"),
          title: "Available",
          detail: "Open half",
          tone: "open",
          href: openHref,
        });
      }
      if (!bottomTaken) {
        items.push({
          key: `${cellKey(side, col, row)}:BOTTOM`,
          numberLabel: halfSpotLabel(number, "BOTTOM"),
          rect: partRect(config, col, row, "BOTTOM"),
          title: "Available",
          detail: "Open half",
          tone: "open",
          href: openHref,
        });
      }
    }
  }

  return items.sort((a, b) => sortLabel(a.numberLabel) - sortLabel(b.numberLabel));
}
