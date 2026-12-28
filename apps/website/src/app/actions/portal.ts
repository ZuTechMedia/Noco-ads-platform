"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { issueMagicLink, magicLinkResponse } from "@/lib/auth/magic";
import { canPortal, currentSession } from "@/lib/auth/guards";
import { loadAdvertiserPlacements } from "@/lib/booking/service";
import { effectiveIssueStatus } from "@/lib/catalog";
import { renderAdPng } from "@/lib/creative/render";
import { withTenant } from "@/lib/db";
import { notifyOwner, tenantReplyTo } from "@/lib/email/notify";
import { sendEmail } from "@/lib/email/send";
import { buildReportEmail } from "@/lib/email/report-copy";
import { saveBuffer } from "@/lib/storage";
import { aggregateEvents, recentDayKeys } from "@/lib/tracking/stats";
import { getSite, requestOrigin } from "@/lib/tenancy/get-site";
import type { FormState } from "@/components/forms";

export async function declineRenewalAction(formData: FormData) {
  const site = await getSite();
  const session = await currentSession();
  if (site.type === "unknown" || !session) redirect("/portal/login");
  const { declineRenewal } = await import("@/lib/issues/cycle");
  await declineRenewal(site.tenant.id, String(formData.get("id") || ""));
  redirect("/portal");
}

export async function loginAction(
  _state: FormState & { devLink?: string; noAccount?: boolean; retryAfter?: number },
  formData: FormData,
): Promise<FormState & { devLink?: string; noAccount?: boolean; retryAfter?: number }> {
  const site = await getSite();
  if (site.type === "unknown") return { error: "This domain is not configured." };
  const email = z.string().trim().email().safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter the email on the account." };
  const next = String(formData.get("next") || "");
  const issued = await issueMagicLink(site.tenant.id, email.data, await requestOrigin(), next);
  if (!issued) return { error: "No account on this site uses that email.", noAccount: true };
  return magicLinkResponse(issued, site.tenant);
}

async function ownedPlacement(placementId: string) {
  const site = await getSite();
  const session = await currentSession();
  if (site.type === "unknown" || !session || !canPortal(session, site.tenant.id)) return null;
  const placement = await withTenant(site.tenant.id, (tx) =>
    tx.placement.findFirst({
      where: { id: placementId, tenantId: site.tenant.id },
      include: {
        advertiser: true,
        product: true,
        issue: { include: { market: true } },
        trackingLink: true,
        creative: true,
        categories: { include: { category: true } },
      },
    }),
  );
  if (!placement) return null;
  if (session.role === "ADVERTISER" && placement.advertiser.userId !== session.sub) return null;
  return { site, session, placement };
}

export async function saveCreative(_state: FormState, formData: FormData): Promise<FormState> {
  const owned = await ownedPlacement(String(formData.get("placementId") || ""));
  if (!owned) return { error: "That ad is not on your account." };
  if (effectiveIssueStatus(owned.placement.issue) !== "OPEN" && owned.session.role === "ADVERTISER") {
    return { error: "Files are locked for this issue." };
  }
  const parsed = z.object({
    headline: z.string().trim().min(2).max(80),
    body: z.string().trim().max(180).optional(),
    offer: z.string().trim().max(80).optional(),
    phone: z.string().trim().min(7),
    website: z.string().trim().optional(),
  }).safeParse({
    headline: formData.get("headline"),
    body: formData.get("body"),
    offer: formData.get("offer"),
    phone: formData.get("phone"),
    website: formData.get("website"),
  });
  if (!parsed.success) return { error: "Add a headline and the phone that should print." };

  let logo: Awaited<ReturnType<typeof fileData>> = null;
  let photo: Awaited<ReturnType<typeof fileData>> = null;
  try {
    logo = await fileData(formData.get("logo"));
    photo = await fileData(formData.get("photo"));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not read that image." };
  }
  if (logo) await saveBuffer(logo.keyPath(owned.placement.id, "logo"), logo.bytes);
  if (photo) await saveBuffer(photo.keyPath(owned.placement.id, "photo"), photo.bytes);
  const market = owned.placement.issue.market;
  const code = owned.placement.trackingLink?.code;
  const domain = market.domain || owned.site.tenant.hubDomain;
  const qrUrl = code ? `https://${domain}/r/${code}` : undefined;
  for (const variant of [0, 1, 2]) {
    const rendered = await renderAdPng({
      variant,
      widthIn: owned.placement.product.widthIn,
      heightIn: owned.placement.product.heightIn,
      bleedIn: 0.125,
      business: owned.placement.advertiser.businessName,
      market: market.name,
      headline: parsed.data.headline,
      body: parsed.data.body || "",
      offer: parsed.data.offer || "",
      phone: parsed.data.phone,
      website: parsed.data.website || "",
      brand: market.primaryColor,
      accent: market.accentColor,
      ink: market.inkColor,
      paper: market.paperColor,
      logoHref: logo?.href,
      photoHref: photo?.href,
      qrUrl,
    });
    await saveBuffer(`placements/${owned.placement.id}/variant-${variant}.png`, rendered.png);
  }
  await withTenant(owned.site.tenant.id, (tx) =>
    tx.creative.upsert({
      where: { placementId: owned.placement.id },
      update: {
        headline: parsed.data.headline,
        body: parsed.data.body || "",
        offer: parsed.data.offer || "",
        phone: parsed.data.phone,
        website: parsed.data.website || "",
        logoKey: logo ? `placements/${owned.placement.id}/logo` : owned.placement.creative?.logoKey,
        photoKey: photo ? `placements/${owned.placement.id}/photo` : owned.placement.creative?.photoKey,
      },
      create: {
        tenantId: owned.site.tenant.id,
        placementId: owned.placement.id,
        advertiserId: owned.placement.advertiserId,
        headline: parsed.data.headline,
        body: parsed.data.body || "",
        offer: parsed.data.offer || "",
        phone: parsed.data.phone,
        website: parsed.data.website || "",
        logoKey: logo ? `placements/${owned.placement.id}/logo` : null,
        photoKey: photo ? `placements/${owned.placement.id}/photo` : null,
      },
    }),
  );
  redirect(`/portal/creative?placement=${owned.placement.id}`);
}

export async function approveCreative(formData: FormData) {
  const owned = await ownedPlacement(String(formData.get("placementId") || ""));
  if (!owned) redirect("/portal/login");
  const variant = Number(formData.get("variant"));
  if (![0, 1, 2].includes(variant)) redirect("/portal/creative");
  const locked = effectiveIssueStatus(owned.placement.issue) !== "OPEN";
  if (locked && owned.session.role === "ADVERTISER") redirect("/portal/creative?locked=1");
  const approvedBy = owned.session.role === "ADVERTISER" ? "ADVERTISER" : "ADMIN";
  await withTenant(owned.site.tenant.id, (tx) =>
    tx.creative.update({
      where: { placementId: owned.placement.id },
      data: {
        approvedVariant: variant,
        approvedBy,
        lockedAt: locked ? new Date() : null,
      },
    }),
  );
  await notifyOwner(
    owned.site.tenant.id,
    `Mockup approved · ${owned.placement.advertiser.businessName}`,
    `<p>${owned.placement.advertiser.businessName} approved version ${variant + 1} for ${owned.placement.issue.market.name}.</p><p>Approved by ${approvedBy}.</p>`,
  );
  redirect(`/portal/creative?placement=${owned.placement.id}&approved=1`);
}

export async function previewWeekly(formData: FormData) {
  const site = await getSite();
  const session = await currentSession();
  if (site.type === "unknown" || !session) redirect("/portal/login");
  const placements = await loadAdvertiserPlacements(site.tenant.id, session.sub);
  const placement = placements.find((item) => item.id === String(formData.get("placementId") || "")) ?? placements[0];
  if (!placement?.trackingLink) redirect("/portal");
  const days = recentDayKeys(7);
  const events = await withTenant(site.tenant.id, (tx) =>
    tx.trackingEvent.findMany({ where: { tenantId: site.tenant.id, trackingLinkId: placement.trackingLink?.id } }),
  );
  const stats = aggregateEvents(events.map((event) => ({ type: event.type, occurredAt: event.occurredAt })), days);
  const desk = await tenantReplyTo(site.tenant.id);
  const report = buildReportEmail({
    kind: "weekly",
    business: placement.advertiser.businessName,
    market: placement.issue.market.name,
    rangeLabel: `${days[0]} to ${days[days.length - 1]}`,
    stats,
    portalUrl: "/portal",
    contactPhone: desk.contactPhone,
    contactEmail: desk.contactEmail,
  });
  await sendEmail({
    tenantId: site.tenant.id,
    to: placement.advertiser.email,
    subject: report.subject,
    html: report.html,
    kind: "WEEKLY_REPORT",
    replyTo: desk.replyTo,
  });
  redirect("/portal?report=1");
}

async function fileData(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0) return null;
  if (value.size > 5_000_000) throw new Error("File is larger than 5 MB.");
  if (!["image/png", "image/jpeg", "image/webp"].includes(value.type)) throw new Error("Use a PNG, JPEG, or WebP image.");
  const bytes = Buffer.from(await value.arrayBuffer());
  return {
    bytes,
    href: `data:${value.type};base64,${bytes.toString("base64")}`,
    keyPath: (placementId: string, name: string) => `placements/${placementId}/${name}`,
  };
}
