import { telHref } from "@/lib/format";
import type { Stats } from "@/lib/tracking/stats";

export function buildReportEmail(input: {
  kind: "weekly" | "monthly";
  business: string;
  market: string;
  rangeLabel: string;
  stats: Stats;
  portalUrl: string;
  contactPhone?: string;
  contactEmail?: string;
}) {
  const label = input.kind === "weekly" ? "Weekly" : "Monthly";
  const subject = `${label} postcard report · ${input.business}`;
  const top = input.stats.topDays.map((day) => `${day.date} (${day.total})`).join(", ") || "No activity yet";
  const text = [
    `${label} report for ${input.business}`,
    input.market,
    input.rangeLabel,
    `Scans: ${input.stats.scans}`,
    `Page views: ${input.stats.views}`,
    `Call taps: ${input.stats.calls}`,
    `Website taps: ${input.stats.websiteClicks}`,
    `Direction taps: ${input.stats.directionClicks}`,
    `Busiest days: ${top}`,
    `Portal: ${input.portalUrl}`,
    input.contactPhone || input.contactEmail ? `Questions: ${[input.contactPhone, input.contactEmail].filter(Boolean).join(" · ")}` : "",
  ].filter(Boolean).join("\n");
  const html = `<!doctype html><html><body style="font-family:Georgia,serif;color:#172033;background:#f6f7f4;padding:24px">
  <table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e4e0d8;padding:24px">
    <tr><td>
      <p style="letter-spacing:.14em;text-transform:uppercase;font-size:12px;margin:0 0 8px">${label} report</p>
      <h1 style="font-size:28px;line-height:1.1;margin:0 0 8px">${escapeHtml(input.business)}</h1>
      <p style="margin:0 0 16px">${escapeHtml(input.market)} · ${escapeHtml(input.rangeLabel)}</p>
      <table role="presentation" width="100%" style="border-collapse:collapse">
        ${row("Scans", input.stats.scans)}
        ${row("Page views", input.stats.views)}
        ${row("Call taps", input.stats.calls)}
        ${row("Website taps", input.stats.websiteClicks)}
        ${row("Direction taps", input.stats.directionClicks)}
      </table>
      <p style="margin:16px 0 0"><strong>Busiest days:</strong> ${escapeHtml(top)}</p>
      <p style="margin:16px 0 0"><a href="${escapeHtml(input.portalUrl)}">Open your advertiser portal</a></p>
      ${contactLine(input.contactPhone, input.contactEmail)}
      <p style="color:#5c6b7a;font-size:12px;margin-top:24px">Call taps and website taps are people using the phone and offer links on the digital postcard. Counts are first-party. ${input.kind === "monthly" ? "This note is the end-of-month recap for your account." : "This note is about your account."}</p>
    </td></tr>
  </table></body></html>`;
  return { subject, html, text };
}

function contactLine(phone?: string, email?: string) {
  if (!phone && !email) return "";
  const phoneHtml = phone ? `<a href="${telHref(phone)}">${escapeHtml(phone)}</a>` : "";
  const emailHtml = email ? `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>` : "";
  return `<p style="margin:16px 0 0">Questions: ${[phoneHtml, emailHtml].filter(Boolean).join(" · ")}</p>`;
}

function row(label: string, value: number) {
  return `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${label}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;font-variant-numeric:tabular-nums">${value}</td></tr>`;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
