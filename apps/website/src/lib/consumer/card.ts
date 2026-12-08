export function consumerCardUrl(domain: string) {
  const host = domain.trim().toLowerCase().replace(/^www\./, "");
  return host ? `https://${host}/` : "";
}

export function offerLinkLabel(offer: string, website: string) {
  if (!website.trim()) return "";
  const featured = offer.trim();
  return featured || "Visit website";
}

export function consumerIssue<T extends { year: number; month: number; dropDate: Date }>(issues: T[], now = new Date()) {
  if (issues.length === 0) return undefined;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver", year: "numeric", month: "2-digit" }).format(now).split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const current = issues.find((issue) => issue.year === year && issue.month === month);
  if (current) return current;
  const dropped = issues.filter((issue) => issue.dropDate.getTime() <= now.getTime()).sort((a, b) => a.dropDate.getTime() - b.dropDate.getTime());
  if (dropped.length) return dropped.at(-1);
  return [...issues].sort((a, b) => a.year - b.year || a.month - b.month)[0];
}
