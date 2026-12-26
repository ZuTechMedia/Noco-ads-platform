import { colorsFromHtml } from "@/lib/creative/brand-research";

export type AdDraft = {
  headline: string;
  body: string;
  offer: string;
  layout: string;
};

export type BrandHints = {
  title: string;
  description: string;
  color: string;
  image: string;
  colors: string[];
};

export function parseBrandHtml(html: string): BrandHints {
  const title = decode(attr(html, /<title[^>]*>([^<]*)<\/title>/i));
  const description = decode(
    meta(html, "name", "description") || meta(html, "property", "og:description"),
  );
  const color = normalizeHex(meta(html, "name", "theme-color"));
  const image = meta(html, "property", "og:image");
  const colors = [color, ...colorsFromHtml(html)].filter(Boolean);
  return { title, description, color: colors[0] || "", image, colors: [...new Set(colors)].slice(0, 4) };
}

export function previewDrafts(input: {
  business: string;
  offer: string;
  scrapedDescription: string;
  revisionNote: string;
  tone: string;
}): [AdDraft, AdDraft, AdDraft] {
  const offer = clip(input.offer || input.business, 80);
  const note = input.revisionNote.trim();
  const scraped = clip(input.scrapedDescription.trim(), 160);
  const tone = input.tone.trim();
  const base = note || scraped || `${input.business} is in this month's postcard.`;
  return [
    { headline: offer, body: clip(tone ? `${tone}. ${base}` : base, 180), offer, layout: "offer-bar" },
    { headline: clip(input.business, 80), body: clip(note || offer, 180), offer, layout: "split-panel" },
    { headline: clip(note ? offer : input.business, 80), body: clip(note || scraped || offer, 180), offer, layout: "brand-band" },
  ];
}

export function aiConfig() {
  const provider = process.env.AI_PROVIDER?.trim().toLowerCase() || "";
  const key = process.env.AI_API_KEY?.trim() || "";
  if (!key || !provider || provider === "preview") return { mode: "preview" as const };
  if (provider !== "openai" && provider !== "anthropic") return { mode: "preview" as const };
  const model = process.env.AI_MODEL?.trim() || (provider === "openai" ? "gpt-4o-mini" : "claude-3-5-haiku-latest");
  return { mode: "live" as const, provider, key, model };
}

export async function draftAdCopy(input: {
  business: string;
  offer: string;
  scrapedDescription: string;
  revisionNote: string;
  tone: string;
  size: string;
}) {
  const preview = previewDrafts(input);
  const config = aiConfig();
  if (config.mode === "preview") return { source: "preview" as const, drafts: preview };
  try {
    const live = await requestLiveDrafts(config, input);
    if (live) return { source: "live" as const, drafts: live };
  } catch {
    /* The postcard still has to be made when the provider is down. */
  }
  return { source: "preview" as const, drafts: preview };
}

export async function scrapeWebsite(url: string): Promise<BrandHints | null> {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: "follow" });
    if (!response.ok) return null;
    const html = (await response.text()).slice(0, 200_000);
    return parseBrandHtml(html);
  } catch {
    return null;
  }
}

async function requestLiveDrafts(
  config: { provider: string; key: string; model: string },
  input: { business: string; offer: string; scrapedDescription: string; revisionNote: string; tone: string; size: string },
) {
  const prompt = [
    "Write three postcard ads as JSON: {\"drafts\":[{\"headline\":\"\",\"body\":\"\",\"offer\":\"\",\"layout\":\"offer-bar|split-panel|brand-band\"}]}",
    `Business: ${input.business}`,
    `Offer: ${input.offer}`,
    `Size: ${input.size}`,
    `Site copy: ${input.scrapedDescription}`,
    `Tone: ${input.tone}`,
    `Revision: ${input.revisionNote}`,
    "Headlines under 80 characters. Body under 180 characters. No hashtags.",
  ].join("\n");
  const response = config.provider === "openai"
    ? await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: { authorization: `Bearer ${config.key}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: config.model,
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
        }),
      })
    : await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: {
          "x-api-key": config.key,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({ model: config.model, max_tokens: 800, messages: [{ role: "user", content: prompt }] }),
      });
  if (!response.ok) return null;
  const payload = await response.json();
  const text = config.provider === "openai" ? payload?.choices?.[0]?.message?.content : payload?.content?.[0]?.text;
  return normalizeDrafts(text);
}

function normalizeDrafts(text: unknown): [AdDraft, AdDraft, AdDraft] | null {
  if (typeof text !== "string") return null;
  const parsed = JSON.parse(text) as { drafts?: AdDraft[] };
  const drafts = parsed.drafts?.slice(0, 3).map((draft, index) => ({
    headline: clip(String(draft.headline || ""), 80),
    body: clip(String(draft.body || ""), 180),
    offer: clip(String(draft.offer || ""), 80),
    layout: ["offer-bar", "split-panel", "brand-band"][index] || "offer-bar",
  }));
  if (!drafts || drafts.length !== 3 || drafts.some((draft) => draft.headline.length < 2)) return null;
  return drafts as [AdDraft, AdDraft, AdDraft];
}

function meta(html: string, attrName: string, attrValue: string) {
  const pattern = new RegExp(`<meta\\s+[^>]*${attrName}=["']${attrValue}["'][^>]*>`, "i");
  const tag = html.match(pattern)?.[0] || "";
  if (!tag) {
    const swapped = new RegExp(`<meta\\s+[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${attrValue}["'][^>]*>`, "i");
    return html.match(swapped)?.[1] || "";
  }
  return tag.match(/content=["']([^"']*)["']/i)?.[1] || "";
}

function attr(html: string, pattern: RegExp) {
  return html.match(pattern)?.[1] || "";
}

function decode(value: string) {
  return value.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replace(/\s+/g, " ").trim();
}

function normalizeHex(value: string) {
  const match = value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  return match ? `#${match[1]}` : "";
}

function clip(value: string, max: number) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1).trim()}…` : trimmed;
}
