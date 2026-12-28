import { existsSync, mkdirSync, writeFileSync } from "fs";
import os from "os";
import path from "path";

// Ad text is SVG rendered by sharp (librsvg + fontconfig). Vercel's Linux
// runtime ships no system fonts, so without this every headline and phone
// number renders blank. The DejaVu condensed faces in ./fonts are bundled with
// the functions (see outputFileTracingIncludes in next.config.ts) and pointed
// to by a fontconfig file written to the temp directory before the first render.
export const SERIF_FAMILY = "'DejaVu Serif', Georgia, serif";
export const SANS_FAMILY = "'DejaVu Sans', Arial, sans-serif";

let configured = false;

export function fontsDirectory() {
  const candidates = [path.join(process.cwd(), "fonts"), path.join(process.cwd(), "apps", "website", "fonts")];
  return candidates.find((dir) => existsSync(dir)) ?? candidates[0];
}

export function ensureFonts() {
  if (configured) return;
  configured = true;
  const dir = fontsDirectory();
  if (!existsSync(dir)) return;
  try {
    const base = path.join(os.tmpdir(), "noco-fontconfig");
    const cache = path.join(base, "cache");
    mkdirSync(cache, { recursive: true });
    const file = path.join(base, "fonts.conf");
    const xml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    writeFileSync(
      file,
      `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${xml(dir)}</dir>
  <cachedir>${xml(cache)}</cachedir>
  <alias><family>serif</family><prefer><family>DejaVu Serif</family></prefer></alias>
  <alias><family>sans-serif</family><prefer><family>DejaVu Sans</family></prefer></alias>
  <alias><family>Georgia</family><prefer><family>DejaVu Serif</family></prefer></alias>
  <alias><family>Arial</family><prefer><family>DejaVu Sans</family></prefer></alias>
</fontconfig>
`,
    );
    // Fontconfig reads these on first use, which happens at the first text render.
    process.env.FONTCONFIG_FILE = file;
    process.env.FONTCONFIG_PATH = base;
  } catch (error) {
    console.error("Could not configure ad fonts", error);
  }
}
