import sharp from "sharp";
import { colorsFromImage } from "@/lib/creative/brand-research";
import { pixels } from "@/lib/layout/geometry";

export type OwnAdReview = {
  width: number;
  height: number;
  targetWidth: number;
  targetHeight: number;
  colors: string[];
  suggestions: string[];
};

export function printPixels(widthIn: number, heightIn: number, bleedIn = 0.125) {
  return {
    width: pixels(widthIn + bleedIn * 2),
    height: pixels(heightIn + bleedIn * 2),
  };
}

export async function reviewOwnAd(bytes: Buffer, widthIn: number, heightIn: number, bleedIn = 0.125): Promise<OwnAdReview> {
  const meta = await sharp(bytes).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const target = printPixels(widthIn, heightIn, bleedIn);
  const colors = await colorsFromImage(bytes);
  const suggestions: string[] = [];
  const sourceRatio = width / Math.max(1, height);
  const targetRatio = target.width / target.height;
  if (width < target.width || height < target.height) {
    suggestions.push(`This file is ${width}×${height} pixels. The slot prints at ${target.width}×${target.height} pixels and 300 DPI, so a smaller file will look soft on the card.`);
  }
  if (Math.abs(sourceRatio - targetRatio) / targetRatio > 0.08) {
    suggestions.push("The shape does not match the slot. The ad will be fitted inside the slot on your paper color so the picture is not stretched or cropped into a muddy edge.");
  } else if (width !== target.width || height !== target.height) {
    suggestions.push(`The file will be scaled to ${target.width}×${target.height} pixels so it fills the slot at print size.`);
  }
  if (!colors.length) suggestions.push("The file is mostly white or black, so the card will keep the market colors around it.");
  else suggestions.push(`Colors kept from this file: ${colors.join(", ")}.`);
  if (!suggestions.some((item) => item.includes("soft"))) {
    suggestions.push("The resolution is high enough for a sharp print at this slot size.");
  }
  return { width, height, targetWidth: target.width, targetHeight: target.height, colors, suggestions };
}

export async function fitOwnAd(bytes: Buffer, widthIn: number, heightIn: number, paper: string, bleedIn = 0.125) {
  const target = printPixels(widthIn, heightIn, bleedIn);
  const png = await sharp(bytes)
    .resize(target.width, target.height, { fit: "contain", background: paper || "#f5f7fb" })
    .png()
    .toBuffer();
  return { png, ...target, dpi: 300 };
}

export async function socialFromOwnAd(bytes: Buffer, width: number, height: number, paper: string) {
  return sharp(bytes)
    .resize(width, height, { fit: "contain", background: paper || "#f5f7fb" })
    .png()
    .toBuffer();
}
