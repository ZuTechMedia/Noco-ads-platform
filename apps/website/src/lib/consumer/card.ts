import { currentPublication } from "@/lib/issues/calendar";

export function consumerCardUrl(domain: string) {
  const host = domain.trim().toLowerCase().replace(/^www\./, "");
  return host ? `https://${host}/` : "";
}

export function offerLinkLabel(offer: string, website: string) {
  if (!website.trim()) return "";
  const featured = offer.trim();
  return featured || "Visit website";
}

export function consumerIssue<T extends { year: number; month: number }>(issues: T[], now = new Date()) {
  if (issues.length === 0) return undefined;
  const current = currentPublication(now);
  return issues.find((issue) => issue.year === current.year && issue.month === current.month)
    ?? [...issues].sort((a, b) => a.year - b.year || a.month - b.month)[0];
}
