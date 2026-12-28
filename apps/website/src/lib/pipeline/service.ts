import type { Prisma } from "@prisma/client";
import { draftAdCopy, scrapeWebsite, type BrandHints } from "@/lib/creative/agent";
import { colorsFromImage, mergeBrandColors } from "@/lib/creative/brand-research";
import { fitOwnAd, reviewOwnAd, socialFromOwnAd } from "@/lib/creative/own-ad";
import { renderAdPng, renderSocialPng, suggestedCaptions } from "@/lib/creative/render";
import { platformLabel, platformsFromUrls, postingSchedule, sizesForPlatforms } from "@/lib/creative/social-pack";
import { buildZip } from "@/lib/creative/zip";
import { withTenant } from "@/lib/db";
import { defaultReplyTo, sendEmail } from "@/lib/email/send";
import { notifyOwner, tenantReplyTo } from "@/lib/email/notify";
import { monthName } from "@/lib/format";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { placementSpotLabel } from "@/lib/layout/spots";
import { applyBrandSignal, asBrand, emptyBrand, type BrandFields } from "@/lib/pipeline/brand";
import { creativesReady, onboardingInvite, onboardingReceived, placementApproved, revisionReceived, socialPackageEmail } from "@/lib/pipeline/messages";
import { paidInFull } from "@/lib/pipeline/stages";
import { blockedCategoryIds } from "@/lib/categories/availability";
import { cellsForChoice, openSlotChoices, placementSlotKey } from "@/lib/pipeline/slots";
import { readBuffer, saveBuffer } from "@/lib/storage";

const LAYOUTS = ["offer-bar", "split-panel", "brand-band"];

export function portalUrl(path: string) {
  const origin = (process.env.APP_ORIGIN || "https://nocoadsco.com").replace(/\/$/, "");
  return `${origin}${path}`;
}

const bundle = {
  advertiser: { include: { brandProfile: true } },
  product: true,
  issue: { include: { market: true } },
  occupancies: true,
  categories: { include: { category: true } },
  onboarding: true,
  creative: { include: { revisions: { orderBy: { createdAt: "desc" as const } } } },
  socialPackage: true,
} satisfies Prisma.PlacementInclude;

export async function loadPipeline(tenantId: string) {
  return withTenant(tenantId, (tx) =>
    tx.placement.findMany({
      where: { tenantId, status: { in: ["HELD", "PAID"] } },
      include: bundle,
      orderBy: { updatedAt: "desc" },
    }),
  );
}

export async function loadPlacementBundle(tenantId: string, placementId: string) {
  return withTenant(tenantId, (tx) =>
    tx.placement.findFirst({ where: { id: placementId, tenantId }, include: bundle }),
  );
}

function spotLabel(placement: {
  side: "FRONT" | "BACK";
  anchorCol: number;
  anchorRow: number;
  product: { cellSpan: number };
  occupancies: { part: "FULL" | "TOP" | "BOTTOM" }[];
  issue: { market: { slotConfig: Prisma.JsonValue } };
}) {
  const config = parseSlotConfig(placement.issue.market.slotConfig);
  const part = placement.occupancies[0]?.part;
  return placementSpotLabel({
    cols: config.cols,
    rows: config.rows,
    side: placement.side,
    anchorCol: placement.anchorCol,
    anchorRow: placement.anchorRow,
    cellSpan: placement.product.cellSpan,
    part: part === "TOP" || part === "BOTTOM" ? part : "FULL",
  });
}

export async function beginOnboarding(tenantId: string, placementId: string) {
  const placement = await loadPlacementBundle(tenantId, placementId);
  if (!placement?.depositPaid) return;
  const slotKey = placementSlotKey({
    side: placement.side,
    anchorCol: placement.anchorCol,
    anchorRow: placement.anchorRow,
    cellSpan: placement.product.cellSpan,
    part: placement.occupancies[0]?.part,
  });
  let onboarding = placement.onboarding;
  if (!onboarding) {
    // A returning business starts from what it submitted last time.
    const previous = await withTenant(tenantId, (tx) =>
      tx.onboarding.findFirst({
        where: { tenantId, status: "SUBMITTED", placementId: { not: placementId }, placement: { advertiser: { userId: placement.advertiser.userId } } },
        orderBy: { submittedAt: "desc" },
      }),
    );
    onboarding = await withTenant(tenantId, (tx) =>
      tx.onboarding.create({
        data: {
          tenantId,
          placementId,
          advertiserId: placement.advertiserId,
          businessName: placement.advertiser.businessName,
          legalName: previous?.legalName ?? "",
          contactName: placement.advertiser.contactName,
          email: placement.advertiser.email,
          phone: placement.advertiser.phone,
          website: placement.advertiser.website || previous?.website || "",
          address: placement.advertiser.address || previous?.address || "",
          facebookUrl: previous?.facebookUrl ?? "",
          instagramUrl: previous?.instagramUrl ?? "",
          tiktokUrl: previous?.tiktokUrl ?? "",
          linkedinUrl: previous?.linkedinUrl ?? "",
          includeQr: previous?.includeQr ?? false,
          logoKey: previous?.logoKey ?? null,
          photoKeys: previous?.photoKeys ?? [],
          offer: placement.advertiser.offer,
          slotKey,
          categoryIds: placement.categories.map((item) => item.categoryId),
        },
      }),
    );
  }
  if (onboarding.invitedAt) return;
  const desk = await tenantReplyTo(tenantId);
  const message = onboardingInvite({
    business: placement.advertiser.businessName,
    market: placement.issue.market.name,
    month: monthName(placement.issue.year, placement.issue.month),
    spot: spotLabel(placement),
    url: portalUrl(`/portal/onboarding?placement=${placement.id}`),
  });
  await sendEmail({
    tenantId,
    to: onboarding.email || placement.advertiser.email,
    subject: message.subject,
    html: message.html,
    kind: "ONBOARDING",
    replyTo: desk.replyTo || defaultReplyTo(),
  });
  await withTenant(tenantId, (tx) => tx.onboarding.update({ where: { id: onboarding.id }, data: { invitedAt: new Date() } }));
}

export async function saveOnboarding(
  tenantId: string,
  placementId: string,
  input: {
    intent: "draft" | "submit";
    businessName: string;
    legalName: string;
    contactName: string;
    email: string;
    address: string;
    phone: string;
    website: string;
    facebookUrl: string;
    instagramUrl: string;
    tiktokUrl: string;
    linkedinUrl: string;
    categoryIds: string[];
    slotKey: string;
    offer: string;
    includeQr?: boolean;
  },
  files: { logo?: { bytes: Buffer; type: string } | null; photos?: { bytes: Buffer; type: string }[] },
) {
  const placement = await loadPlacementBundle(tenantId, placementId);
  if (!placement?.depositPaid || placement.status === "RELEASED") return { ok: false as const, error: "The deposit has to clear before onboarding." };
  if (placement.onboarding?.status === "SUBMITTED" && input.intent === "submit") {
    return { ok: false as const, error: "Onboarding is already submitted. Ask for an edit on the ad if something should change." };
  }

  const moved = await withTenant(tenantId, async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Issue" WHERE id = ${placement.issueId} AND "tenantId" = ${tenantId} FOR UPDATE`;
    const complete = input.slotKey && input.categoryIds.length === placement.product.categoryCount;
    if (complete) {
      const others = await tx.occupancy.findMany({ where: { issueId: placement.issueId, tenantId, placementId: { not: placement.id } } });
      const config = parseSlotConfig(placement.issue.market.slotConfig);
      const choices = openSlotChoices({
        cols: config.cols,
        rows: config.rows,
        product: { cellSpan: placement.product.cellSpan, part: placement.product.split },
        occupancies: others,
      });
      const choice = choices.find((item) => item.key === input.slotKey);
      if (!choice) return { ok: false as const, error: "That slot is not open for this size." };
      const taken = await tx.placementCategory.findMany({
        where: { issueId: placement.issueId, tenantId, placementId: { not: placement.id } },
        select: { categoryId: true },
      });
      const conflicts = await tx.categoryConflict.findMany({ where: { tenantId } });
      const held = blockedCategoryIds(taken.map((item) => item.categoryId), conflicts);
      if (input.categoryIds.some((id) => held.has(id))) return { ok: false as const, error: "That category, or one marked as a conflict, is already held." };
      const enabled = await tx.marketCategory.findMany({
        where: { marketId: placement.marketId, tenantId, enabled: true, categoryId: { in: input.categoryIds } },
      });
      if (enabled.length !== new Set(input.categoryIds).size) return { ok: false as const, error: "Choose a category this market is selling." };
      await tx.occupancy.deleteMany({ where: { placementId: placement.id } });
      await tx.occupancy.createMany({
        data: cellsForChoice(choice).map((cell) => ({ tenantId, issueId: placement.issueId, placementId: placement.id, ...cell })),
      });
      await tx.placementCategory.deleteMany({ where: { placementId: placement.id } });
      await tx.placementCategory.createMany({
        data: input.categoryIds.map((categoryId) => ({ placementId: placement.id, categoryId, tenantId, issueId: placement.issueId })),
      });
      await tx.placement.update({
        where: { id: placement.id },
        data: { side: choice.side, anchorCol: choice.col, anchorRow: choice.row },
      });
    } else if (input.intent === "submit") {
      return { ok: false as const, error: "Choose an open slot and category." };
    }

    const current = placement.onboarding;
    const logoKey = files.logo ? `placements/${placement.id}/logo.${extension(files.logo.type)}` : current?.logoKey ?? null;
    const photoKeys = files.photos?.length
      ? files.photos.map((photo, index) => `placements/${placement.id}/photo-${index}.${extension(photo.type)}`)
      : current?.photoKeys ?? [];
    const data = {
      businessName: input.businessName,
      legalName: input.legalName,
      contactName: input.contactName,
      email: input.email,
      address: input.address,
      phone: input.phone,
      website: input.website,
      facebookUrl: input.facebookUrl,
      instagramUrl: input.instagramUrl,
      tiktokUrl: input.tiktokUrl,
      linkedinUrl: input.linkedinUrl,
      categoryIds: input.categoryIds,
      slotKey: input.slotKey || current?.slotKey || "",
      offer: input.offer,
      includeQr: Boolean(input.includeQr),
      logoKey,
      photoKeys,
      status: input.intent === "submit" ? "SUBMITTED" as const : "DRAFT" as const,
      submittedAt: input.intent === "submit" ? new Date() : current?.submittedAt ?? null,
    };
    if (current) await tx.onboarding.update({ where: { id: current.id }, data });
    else {
      await tx.onboarding.create({
        data: { tenantId, placementId: placement.id, advertiserId: placement.advertiserId, ...data },
      });
    }
    if (input.intent === "submit") {
      await tx.advertiser.update({
        where: { id: placement.advertiserId },
        data: {
          businessName: input.businessName,
          contactName: input.contactName,
          email: input.email,
          phone: input.phone,
          website: input.website,
          address: input.address,
          offer: input.offer,
        },
      });
      await tx.user.update({ where: { id: placement.advertiser.userId }, data: { email: input.email, name: input.contactName } });
    }
    return { ok: true as const, logoKey, photoKeys };
  });

  if (!moved.ok) return moved;
  if (files.logo && moved.logoKey) await saveBuffer(moved.logoKey, files.logo.bytes);
  if (files.photos?.length) {
    await Promise.all(files.photos.map((photo, index) => saveBuffer(moved.photoKeys[index], photo.bytes)));
  }

  if (input.intent === "submit") {
    const desk = await tenantReplyTo(tenantId);
    const received = onboardingReceived({
      business: input.businessName,
      market: placement.issue.market.name,
      url: portalUrl(`/portal/onboarding?placement=${placement.id}`),
    });
    await sendEmail({
      tenantId,
      to: input.email,
      subject: received.subject,
      html: received.html,
      kind: "ONBOARDING",
      replyTo: desk.replyTo || defaultReplyTo(),
    });
    await notifyOwner(tenantId, received.subject, received.html);
    await generatePlacementAds(tenantId, placement.id);
  }
  return { ok: true as const, submitted: input.intent === "submit" };
}

export async function generatePlacementAds(tenantId: string, placementId: string, revisionNote = "") {
  const placement = await loadPlacementBundle(tenantId, placementId);
  const form = placement?.onboarding;
  if (!placement || !form || form.status !== "SUBMITTED") return { ok: false as const, error: "Submit onboarding before generating ads." };
  const stored = form.scraped as BrandHints | null;
  const scraped = stored?.colors?.length ? stored : (await scrapeWebsite(form.website)) || stored;
  if (scraped && scraped !== stored) {
    await withTenant(tenantId, (tx) => tx.onboarding.update({ where: { id: form.id }, data: { scraped: scraped as Prisma.InputJsonValue } }));
  }
  const profile = placement.advertiser.brandProfile ? asBrand(placement.advertiser.brandProfile) : emptyBrand();
  const market = placement.issue.market;
  const logoColors = form.logoKey ? await colorsFromImage(await readBuffer(form.logoKey)).catch(() => []) : [];
  const researched = mergeBrandColors(profile.colors, logoColors, scraped?.colors ?? [], scraped?.color ? [scraped.color] : []);
  const brand = researched[0] || market.primaryColor;
  const accent = researched[1] || market.accentColor;
  const previous = placement.creative?.palette && typeof placement.creative.palette === "object" && !Array.isArray(placement.creative.palette)
    ? placement.creative.palette as Record<string, unknown>
    : {};
  const palette = { brand, accent, ink: market.inkColor, paper: market.paperColor, researched, ...(previous.ownAd ? { ownAd: previous.ownAd } : {}) };
  const copy = await draftAdCopy({
    business: form.businessName || placement.advertiser.businessName,
    offer: form.offer,
    scrapedDescription: [scraped?.title, scraped?.description].filter(Boolean).join(". "),
    revisionNote: [revisionNote, profile.adminOverride ? profile.notes : ""].filter(Boolean).join("\n"),
    tone: profile.tone,
    size: `${placement.product.widthIn} by ${placement.product.heightIn} inches`,
  });
  const logoHref = await dataHref(form.logoKey);
  const photoHref = await dataHref(form.photoKeys[0]);
  const domain = market.domain || "nocoadsco.com";
  const link = await withTenant(tenantId, (tx) => tx.trackingLink.findUnique({ where: { placementId: placement.id } }));
  // QR codes are optional: only print one when the advertiser asked for it.
  const qrUrl = link && form.includeQr ? `https://${domain}/r/${link.code}` : undefined;
  for (const [variant, draft] of copy.drafts.entries()) {
    const rendered = await renderAdPng({
      variant,
      widthIn: placement.product.widthIn,
      heightIn: placement.product.heightIn,
      bleedIn: 0.125,
      business: form.businessName,
      market: market.name,
      headline: draft.headline,
      body: draft.body,
      offer: draft.offer,
      phone: form.phone,
      website: form.website,
      brand: palette.brand,
      accent: palette.accent,
      ink: palette.ink,
      paper: palette.paper,
      logoHref,
      photoHref,
      qrUrl,
    });
    await saveBuffer(`placements/${placement.id}/variant-${variant}.png`, rendered.png);
  }
  const first = copy.drafts[0];
  await withTenant(tenantId, (tx) =>
    tx.creative.upsert({
      where: { placementId: placement.id },
      update: {
        headline: first.headline,
        body: first.body,
        offer: first.offer,
        phone: form.phone,
        website: form.website,
        logoKey: form.logoKey,
        photoKey: form.photoKeys[0] ?? null,
        palette,
        approvedVariant: revisionNote ? null : undefined,
      },
      create: {
        tenantId,
        placementId: placement.id,
        advertiserId: placement.advertiserId,
        headline: first.headline,
        body: first.body,
        offer: first.offer,
        phone: form.phone,
        website: form.website,
        logoKey: form.logoKey,
        photoKey: form.photoKeys[0] ?? null,
        palette,
      },
    }),
  );
  const desk = await tenantReplyTo(tenantId);
  const message = revisionNote
    ? revisionReceived({ business: form.businessName, note: revisionNote, url: portalUrl(`/portal/creative?placement=${placement.id}`) })
    : creativesReady({ business: form.businessName, url: portalUrl(`/portal/creative?placement=${placement.id}`) });
  await sendEmail({
    tenantId,
    to: form.email || placement.advertiser.email,
    subject: message.subject,
    html: message.html,
    kind: "CREATIVE",
    replyTo: desk.replyTo || defaultReplyTo(),
  });
  return { ok: true as const, source: copy.source };
}

export async function approvePlacementAd(tenantId: string, placementId: string, variant: number, author: "ADVERTISER" | "ADMIN") {
  if (![0, 1, 2, 3].includes(variant)) return { ok: false as const, error: "Choose one of the versions." };
  const placement = await loadPlacementBundle(tenantId, placementId);
  if (!placement?.creative) return { ok: false as const, error: "The three ads are not ready yet." };
  if (variant === 3) {
    try {
      await readBuffer(`placements/${placement.id}/variant-3.png`);
    } catch {
      return { ok: false as const, error: "Upload your own ad before placing it." };
    }
  }
  const profile = placement.advertiser.brandProfile ? asBrand(placement.advertiser.brandProfile) : emptyBrand();
  const palette = paletteOf(placement.creative.palette);
  const next = applyBrandSignal(profile, {
    at: new Date().toISOString(),
    action: "approve",
    variant,
    colors: [palette.brand, palette.accent].filter(Boolean),
    layout: LAYOUTS[variant] || "offer-bar",
    offerStyle: placement.onboarding?.offer || placement.creative.offer,
    imagery: placement.onboarding?.photoKeys.length ? `${placement.onboarding.photoKeys.length} uploaded photos` : "no uploaded photo",
    tone: profile.tone,
  });
  await withTenant(tenantId, async (tx) => {
    await tx.creative.update({
      where: { id: placement.creative?.id },
      data: { approvedVariant: variant, approvedBy: author, lockedAt: placement.issue.status === "LOCKED" ? new Date() : null },
    });
    await tx.creativeRevision.create({
      data: { tenantId, creativeId: placement.creative!.id, author, note: `Approved version ${variant + 1}.`, variant },
    });
    await tx.brandProfile.upsert({
      where: { advertiserId: placement.advertiserId },
      update: brandData(next),
      create: { tenantId, advertiserId: placement.advertiserId, ...brandData(next) },
    });
  });
  const desk = await tenantReplyTo(tenantId);
  const message = placementApproved({
    business: placement.advertiser.businessName,
    market: placement.issue.market.name,
    month: monthName(placement.issue.year, placement.issue.month),
    spot: spotLabel(placement),
    version: variant + 1,
  });
  await sendEmail({
    tenantId,
    to: placement.advertiser.email,
    subject: message.subject,
    html: message.html,
    kind: "APPROVAL",
    replyTo: desk.replyTo || defaultReplyTo(),
  });
  await notifyOwner(tenantId, message.subject, message.html);
  await deliverSocialIfReady(tenantId, placement.id);
  return { ok: true as const };
}

export async function requestPlacementRevision(tenantId: string, placementId: string, note: string, author: "ADVERTISER" | "ADMIN") {
  const trimmed = note.trim();
  if (trimmed.length < 2) return { ok: false as const, error: "Write what should change." };
  const placement = await loadPlacementBundle(tenantId, placementId);
  if (!placement?.creative) return { ok: false as const, error: "Generate the ads before requesting an edit." };
  const cycles = placement.creative.revisions.filter((revision) => revision.variant == null && revision.author === "ADVERTISER").length;
  if (author === "ADVERTISER" && cycles >= 3) return { ok: false as const, error: "Three online revision rounds are already used. Chuck can still make a change from the pipeline." };
  const profile = placement.advertiser.brandProfile ? asBrand(placement.advertiser.brandProfile) : emptyBrand();
  const next = applyBrandSignal(profile, { at: new Date().toISOString(), action: "revise", note: trimmed });
  await withTenant(tenantId, async (tx) => {
    await tx.creativeRevision.create({
      data: { tenantId, creativeId: placement.creative!.id, author, note: trimmed },
    });
    await tx.creative.update({ where: { id: placement.creative!.id }, data: { approvedVariant: null, approvedBy: null } });
    await tx.brandProfile.upsert({
      where: { advertiserId: placement.advertiserId },
      update: brandData(next),
      create: { tenantId, advertiserId: placement.advertiserId, ...brandData(next) },
    });
  });
  await notifyOwner(tenantId, `Revision requested · ${placement.advertiser.businessName}`, `<p>${trimmed}</p>`);
  await generatePlacementAds(tenantId, placement.id, trimmed);
  return { ok: true as const };
}

export async function submitOwnAd(tenantId: string, placementId: string, bytes: Buffer, author: "ADVERTISER" | "ADMIN") {
  const placement = await loadPlacementBundle(tenantId, placementId);
  const form = placement?.onboarding;
  if (!placement || !form || form.status !== "SUBMITTED") return { ok: false as const, error: "Submit onboarding before uploading an ad." };
  const market = placement.issue.market;
  const paper = market.paperColor;
  const review = await reviewOwnAd(bytes, placement.product.widthIn, placement.product.heightIn);
  const fitted = await fitOwnAd(bytes, placement.product.widthIn, placement.product.heightIn, paper);
  await saveBuffer(`placements/${placement.id}/variant-3.png`, fitted.png);
  const palette = {
    ...paletteOf(placement.creative?.palette),
    brand: review.colors[0] || market.primaryColor,
    accent: review.colors[1] || market.accentColor,
    ink: market.inkColor,
    paper,
    ownAd: review,
  };
  await withTenant(tenantId, (tx) =>
    tx.creative.upsert({
      where: { placementId: placement.id },
      update: { palette, approvedVariant: null, approvedBy: null },
      create: {
        tenantId,
        placementId: placement.id,
        advertiserId: placement.advertiserId,
        headline: form.businessName || placement.advertiser.businessName,
        body: "",
        offer: form.offer,
        phone: form.phone,
        website: form.website,
        logoKey: form.logoKey,
        photoKey: form.photoKeys[0] ?? null,
        palette,
      },
    }),
  );
  const creative = await withTenant(tenantId, (tx) => tx.creative.findUnique({ where: { placementId: placement.id } }));
  if (creative) {
    await withTenant(tenantId, (tx) =>
      tx.creativeRevision.create({
        data: { tenantId, creativeId: creative.id, author, note: `Uploaded their own ad. ${review.suggestions.join(" ")}`, variant: 3 },
      }),
    );
  }
  return { ok: true as const, review };
}

export async function ownAdSocialPng(placementId: string, width: number, height: number, paper: string) {
  const bytes = await readBuffer(`placements/${placementId}/variant-3.png`);
  return socialFromOwnAd(bytes, width, height, paper);
}

export async function saveBrandOverride(tenantId: string, advertiserId: string, fields: BrandFields) {
  const current = await withTenant(tenantId, (tx) => tx.brandProfile.findUnique({ where: { advertiserId } }));
  const next: BrandFields = { ...fields, adminOverride: true, learned: current ? asBrand(current).learned : [] };
  await withTenant(tenantId, (tx) =>
    tx.brandProfile.upsert({
      where: { advertiserId },
      update: brandData(next),
      create: { tenantId, advertiserId, ...brandData(next) },
    }),
  );
}

export async function deliverSocialIfReady(tenantId: string, placementId: string) {
  const placement = await loadPlacementBundle(tenantId, placementId);
  if (!placement) return;
  const approved = placement.creative?.approvedVariant != null;
  const paid = paidInFull(placement);
  const form = placement.onboarding;
  const platforms = form ? platformsFromUrls(form) : [];
  if (!approved || !paid) {
    await rememberSocial(tenantId, placement.id, {
      platforms: platforms.map(platformLabel),
      status: !approved ? "WAITING_APPROVAL" : "WAITING_PAYMENT",
      error: "",
    });
    return;
  }
  if (placement.socialPackage?.emailedAt) return;
  const desk = await tenantReplyTo(tenantId);
  const month = monthName(placement.issue.year, placement.issue.month);
  if (platforms.length === 0) {
    const html = `<p>The postcard ad is approved and paid, and no Facebook, Instagram, TikTok, or LinkedIn page was on the onboarding form, so no social package was made.</p>`;
    await sendEmail({
      tenantId,
      to: placement.advertiser.email,
      subject: `No social pages on file · ${placement.advertiser.businessName}`,
      html,
      kind: "SOCIAL",
      replyTo: desk.replyTo || defaultReplyTo(),
    });
    await rememberSocial(tenantId, placement.id, { platforms: [], status: "NO_PLATFORMS", error: "", emailedAt: new Date() });
    return;
  }
  try {
    const sizes = sizesForPlatforms(platforms);
    const domain = placement.issue.market.domain || "nocoadsco.com";
    const link = await withTenant(tenantId, (tx) => tx.trackingLink.findUnique({ where: { placementId } }));
    const url = link ? `https://${domain}/r/${link.code}` : `https://${domain}`;
    const captions = suggestedCaptions({
      business: placement.advertiser.businessName,
      offer: placement.creative?.offer || form?.offer || "",
      market: placement.issue.market.name,
      url,
    });
    const files: { name: string; data: Buffer | string }[] = [];
    for (const size of sizes) {
      const png = placement.creative?.approvedVariant === 3
        ? await ownAdSocialPng(placement.id, size.width, size.height, placement.issue.market.paperColor)
        : await renderSocialPng({
        width: size.width,
        height: size.height,
        variant: placement.creative?.approvedVariant ?? 0,
        business: placement.advertiser.businessName,
        market: placement.issue.market.name,
        headline: placement.creative?.headline || placement.advertiser.businessName,
        body: placement.creative?.body || "",
        offer: placement.creative?.offer || "",
        phone: placement.creative?.phone || placement.advertiser.phone,
        website: placement.creative?.website || placement.advertiser.website,
        brand: paletteOf(placement.creative?.palette).brand || placement.issue.market.primaryColor,
        accent: paletteOf(placement.creative?.palette).accent || placement.issue.market.accentColor,
        ink: placement.issue.market.inkColor,
        paper: placement.issue.market.paperColor,
      });
      files.push({ name: `${size.id}-${size.width}x${size.height}.png`, data: png });
    }
    const schedule = postingSchedule({ monthLabel: month, platforms });
    files.push({ name: "captions.txt", data: captions.join("\n\n") });
    files.push({ name: "schedule.txt", data: schedule });
    const zip = await buildZip(files);
    const zipKey = `placements/${placement.id}/social.zip`;
    await saveBuffer(zipKey, zip);
    const names = platforms.map(platformLabel).join(", ");
    const message = socialPackageEmail({
      business: placement.advertiser.businessName,
      month,
      platforms: names,
      schedule,
      downloadUrl: portalUrl(`/portal/social?placement=${placement.id}`),
    });
    await sendEmail({
      tenantId,
      to: placement.advertiser.email,
      subject: message.subject,
      html: message.html,
      kind: "SOCIAL",
      replyTo: desk.replyTo || defaultReplyTo(),
      attachments: [{ filename: `${placement.advertiser.businessName.replaceAll(" ", "-").toLowerCase()}-social.zip`, content: zip.toString("base64") }],
    });
    await rememberSocial(tenantId, placement.id, {
      platforms: platforms.map(platformLabel),
      status: "SENT",
      error: "",
      schedule,
      caption: captions[0] || "",
      zipKey,
      emailedAt: new Date(),
    });
  } catch (error) {
    await rememberSocial(tenantId, placement.id, {
      platforms: platforms.map(platformLabel),
      status: "FAILED",
      error: error instanceof Error ? error.message : "The social package could not be built.",
    });
  }
}

async function rememberSocial(
  tenantId: string,
  placementId: string,
  data: { platforms: string[]; status: string; error: string; schedule?: string; caption?: string; zipKey?: string; emailedAt?: Date },
) {
  await withTenant(tenantId, (tx) =>
    tx.socialPackage.upsert({
      where: { placementId },
      update: data,
      create: { tenantId, placementId, schedule: "", caption: "", ...data },
    }),
  );
}

function brandData(fields: BrandFields) {
  return {
    colors: fields.colors as Prisma.InputJsonValue,
    fonts: fields.fonts as Prisma.InputJsonValue,
    tone: fields.tone,
    layout: fields.layout,
    imagery: fields.imagery,
    offerStyle: fields.offerStyle,
    notes: fields.notes,
    adminOverride: fields.adminOverride,
    learned: fields.learned as Prisma.InputJsonValue,
  };
}

function paletteOf(value: Prisma.JsonValue | null | undefined) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { brand: "", accent: "", ink: "", paper: "" };
  const record = value as Record<string, unknown>;
  return {
    brand: typeof record.brand === "string" ? record.brand : "",
    accent: typeof record.accent === "string" ? record.accent : "",
    ink: typeof record.ink === "string" ? record.ink : "",
    paper: typeof record.paper === "string" ? record.paper : "",
  };
}

async function dataHref(key: string | null | undefined) {
  if (!key) return undefined;
  try {
    const bytes = await readBuffer(key);
    const type = key.endsWith(".png") ? "image/png" : key.endsWith(".webp") ? "image/webp" : "image/jpeg";
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return undefined;
  }
}

function extension(type: string) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}
