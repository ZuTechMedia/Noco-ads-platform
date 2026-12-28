"use server";

import { redirect } from "next/navigation";
import { canAdmin, canPortal, currentSession } from "@/lib/auth/guards";
import { effectiveIssueStatus } from "@/lib/catalog";
import { withTenant } from "@/lib/db";
import { parseOnboarding } from "@/lib/pipeline/form";
import { emptyBrand, type BrandFields } from "@/lib/pipeline/brand";
import {
  approvePlacementAd,
  deliverSocialIfReady,
  loadPlacementBundle,
  requestPlacementRevision,
  saveBrandOverride,
  saveOnboarding,
  submitOwnAd,
} from "@/lib/pipeline/service";
import { getSite } from "@/lib/tenancy/get-site";
import { readBuffer } from "@/lib/storage";
import type { FormState } from "@/components/forms";

async function actor(placementId: string) {
  const [site, session] = await Promise.all([getSite(), currentSession()]);
  if (site.type === "unknown" || !session || !canPortal(session, site.tenant.id)) return null;
  const placement = await loadPlacementBundle(site.tenant.id, placementId);
  if (!placement) return null;
  if (session.role === "ADVERTISER" && placement.advertiser.userId !== session.sub) return null;
  return { site, session, placement };
}

async function readImage(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0) return null;
  if (value.size > 5_000_000) throw new Error("Each image has to be 5 MB or smaller.");
  if (!["image/png", "image/jpeg", "image/webp"].includes(value.type)) throw new Error("Use PNG, JPEG, or WebP images.");
  return { bytes: Buffer.from(await value.arrayBuffer()), type: value.type };
}

export async function saveOnboardingAction(_state: FormState, formData: FormData): Promise<FormState> {
  const owned = await actor(String(formData.get("placementId") || ""));
  if (!owned) return { error: "That reservation is not on this account." };
  const parsed = parseOnboarding(
    {
      intent: formData.get("intent") === "submit" ? "submit" : "draft",
      businessName: String(formData.get("businessName") || ""),
      legalName: String(formData.get("legalName") || ""),
      contactName: String(formData.get("contactName") || ""),
      email: String(formData.get("email") || ""),
      address: String(formData.get("address") || ""),
      phone: String(formData.get("phone") || ""),
      website: String(formData.get("website") || ""),
      facebookUrl: String(formData.get("facebookUrl") || ""),
      instagramUrl: String(formData.get("instagramUrl") || ""),
      tiktokUrl: String(formData.get("tiktokUrl") || ""),
      linkedinUrl: String(formData.get("linkedinUrl") || ""),
      categoryIds: formData.getAll("categoryId").map(String).filter(Boolean),
      slotKey: String(formData.get("slotKey") || ""),
      offer: String(formData.get("offer") || ""),
      includeQr: formData.get("includeQr") === "on",
    },
    owned.placement.product.categoryCount,
  );
  if (!parsed.ok) return { error: parsed.error };
  let logo: Awaited<ReturnType<typeof readImage>> = null;
  const photos: { bytes: Buffer; type: string }[] = [];
  try {
    logo = await readImage(formData.get("logo"));
    const incoming = formData.getAll("photos");
    for (const file of incoming.slice(0, 6)) {
      const image = await readImage(file);
      if (image) photos.push(image);
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not read that image." };
  }
  let saved: Awaited<ReturnType<typeof saveOnboarding>>;
  try {
    saved = await saveOnboarding(owned.site.tenant.id, owned.placement.id, { intent: parsed.intent, ...parsed.fields }, { logo, photos });
  } catch {
    return { error: "That email is already used on this company, or the slot changed. Check both and save again." };
  }
  if (!saved.ok) return { error: saved.error };
  if (saved.submitted) redirect(`/portal/creative?placement=${owned.placement.id}`);
  return { ok: true };
}

export async function approveAdAction(formData: FormData) {
  const owned = await actor(String(formData.get("placementId") || ""));
  if (!owned) redirect("/portal/login");
  if (effectiveIssueStatus(owned.placement.issue) !== "OPEN" && owned.session.role === "ADVERTISER") {
    redirect(`/portal/creative?placement=${owned.placement.id}&locked=1`);
  }
  const author = owned.session.role === "ADVERTISER" ? "ADVERTISER" : "ADMIN";
  await approvePlacementAd(owned.site.tenant.id, owned.placement.id, Number(formData.get("variant")), author);
  redirect(author === "ADVERTISER" ? `/portal/creative?placement=${owned.placement.id}&approved=1` : `/admin/pipeline/${owned.placement.id}`);
}

export async function reviseAdAction(_state: FormState, formData: FormData): Promise<FormState> {
  const owned = await actor(String(formData.get("placementId") || ""));
  if (!owned) return { error: "That ad is not on this account." };
  if (effectiveIssueStatus(owned.placement.issue) !== "OPEN" && owned.session.role === "ADVERTISER") {
    return { error: "This issue is locked for print." };
  }
  const author = owned.session.role === "ADVERTISER" ? "ADVERTISER" : "ADMIN";
  const result = await requestPlacementRevision(owned.site.tenant.id, owned.placement.id, String(formData.get("note") || ""), author);
  if (!result.ok) return { error: result.error };
  redirect(author === "ADVERTISER" ? `/portal/creative?placement=${owned.placement.id}&revised=1` : `/admin/pipeline/${owned.placement.id}`);
}

export async function uploadOwnAdAction(_state: FormState, formData: FormData): Promise<FormState> {
  const owned = await actor(String(formData.get("placementId") || ""));
  if (!owned) return { error: "That ad is not on this account." };
  if (effectiveIssueStatus(owned.placement.issue) !== "OPEN" && owned.session.role === "ADVERTISER") {
    return { error: "This issue is locked for print." };
  }
  try {
    const image = await readImage(formData.get("ownAd"));
    if (!image) return { error: "Choose a PNG, JPEG, or WebP of the ad." };
    const author = owned.session.role === "ADVERTISER" ? "ADVERTISER" : "ADMIN";
    const result = await submitOwnAd(owned.site.tenant.id, owned.placement.id, image.bytes, author);
    if (!result.ok) return { error: result.error };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "That file could not be read." };
  }
  redirect(`/portal/creative?placement=${owned.placement.id}&uploaded=1`);
}

/** Run one of this business's earlier approved ads again, fitted to the new slot. */
export async function reuseAdAction(formData: FormData) {
  const owned = await actor(String(formData.get("placementId") || ""));
  if (!owned) redirect("/portal");
  const back = `/portal/creative?placement=${owned.placement.id}`;
  if (effectiveIssueStatus(owned.placement.issue) !== "OPEN" && owned.session.role === "ADVERTISER") redirect(`${back}&locked=1`);
  const source = await actor(String(formData.get("fromPlacementId") || ""));
  const variant = source?.placement.creative?.approvedVariant;
  if (!source || variant == null || source.placement.advertiser.userId !== owned.placement.advertiser.userId) redirect(back);
  let failed = false;
  try {
    const bytes = await readBuffer(`placements/${source.placement.id}/variant-${variant}.png`);
    const author = owned.session.role === "ADVERTISER" ? "ADVERTISER" : "ADMIN";
    const result = await submitOwnAd(owned.site.tenant.id, owned.placement.id, bytes, author);
    failed = !result.ok;
  } catch {
    failed = true;
  }
  redirect(failed ? `${back}&reuse=failed` : `${back}&uploaded=1`);
}

export async function saveBrandAction(formData: FormData) {
  const [site, session] = await Promise.all([getSite(), currentSession()]);
  if (site.type === "unknown" || !session || !canAdmin(session, site.tenant.id)) redirect("/admin/login");
  const advertiserId = String(formData.get("advertiserId") || "");
  const placementId = String(formData.get("placementId") || "");
  const advertiser = await withTenant(site.tenant.id, (tx) => tx.advertiser.findFirst({ where: { id: advertiserId, tenantId: site.tenant.id } }));
  if (!advertiser) redirect("/admin/pipeline");
  const colors = String(formData.get("colors") || "").split(",").map((item) => item.trim()).filter(Boolean);
  const fields: BrandFields = {
    ...emptyBrand(),
    colors,
    tone: String(formData.get("tone") || ""),
    layout: String(formData.get("layout") || ""),
    imagery: String(formData.get("imagery") || ""),
    offerStyle: String(formData.get("offerStyle") || ""),
    notes: String(formData.get("notes") || ""),
    adminOverride: true,
  };
  await saveBrandOverride(site.tenant.id, advertiser.id, fields);
  redirect(`/admin/pipeline/${placementId}`);
}

export async function retrySocialAction(formData: FormData) {
  const [site, session] = await Promise.all([getSite(), currentSession()]);
  if (site.type === "unknown" || !session || !canAdmin(session, site.tenant.id)) redirect("/admin/login");
  const placementId = String(formData.get("placementId") || "");
  await withTenant(site.tenant.id, (tx) => tx.socialPackage.updateMany({ where: { placementId, tenantId: site.tenant.id }, data: { emailedAt: null, status: "WAITING" } }));
  await deliverSocialIfReady(site.tenant.id, placementId);
  redirect(`/admin/pipeline/${placementId}`);
}
