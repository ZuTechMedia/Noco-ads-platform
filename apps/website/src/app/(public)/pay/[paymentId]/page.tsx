import { payAction } from "@/app/actions/public";
import { withTenant } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { placementSpotLabel } from "@/lib/layout/spots";
import { paymentsMode, simulatedPaymentsAllowed } from "@/lib/payments/checkout";
import { getSite } from "@/lib/tenancy/get-site";
import { notFound } from "next/navigation";

export const metadata = { title: "Payment" };

export default async function PayPage({ params, searchParams }: { params: Promise<{ paymentId: string }>; searchParams: Promise<{ cancelled?: string; ack?: string; unavailable?: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") notFound();
  const { paymentId } = await params;
  const query = await searchParams;
  const cancelled = query.cancelled === "1";
  const needsAck = query.ack === "1";
  const payment = await withTenant(site.tenant.id, (tx) =>
    tx.payment.findFirst({
      where: { id: paymentId, tenantId: site.tenant.id },
      include: { placement: { include: { product: true, occupancies: true, issue: { include: { market: true } }, categories: { include: { category: true } } } } },
    }),
  );
  if (!payment) notFound();
  const mode = paymentsMode();
  const payUnavailable = mode === "simulate" && !simulatedPaymentsAllowed();
  const desk = [site.tenant.contactPhone, site.tenant.contactEmail].filter(Boolean).join(" · ");
  const config = parseSlotConfig(payment.placement.issue.market.slotConfig);
  const half = payment.placement.occupancies.find((cell) => cell.part === "TOP" || cell.part === "BOTTOM");
  const spot = placementSpotLabel({
    cols: config.cols,
    rows: config.rows,
    side: payment.placement.side,
    anchorCol: payment.placement.anchorCol,
    anchorRow: payment.placement.anchorRow,
    cellSpan: payment.placement.product.cellSpan,
    part: half?.part ?? "FULL",
  });
  const deposit = formatMoney(payment.kind === "DEPOSIT" ? payment.amountCents : payment.placement.depositCents);
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <h1 className="font-serif text-4xl">{payment.kind === "DEPOSIT" ? "Hold the category" : payment.kind === "BALANCE" ? "Pay the balance" : "Monthly billing"}</h1>
      <p className="mt-3 text-muted">{payment.placement.issue.market.name} · spot {spot} · {payment.placement.product.name} · {payment.placement.categories.map((item) => item.category.name).join(", ")}</p>
      <p className="mt-4 font-serif text-5xl">{formatMoney(payment.amountCents)}</p>
      {payment.kind === "DEPOSIT" ? <p className="mt-3 text-sm">This {deposit} deposit is not refundable. It holds this category and spot {spot}. It is credited toward the first month. If you back out, the deposit is kept and the spot opens again.</p> : null}
      {payment.kind === "SUBSCRIPTION" ? <p className="mt-3 text-sm">This first charge is the monthly price minus the {deposit} deposit. Every later month is the full price.</p> : null}
      {payment.kind === "BALANCE" ? <p className="mt-3 text-sm">This is the size price minus the {deposit} deposit already paid.</p> : null}
      {payUnavailable ? (
        <p role="alert" className="mt-3 text-sm">Online payment is not set up yet. Call or email the desk to finish your reservation{desk ? `: ${desk}` : ""}.</p>
      ) : mode === "simulate" ? (
        <p className="mt-3 text-sm text-muted">Test mode is on. This button records the same paid or expired state the Stripe webhook would. No card is charged.</p>
      ) : (
        <p className="mt-3 text-sm text-muted">You will continue to Stripe Checkout.</p>
      )}
      {cancelled ? <p className="mt-3 text-sm">Checkout was cancelled. You can try again.</p> : null}
      {needsAck ? <p role="alert" className="mt-3 text-sm text-red-800">Check the box to acknowledge the non-refundable deposit.</p> : null}
      {payment.status === "PAID" ? <p className="mt-4">This payment is already recorded. The receipt is in the advertiser email.</p> : (
        <div className="mt-6 grid gap-4">
          <form action={payAction} className="grid gap-3">
            <input type="hidden" name="paymentId" value={payment.id} />
            <input type="hidden" name="outcome" value="completed" />
            {payment.kind === "DEPOSIT" ? (
              <label className="flex items-start gap-2 text-sm">
                <input className="mt-1" type="checkbox" name="deposit_ack" required />
                <span>I understand the {deposit} deposit is not refundable. It reserves this category and spot {spot}, and it is credited toward the first month.</span>
              </label>
            ) : null}
            {payUnavailable ? null : <button className="w-fit rounded-full bg-[var(--button)] px-5 py-3 text-sm font-semibold text-[var(--button-ink)]" type="submit">{mode === "simulate" ? "Complete test payment" : "Continue to Stripe"}</button>}
          </form>
          {payment.kind === "DEPOSIT" ? (
            <form action={payAction}><input type="hidden" name="paymentId" value={payment.id} /><input type="hidden" name="outcome" value="expired" /><button className="rounded-full border border-[var(--line)] px-5 py-3 text-sm" type="submit">Cancel before paying</button></form>
          ) : null}
        </div>
      )}
    </div>
  );
}
