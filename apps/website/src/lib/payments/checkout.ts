import Stripe from "stripe";
import { balanceDueCents } from "@/lib/payments/state";

export function paymentsMode(): "stripe" | "simulate" {
  if (process.env.PAYMENTS_MODE === "stripe" && process.env.STRIPE_SECRET_KEY) return "stripe";
  return "simulate";
}

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set.");
  return new Stripe(key);
}

export function readCheckoutSession(event: { type: string; data: { object: Stripe.Checkout.Session | Record<string, unknown> } }) {
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.expired") return null;
  const session = event.data.object as Stripe.Checkout.Session;
  const metadata = session.metadata ?? {};
  if (!metadata.paymentId || !metadata.tenantId) return null;
  return {
    paymentId: metadata.paymentId,
    tenantId: metadata.tenantId,
    outcome: event.type === "checkout.session.completed" ? ("completed" as const) : ("expired" as const),
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : undefined,
    stripeSubscriptionId: typeof session.subscription === "string" ? session.subscription : undefined,
  };
}

export function checkoutLineItem(input: {
  kind: "DEPOSIT" | "BALANCE" | "SUBSCRIPTION";
  amountCents: number;
  recurringCents?: number;
  stripePriceId?: string | null;
  title: string;
}) {
  if (input.kind !== "DEPOSIT" && input.stripePriceId) return { quantity: 1, price: input.stripePriceId };
  const unit = input.kind === "SUBSCRIPTION" ? input.recurringCents ?? input.amountCents : input.amountCents;
  return {
    quantity: 1,
    price_data: {
      currency: "usd" as const,
      unit_amount: unit,
      product_data: { name: input.title },
      ...(input.kind === "SUBSCRIPTION" ? { recurring: { interval: "month" as const } } : {}),
    },
  };
}

export async function createCheckout(input: {
  paymentId: string;
  tenantId: string;
  placementId: string;
  kind: "DEPOSIT" | "BALANCE" | "SUBSCRIPTION";
  amountCents: number;
  recurringCents?: number;
  depositCreditCents?: number;
  stripePriceId?: string | null;
  title: string;
  email: string;
  successUrl: string;
  cancelUrl: string;
}) {
  const stripe = stripeClient();
  const metadata = {
    paymentId: input.paymentId,
    tenantId: input.tenantId,
    placementId: input.placementId,
    kind: input.kind,
  };
  const credit = input.kind === "SUBSCRIPTION" ? input.depositCreditCents ?? 0 : 0;
  const coupon = credit > 0
    ? await stripe.coupons.create({
        amount_off: credit,
        currency: "usd",
        duration: "once",
        name: "Deposit credited to the first month",
      })
    : null;
  const session = await stripe.checkout.sessions.create({
    mode: input.kind === "SUBSCRIPTION" ? "subscription" : "payment",
    customer_email: input.email,
    client_reference_id: input.paymentId,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    metadata,
    discounts: coupon ? [{ coupon: coupon.id }] : undefined,
    line_items: [
      checkoutLineItem({
        kind: input.kind,
        amountCents: input.amountCents,
        recurringCents: input.recurringCents ?? input.amountCents + credit,
        stripePriceId: input.stripePriceId,
        title: input.title,
      }),
    ],
    payment_intent_data: input.kind === "SUBSCRIPTION" ? undefined : { metadata },
    subscription_data: input.kind === "SUBSCRIPTION" ? { metadata } : undefined,
  });
  return session;
}

export { balanceDueCents };
