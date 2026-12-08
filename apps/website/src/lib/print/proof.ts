import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { EDDM_ADDRESS, EDDM_INDICIA_LINES } from "@/lib/print/indicia";
import { headerRect, type Rect, type SlotConfig } from "@/lib/layout/geometry";

export type ProofItem = {
  spotLabel: string;
  rect: Rect;
  title: string;
  lines: string[];
  png?: Buffer;
};

function hex(value: string) {
  const raw = value.replace("#", "");
  const n = Number.parseInt(raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export async function renderProof(input: {
  config: SlotConfig;
  marketName: string;
  monthLabel: string;
  brand: string;
  paper: string;
  ink: string;
  front: ProofItem[];
  back: ProofItem[];
  cardQr?: Buffer;
}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const bleed = input.config.bleedIn * 72;
  const pageWidth = (input.config.postcardWidthIn + input.config.bleedIn * 2) * 72;
  const pageHeight = (input.config.postcardHeightIn + input.config.bleedIn * 2) * 72;

  for (const side of ["front", "back"] as const) {
    const page = doc.addPage([pageWidth, pageHeight]);
    page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: hex(input.paper) });
    const x = (inches: number) => bleed + inches * 72;
    const y = (top: number, height: number) => pageHeight - bleed - (top + height) * 72;

    const trimX = bleed;
    const trimY = bleed;
    const trimW = input.config.postcardWidthIn * 72;
    const trimH = input.config.postcardHeightIn * 72;
    page.drawRectangle({
      x: trimX,
      y: trimY,
      width: trimW,
      height: trimH,
      borderColor: hex(input.ink),
      borderWidth: 0.4,
    });

    const header = headerRect(input.config);
    page.drawRectangle({
      x: x(header.xIn),
      y: y(header.yIn, header.heightIn),
      width: header.widthIn * 72,
      height: header.heightIn * 72,
      color: hex(input.brand),
    });

    if (side === "front") {
      page.drawText(input.marketName, {
        x: x(header.xIn) + 8,
        y: y(header.yIn, header.heightIn) + header.heightIn * 72 * 0.45,
        size: 14,
        font: bold,
        color: rgb(1, 1, 1),
      });
      page.drawText(input.monthLabel, {
        x: x(header.xIn) + 8,
        y: y(header.yIn, header.heightIn) + 8,
        size: 9,
        font,
        color: rgb(1, 1, 1),
      });
      if (input.cardQr) {
        const qr = await doc.embedPng(input.cardQr);
        const size = Math.min(header.heightIn * 72 - 12, 52);
        const qx = x(header.xIn + header.widthIn) - size - 8;
        const qy = y(header.yIn, header.heightIn) + (header.heightIn * 72 - size) / 2;
        page.drawRectangle({ x: qx - 2, y: qy - 2, width: size + 4, height: size + 4, color: rgb(1, 1, 1) });
        page.drawImage(qr, { x: qx, y: qy, width: size, height: size });
      }
    } else {
      page.drawText(EDDM_ADDRESS, {
        x: x(header.xIn) + 8,
        y: y(header.yIn, header.heightIn) + header.heightIn * 36,
        size: 11,
        font: bold,
        color: rgb(1, 1, 1),
      });
      const boxW = 92;
      const boxH = header.heightIn * 72 - 8;
      const boxX = x(header.xIn + header.widthIn) - boxW - 6;
      const boxY = y(header.yIn, header.heightIn) + 4;
      page.drawRectangle({ x: boxX, y: boxY, width: boxW, height: boxH, borderColor: rgb(1, 1, 1), borderWidth: 0.8 });
      EDDM_INDICIA_LINES.forEach((line, index) => {
        page.drawText(line, {
          x: boxX + 6,
          y: boxY + boxH - 11 - index * 9,
          size: 7,
          font: bold,
          color: rgb(1, 1, 1),
        });
      });
    }

    const items = side === "front" ? input.front : input.back;
    for (const item of items) {
      const rect = item.rect;
      const left = x(rect.xIn);
      const bottom = y(rect.yIn, rect.heightIn);
      const width = rect.widthIn * 72;
      const height = rect.heightIn * 72;
      if (item.png) {
        const image = await doc.embedPng(item.png);
        page.drawImage(image, { x: left, y: bottom, width, height });
      } else {
        page.drawRectangle({
          x: left,
          y: bottom,
          width,
          height,
          color: rgb(1, 1, 1),
          borderColor: hex(input.ink),
          borderWidth: 0.6,
        });
        page.drawText(item.title.slice(0, 42), {
          x: left + 6,
          y: bottom + height - 28,
          size: 8,
          font: bold,
          color: hex(input.ink),
        });
        item.lines.slice(0, 3).forEach((line, index) => {
          page.drawText(line.slice(0, 48), {
            x: left + 6,
            y: bottom + height - 40 - index * 10,
            size: 7,
            font,
            color: hex(input.ink),
          });
        });
      }
      page.drawText(item.spotLabel, {
        x: left + 4,
        y: bottom + height - 12,
        size: 8,
        font: bold,
        color: item.png ? rgb(1, 1, 1) : hex(input.brand),
      });
    }
  }

  doc.setTitle(`${input.marketName} proof`);
  doc.setAuthor("NOCO Ads platform");
  return doc.save();
}
