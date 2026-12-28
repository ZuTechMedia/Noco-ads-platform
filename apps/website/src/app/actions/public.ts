"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { currentSession } from "@/lib/auth/guards";
import { safeNext, tenantHosts } from "@/lib/auth/handoff";
import { issueMagicLink, magicLinkResponse } from "@/lib/auth/magic";
import { joinWaitlist, reserveCategory, completePayment, startFollowupPayment } from "@/lib/booking/service";
import { withTenant } from "@/lib/db";
import { notifyOwner } from "@/lib/email/notify";
import { sendEmail } from "@/lib/email/send";
import { paymentsMode, createCheckout, simulatedPaymentsAllowed, stripeClient } from "@/lib/payments/checkout";
import { assertHuman } from "@/lib/spam";
import { getSite, requestOrigin } from "@/lib/tenancy/get-site";
import type { FormState } from "@/components/forms";

const details = z.object({
  businessName: z.string().trim().min(2),
  contactName: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7),
  website: z.string().optional(),
  address: z.string().optional(),
  offer: z.string().optional(),
  issueId: z.string().min(1),
  productKey: z.string().min(1),
});

export async function startAccountAction(_state: FormState & { devLink?: string; retryAfter?: number }, formData: FormData): Promise<FormState & { devLink?: string; retryAfter?: number }> {
  const site = await getSite();
  if (site.type === "unknown") return { error: "This domain is not configured." };
  const email = z.string().trim().email().safeParse(formData.get("email"));
  const name = z.string().trim().min(2).safeParse(formData.get("name"));
  if (!email.success || !name.success) return { error: "Enter your name and email." };
  const normalized = email.data.toLowerCase();
  const existing = await withTenant(site.tenant.id, (tx) => tx.user.findFirst({ where: { tenantId: site.tenant.id, email: normalized } }));
  if (!existing) {
    await withTenant(site.tenant.id, (tx) =>
      tx.user.create({ data: { tenantId: site.tenant.id, email: normalized, name: name.data, role: "ADVERTISER" } }),
    );
  }
  // On a market site the origin is that market, so a relative next lands back on the market.
  const next = safeNext(String(formData.get("next") || ""), tenantHosts(site.tenant)) || "/availability";
  const issued = await issueMagicLink(site.tenant.id, normalized, await requestOrigin(), next);
  if (!issued) return { error: "The account was created, but the sign-in link could not be sent." };
  return magicLinkResponse(issued, site.tenant);
}

export async function reserveAction(_state: FormState, formData: FormData): Promise<FormState> {
  const human = assertHuman(formData);
  if (human) return { error: human };
  if (formData.get("agree") !== "on") return { error: "Agree to the terms to reserve a category." };
  const site = await getSite();
  if (site.type === "unknown") return { error: "This domain is not configured." };
  const parsed = details.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Check the business name, email, and phone." };
  const session = await currentSession();
  const email = parsed.data.email.trim().toLowerCase();
  const existing = await withTenant(site.tenant.id, (tx) => tx.user.findFirst({ where: { tenantId: site.tenant.id, email } }));
  if (existing && session?.email !== email) {
    return { error: "That email already has an account. Use Portal login, then reserve with the same email." };
  }
  if (session?.role === "ADVERTISER" && session.email !== email) {
    return { error: "Reserve with the email on the account you signed in with." };
  }
  const categoryIds = formData.getAll("categoryId").map(String).filter(Boolean);
  const requestedId = String(formData.get("marketId") || "");
  const market = site.type === "market"
    ? site.market
    : site.tenant.markets.find((item) => item.id === requestedId && item.status === "ACTIVE");
  if (!market || (site.type === "market" && requestedId && requestedId !== site.market.id)) {
    return { error: "Choose a market on the company site." };
  }
  const marketId = market.id;
  const marketSlug = market.slug;

  const recent = await withTenant(site.tenant.id, (tx) =>
    tx.lead.count({
      where: { tenantId: site.tenant.id, email: parsed.data.email.toLowerCase(), createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    }),
  );
  if (recent >= 6) return { error: "Too many submissions from this email. Try again later." };

  const result = await reserveCategory({
    tenantId: site.tenant.id,
    marketId,
    issueId: parsed.data.issueId,
    productKey: parsed.data.productKey,
    categoryIds,
    businessName: parsed.data.businessName,
    contactName: parsed.data.contactName,
    email: parsed.data.email,
    phone: parsed.data.phone,
    website: parsed.data.website,
    address: parsed.data.address,
    offer: parsed.data.offer,
  });
  if (!result.ok) {
    if (result.reason === "category_taken" || result.reason === "no_space") {
      await joinWaitlist({
        tenantId: site.tenant.id,
        marketId,
        categoryId: categoryIds[0],
        businessName: parsed.data.businessName,
        contactName: parsed.data.contactName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        sizeKey: parsed.data.productKey,
        note: result.error,
      });
      redirect(`/book/${marketSlug}?waitlist=1`);
    }
    return { error: result.error };
  }
  await issueMagicLink(site.tenant.id, result.email, await requestOrigin()).catch(() => null);
  const marketName = market.name;
  await notifyOwner(
    site.tenant.id,
    `New reservation · ${parsed.data.businessName}`,
    `<p>${parsed.data.businessName} reserved spot ${result.spot} (${parsed.data.productKey}) on ${marketName}.</p><p>The deposit, once paid, is not refundable and is credited toward the first month.</p><p>${parsed.data.contactName} · ${parsed.data.email} · ${parsed.data.phone}</p>`,
  );
  redirect(`/pay/${result.paymentId}`);
}

export async function requestCategoryAction(_state: FormState, formData: FormData): Promise<FormState> {
  const human = assertHuman(formData);
  if (human) return { error: human };
  const site = await getSite();
  if (site.type === "unknown") return { error: "This domain is not configured." };
  const parsed = z.object({
    businessName: z.string().trim().min(2),
    email: z.string().trim().email(),
    categoryName: z.string().trim().min(2).max(80),
    marketId: z.string().optional(),
  }).safeParse({
    businessName: formData.get("businessName"),
    email: formData.get("email"),
    categoryName: formData.get("categoryName"),
    marketId: formData.get("marketId"),
  });
  if (!parsed.success) return { error: "Add your business, email, and the category you want." };
  const marketId = site.tenant.markets.some((market) => market.id === parsed.data.marketId) ? parsed.data.marketId : null;
  await withTenant(site.tenant.id, (tx) =>
    tx.categoryRequest.create({
      data: {
        tenantId: site.tenant.id,
        marketId,
        businessName: parsed.data.businessName,
        email: parsed.data.email.toLowerCase(),
        categoryName: parsed.data.categoryName,
        status: "PENDING",
      },
    }),
  );
  await notifyOwner(site.tenant.id, `Category request · ${parsed.data.categoryName}`, `<p>${parsed.data.businessName} asked for “${parsed.data.categoryName}”.</p><p>${parsed.data.email}</p>`);
  return { ok: true };
}

export async function contactAction(_state: FormState, formData: FormData): Promise<FormState> {
  const human = assertHuman(formData);
  if (human) return { error: human };
  const site = await getSite();
  if (site.type === "unknown") return { error: "This domain is not configured." };
  const parsed = z.object({
    businessName: z.string().trim().min(2),
    contactName: z.string().trim().min(2),
    email: z.string().trim().email(),
    phone: z.string().optional(),
    message: z.string().trim().min(10),
  }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Add your name, a real email, and a short message." };
  const marketId = site.type === "market" ? site.market.id : null;
  await withTenant(site.tenant.id, (tx) =>
    tx.lead.create({
      data: {
        tenantId: site.tenant.id,
        marketId,
        businessName: parsed.data.businessName,
        contactName: parsed.data.contactName,
        email: parsed.data.email.toLowerCase(),
        phone: parsed.data.phone ?? "",
        notes: parsed.data.message,
        source: "contact",
      },
    }),
  );
  const note = `<p>${parsed.data.contactName} (${parsed.data.email}${parsed.data.phone ? `, ${parsed.data.phone}` : ""}) wrote:</p><p>${parsed.data.message}</p>`;
  await notifyOwner(site.tenant.id, `Contact from ${parsed.data.businessName}`, note);
  if (site.tenant.contactEmail && site.tenant.contactEmail !== site.tenant.ownerEmail) {
    await sendEmail({
      tenantId: site.tenant.id,
      to: site.tenant.contactEmail,
      subject: `Contact from ${parsed.data.businessName}`,
      html: note,
      kind: "CONTACT",
      replyTo: parsed.data.email,
    });
  }
  redirect("/contact?sent=1");
}

export async function payAction(formData: FormData) {
  const site = await getSite();
  if (site.type === "unknown") redirect("/");
  const paymentId = String(formData.get("paymentId") || "");
  const outcome = formData.get("outcome") === "expired" ? "expired" : "completed";
  const payment = await withTenant(site.tenant.id, (tx) =>
    tx.payment.findFirst({
      where: { id: paymentId, tenantId: site.tenant.id },
      include: { placement: { include: { advertiser: true, product: true, issue: { include: { market: true } } } } },
    }),
  );
  if (!payment) redirect("/");
  if (payment.kind === "DEPOSIT" && outcome === "completed" && formData.get("deposit_ack") !== "on") {
    redirect(`/pay/${payment.id}?ack=1`);
  }
  if (paymentsMode() === "stripe" && outcome === "completed") {
    // A second click must not open a second live Checkout for the same payment.
    if (payment.stripeCheckoutSessionId) {
      let reuseUrl: string | null = null;
      try {
        const existing = await stripeClient().checkout.sessions.retrieve(payment.stripeCheckoutSessionId);
        if (existing.status === "open" && existing.url) reuseUrl = existing.url;
      } catch {
        /* expired, deleted, or another account: make a new session below */
      }
      if (reuseUrl) redirect(reuseUrl);
    }
    const origin = await requestOrigin();
    const session = await createCheckout({
      paymentId: payment.id,
      tenantId: site.tenant.id,
      placementId: payment.placementId,
      kind: payment.kind,
      amountCents: payment.amountCents,
      recurringCents: payment.placement.priceCents,
      depositCreditCents: payment.kind === "SUBSCRIPTION" ? payment.placement.depositCents : 0,
      stripePriceId: payment.kind === "SUBSCRIPTION" ? payment.placement.product.stripeRecurringPriceId : payment.kind === "BALANCE" ? payment.placement.product.stripePriceId : null,
      title: `${payment.placement.issue.market.name} · ${payment.placement.product.name} · ${payment.kind}`,
      email: payment.placement.advertiser.email,
      successUrl: `${origin}/pay/return?payment=${payment.id}`,
      cancelUrl: `${origin}/pay/${payment.id}?cancelled=1`,
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL.");
    await withTenant(site.tenant.id, (tx) =>
      tx.payment.update({ where: { id: payment.id }, data: { stripeCheckoutSessionId: session.id } }),
    );
    redirect(session.url);
  }
  if (outcome === "completed" && paymentsMode() === "simulate" && !simulatedPaymentsAllowed()) {
    redirect(`/pay/${payment.id}?unavailable=1`);
  }
  if (outcome === "expired" && paymentsMode() === "stripe" && payment.stripeCheckoutSessionId) {
    try {
      await stripeClient().checkout.sessions.expire(payment.stripeCheckoutSessionId);
    } catch {
      /* already expired or completed; the webhook is the source of truth */
    }
  }
  await completePayment({ tenantId: site.tenant.id, paymentId: payment.id, outcome });
  redirect(`/pay/return?payment=${payment.id}`);
}

export async function balanceAction(formData: FormData) {
  const site = await getSite();
  if (site.type === "unknown") redirect("/");
  const session = await currentSession();
  if (!session) redirect("/portal/login");
  const placementId = String(formData.get("placementId") || "");
  if (session.role === "ADVERTISER") {
    const owned = await withTenant(site.tenant.id, (tx) =>
      tx.placement.findFirst({ where: { id: placementId, tenantId: site.tenant.id, advertiser: { userId: session.sub } }, select: { id: true } }),
    );
    if (!owned) redirect(`/portal?error=${encodeURIComponent("That ad is not on your account.")}`);
  } else if (session.tenantId !== site.tenant.id) {
    redirect("/portal/login");
  }
  // Monthly subscriptions are not offered yet: the Stripe webhook records only
  // the first checkout, not later invoices, failures, or cancellations.
  const started = await startFollowupPayment(site.tenant.id, placementId, "BALANCE");
  if (!started.ok) redirect(`/portal?error=${encodeURIComponent(started.error)}`);
  redirect(`/pay/${started.paymentId}`);
}
