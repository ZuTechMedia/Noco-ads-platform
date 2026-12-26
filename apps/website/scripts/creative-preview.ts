import { mkdir, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { previewDrafts } from "../src/lib/creative/agent";
import { renderAdPng } from "../src/lib/creative/render";

async function main() {
  const out = path.join(process.cwd(), "storage", "creative-preview");
  await mkdir(out, { recursive: true });
  const logo = await sharp({ create: { width: 240, height: 240, channels: 3, background: "#f4d35e" } }).png().toBuffer();
  const logoHref = `data:image/png;base64,${logo.toString("base64")}`;
  const drafts = previewDrafts({
    business: "North Glass",
    offer: "Free estimate this month",
    scrapedDescription: "Windows and doors for Fort Collins homes.",
    revisionNote: "",
    tone: "",
  });
  for (const [variant, draft] of drafts.entries()) {
    const rendered = await renderAdPng({
      ...draft,
      variant,
      widthIn: 2.8,
      heightIn: 3.8,
      bleedIn: 0.125,
      business: "North Glass",
      market: "Old Town Dispatch",
      phone: "970-555-0142",
      website: "northglass.example",
      brand: "#1f4e79",
      accent: "#c45c26",
      ink: "#1c1915",
      paper: "#f5f7fb",
      logoHref,
      qrUrl: "https://oldtowndispatch.com/r/preview",
    });
    const file = path.join(out, `variant-${variant}.png`);
    await writeFile(file, rendered.png);
    console.log(`${file} ${rendered.width}x${rendered.height} ${rendered.dpi}dpi`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
