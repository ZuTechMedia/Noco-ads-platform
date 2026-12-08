import { completePayment } from "@/lib/booking/service";
import { readCheckoutSession, stripeClient } from "@/lib/payments/checkout";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return new Response("Stripe webhook is not configured.", { status: 500 });
  const signature = request.headers.get("stripe-signature");
  const payload = await request.text();
  let event;
  try {
    event = stripeClient().webhooks.constructEvent(payload, signature ?? "", secret);
  } catch {
    return new Response("Invalid signature.", { status: 400 });
  }
  const parsed = readCheckoutSession(event as unknown as Parameters<typeof readCheckoutSession>[0]);
  if (parsed) await completePayment(parsed);
  return Response.json({ received: true });
}
