import QRCode from "qrcode";
import sharp from "sharp";
import { ensureFonts, SANS_FAMILY, SERIF_FAMILY } from "@/lib/creative/fonts";
import { pixels } from "@/lib/layout/geometry";

// Point fontconfig at the bundled fonts before anything renders text.
ensureFonts();

export function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export type AdCopy = {
  business: string;
  market: string;
  headline: string;
  body: string;
  offer: string;
  phone: string;
  website: string;
  brand: string;
  accent: string;
  ink: string;
  paper: string;
  logoHref?: string;
  photoHref?: string;
};

export function qrBox(width: number, height: number) {
  const size = Math.round(Math.min(width, height) * (width / height > 1.35 ? 0.32 : 0.22));
  const margin = Math.round(Math.min(width, height) * 0.05);
  return { size: Math.max(64, size), left: width - Math.max(64, size) - margin, top: height - Math.max(64, size) - margin };
}

function wrapText(value: string, maxChars: number) {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && next.length > maxChars) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function textBlock(lines: string[], x: number, y: number, size: number, fill: string, family: string) {
  return lines
    .map(
      (line, index) =>
        `<text x="${x}" y="${y + index * Math.round(size * 1.25)}" fill="${fill}" font-size="${size}" font-family="${family}">${escapeXml(line)}</text>`,
    )
    .join("");
}

export function adSvg(input: AdCopy & { width: number; height: number; pad: number; variant: number }) {
  const { width, height, pad, variant } = input;
  const wide = width / height > 1.2;
  const titleSize = Math.max(22, Math.min(Math.round(height * (wide ? 0.12 : 0.07)), Math.round(width * 0.07)));
  const bodySize = Math.max(16, Math.min(Math.round(titleSize * 0.48), Math.round(width * 0.035)));
  const titleChars = Math.max(12, Math.floor((width - pad * 2) / (titleSize * 0.55)));
  const bodyChars = Math.max(18, Math.floor((width - pad * 2) / (bodySize * 0.55)));
  const business = escapeXml(input.business);
  const offer = escapeXml(input.offer);
  const phone = escapeXml(input.phone);
  const market = escapeXml(input.market);
  const headlineLines = wrapText(input.headline || input.business, titleChars);
  const bodyLines = wrapText(input.body, bodyChars);
  const quiet = qrBox(width, height);
  const logoSize = Math.round(Math.min(height, width) * 0.16);
  const logoX = variant === 1 ? width - pad - logoSize : pad;
  const logoY = variant === 1 ? pad + Math.round(height * 0.22) : pad;
  const logo = input.logoHref
    ? `<rect x="${logoX}" y="${logoY}" width="${logoSize}" height="${logoSize}" rx="${Math.round(logoSize * 0.08)}" fill="${input.paper}"/><image href="${input.logoHref}" xlink:href="${input.logoHref}" x="${logoX}" y="${logoY}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>`
    : "";
  const photo = input.photoHref
    ? `<image href="${input.photoHref}" x="${Math.round(width * 0.55)}" y="${pad}" width="${Math.round(width * 0.4)}" height="${Math.round(height - pad * 2)}" preserveAspectRatio="xMidYMid slice"/>`
    : "";

  let inner = "";
  if (variant === 1) {
    inner = `
      <rect width="${width}" height="${height}" fill="${input.paper}"/>
      <rect x="0" y="0" width="${width}" height="${Math.round(height * 0.18)}" fill="${input.brand}"/>
      <text x="${pad}" y="${Math.round(height * 0.12)}" fill="${input.paper}" font-size="${bodySize}" font-family="${SERIF_FAMILY}">${market}</text>
      ${textBlock(wrapText(input.offer || input.headline || input.business, titleChars), pad, pad + Math.round(height * 0.28), titleSize, input.ink, SERIF_FAMILY)}
      <text x="${pad}" y="${pad + Math.round(height * 0.5)}" fill="${input.ink}" font-size="${bodySize}" font-family="${SANS_FAMILY}">${business}</text>
      <text x="${pad}" y="${height - pad}" fill="${input.brand}" font-size="${bodySize}" font-family="${SANS_FAMILY}">${phone}</text>
      ${logo}`;
  } else if (variant === 2) {
    const panel = Math.round(width * (wide ? 0.34 : 0.42));
    const nameSize = Math.max(16, Math.round(titleSize * 0.48));
    const nameLines = wrapText(input.business, Math.max(8, Math.floor((panel - pad * 2) / (nameSize * 0.55))));
    const rightChars = Math.max(10, Math.floor((width - panel - pad * 2) / (titleSize * 0.55)));
    const rightBodyChars = Math.max(14, Math.floor((width - panel - pad * 2) / (bodySize * 0.55)));
    inner = `
      <rect width="${width}" height="${height}" fill="${input.paper}"/>
      <rect width="${panel}" height="${height}" fill="${input.brand}"/>
      ${photo}
      ${logo}
      ${textBlock(nameLines, pad, pad + logoSize + nameSize, nameSize, input.paper, SERIF_FAMILY)}
      ${textBlock(wrapText(input.headline || input.business, rightChars), panel + pad, pad + titleSize, titleSize, input.ink, SERIF_FAMILY)}
      ${textBlock(wrapText(input.body, rightBodyChars), panel + pad, pad + titleSize + bodySize * 4, bodySize, input.ink, SANS_FAMILY)}
      <text x="${pad}" y="${height - pad}" fill="${input.accent}" font-size="${bodySize}" font-family="${SANS_FAMILY}">${phone}</text>`;
  } else {
    inner = `
      <rect width="${width}" height="${height}" fill="${input.paper}"/>
      <rect x="0" y="0" width="${width}" height="${Math.round(height * (wide ? 0.22 : 0.16))}" fill="${input.brand}"/>
      <text x="${pad + (logo ? Math.round(height * 0.2) : 0)}" y="${Math.round(height * 0.11)}" fill="${input.paper}" font-size="${bodySize}" font-family="${SANS_FAMILY}">${market}</text>
      ${logo}
      ${textBlock(headlineLines, pad, Math.round(height * 0.32), titleSize, input.ink, SERIF_FAMILY)}
      ${textBlock(bodyLines, pad, Math.round(height * 0.32) + titleSize * 2, bodySize, input.ink, SANS_FAMILY)}
      <rect x="${pad}" y="${Math.round(height * 0.62)}" width="${Math.round(width * 0.55)}" height="${Math.round(bodySize * 2.2)}" rx="4" fill="${input.accent}"/>
      <text x="${pad + 10}" y="${Math.round(height * 0.62) + bodySize * 1.5}" fill="${input.ink}" font-size="${bodySize}" font-family="${SANS_FAMILY}">${offer || business}</text>
      <text x="${pad}" y="${height - pad}" fill="${input.brand}" font-size="${bodySize}" font-family="${SANS_FAMILY}">${phone}</text>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${inner}
  <rect x="${quiet.left - 6}" y="${quiet.top - 6}" width="${quiet.size + 12}" height="${quiet.size + 12}" fill="${input.paper}"/>
</svg>`;
}

export async function renderAdPng(input: AdCopy & { widthIn: number; heightIn: number; bleedIn: number; variant: number; qrUrl?: string }) {
  const width = pixels(input.widthIn + input.bleedIn * 2);
  const height = pixels(input.heightIn + input.bleedIn * 2);
  const bleed = Math.max(0, Math.round((width - pixels(input.widthIn)) / 2));
  ensureFonts();
  const svg = adSvg({ ...input, width, height, pad: bleed + pixels(0.08) });
  let png = await sharp(Buffer.from(svg)).png().toBuffer();
  if (input.qrUrl) {
    const box = qrBox(width, height);
    const qr = await QRCode.toBuffer(input.qrUrl, { type: "png", margin: 0, width: box.size, errorCorrectionLevel: "M" });
    png = await sharp(png).composite([{ input: qr, left: box.left, top: box.top }]).png().toBuffer();
  }
  return { png, width, height, dpi: 300 };
}

export async function renderSocialPng(input: AdCopy & { width: number; height: number; variant: number }) {
  ensureFonts();
  const svg = adSvg({ ...input, pad: Math.round(Math.min(input.width, input.height) * 0.06) });
  return sharp(Buffer.from(svg)).resize(input.width, input.height).png().toBuffer();
}

export const SOCIAL_SIZES = [
  { id: "feed-square", width: 1080, height: 1080, label: "Facebook and Instagram feed" },
  { id: "feed-portrait", width: 1080, height: 1350, label: "Instagram portrait" },
  { id: "story", width: 1080, height: 1920, label: "Stories, Reels, and TikTok" },
  { id: "link", width: 1200, height: 628, label: "Facebook link" },
] as const;

export function suggestedCaptions(input: { business: string; offer: string; market: string; url: string }) {
  const offer = input.offer ? `${input.offer}. ` : "";
  return [
    `${offer}${input.business} is on this month's ${input.market}. ${input.url}`.trim(),
    `Neighbors, ${input.business} is in the ${input.market}. ${input.url}`,
    `This month's ${input.market}: ${input.business}. ${input.offer || "See the offer."} ${input.url}`,
  ];
}

export type SocialPublisher = {
  id: string;
  label: string;
  publish(input: { caption: string; link: string }): Promise<{ externalId: string }>;
};

/** Direct posting is intentionally not wired. Add a publisher here later. */
export const socialPublishers: SocialPublisher[] = [];
