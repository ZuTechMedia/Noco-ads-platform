import sharp from "sharp";

const HEX = /#([0-9a-f]{3}|[0-9a-f]{6})\b/gi;
const RGB = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi;

export function colorsFromHtml(html: string) {
  const found: string[] = [];
  for (const match of html.matchAll(HEX)) {
    const hex = expand(match[1]);
    if (hex && usable(hex)) found.push(hex);
  }
  for (const match of html.matchAll(RGB)) {
    const hex = rgb(Number(match[1]), Number(match[2]), Number(match[3]));
    if (usable(hex)) found.push(hex);
  }
  return rank(found).slice(0, 4);
}

export async function colorsFromImage(bytes: Buffer) {
  const { data, info } = await sharp(bytes).resize(48, 48, { fit: "inside" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const counts = new Map<string, number>();
  for (let i = 0; i < data.length; i += info.channels) {
    const hex = rgb(data[i], data[i + 1], data[i + 2]);
    if (!usable(hex)) continue;
    const key = bucket(hex);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([hex]) => hex);
}

export function mergeBrandColors(...groups: string[][]) {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const group of groups) {
    for (const color of group) {
      const hex = color.toLowerCase();
      if (!/^#[0-9a-f]{6}$/.test(hex) || seen.has(hex)) continue;
      seen.add(hex);
      merged.push(hex);
    }
  }
  return merged;
}

function rank(colors: string[]) {
  const counts = new Map<string, number>();
  for (const color of colors) counts.set(color, (counts.get(color) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
}

function expand(value: string) {
  const raw = value.toLowerCase();
  if (raw.length === 3) return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`;
  if (raw.length === 6) return `#${raw}`;
  return "";
}

function rgb(r: number, g: number, b: number) {
  return `#${[r, g, b].map((part) => Math.max(0, Math.min(255, part)).toString(16).padStart(2, "0")).join("")}`;
}

function bucket(hex: string) {
  const n = (start: number) => Math.round(parseInt(hex.slice(start, start + 2), 16) / 16) * 16;
  return rgb(Math.min(255, n(1)), Math.min(255, n(3)), Math.min(255, n(5)));
}

function usable(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max > 245 && min > 235) return false;
  if (max < 18) return false;
  return max - min > 12 || max < 220;
}
