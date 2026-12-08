export type PlacementSnapshot = {
  status: "HELD" | "PAID" | "RELEASED";
  depositPaid: boolean;
  balancePaid: boolean;
  subscribed: boolean;
};

export type PaymentKindName = "DEPOSIT" | "BALANCE" | "SUBSCRIPTION";

export type PaymentTransition =
  | { type: "checkout_completed"; kind: PaymentKindName }
  | { type: "checkout_expired"; kind: PaymentKindName }
  | { type: "checkout_failed"; kind: PaymentKindName }
  | { type: "refunded"; kind: PaymentKindName }
  | { type: "hold_expired" }
  | { type: "back_out" }
  | { type: "admin_mark_paid" };

export type PlacementDecision = PlacementSnapshot & { release: boolean };

export function balanceDueCents(priceCents: number, depositCents: number) {
  return Math.max(0, priceCents - depositCents);
}

/** First subscription invoice, after the non-refundable deposit has been credited. */
export function firstSubscriptionChargeCents(priceCents: number, depositCents: number) {
  return balanceDueCents(priceCents, depositCents);
}

/** Every month after the first. */
export function renewalChargeCents(priceCents: number) {
  return priceCents;
}

export function nextPlacement(current: PlacementSnapshot, event: PaymentTransition): PlacementDecision {
  const same = { ...current, release: false };
  if (current.status === "RELEASED") return same;

  if (event.type === "admin_mark_paid") {
    return { status: "PAID", depositPaid: true, balancePaid: true, subscribed: current.subscribed, release: false };
  }

  if (event.type === "checkout_completed" && event.kind === "DEPOSIT") {
    return { ...current, status: "HELD", depositPaid: true, release: false };
  }

  if (event.type === "checkout_completed" && event.kind === "BALANCE") {
    return { ...current, status: "PAID", balancePaid: true, release: false };
  }

  if (event.type === "checkout_completed" && event.kind === "SUBSCRIPTION") {
    return { ...current, status: "PAID", subscribed: true, release: false };
  }

  if ((event.type === "checkout_expired" || event.type === "checkout_failed") && event.kind === "DEPOSIT") {
    if (!current.depositPaid && current.status === "HELD") {
      return { status: "RELEASED", depositPaid: false, balancePaid: false, subscribed: false, release: true };
    }
    return same;
  }

  if (event.type === "hold_expired") {
    if (!current.depositPaid && current.status === "HELD") {
      return { status: "RELEASED", depositPaid: false, balancePaid: false, subscribed: false, release: true };
    }
    return same;
  }

  if (event.type === "back_out") {
    if (current.status !== "HELD") return same;
    return { status: "RELEASED", depositPaid: current.depositPaid, balancePaid: false, subscribed: false, release: true };
  }

  if (event.type === "refunded" && event.kind === "DEPOSIT") {
    return same;
  }

  if (event.type === "refunded" && (event.kind === "BALANCE" || event.kind === "SUBSCRIPTION")) {
    const balancePaid = event.kind === "BALANCE" ? false : current.balancePaid;
    const subscribed = event.kind === "SUBSCRIPTION" ? false : current.subscribed;
    if (!balancePaid && !subscribed) {
      if (current.depositPaid) {
        return { status: "HELD", depositPaid: true, balancePaid, subscribed, release: false };
      }
      return { status: "RELEASED", depositPaid: false, balancePaid, subscribed, release: true };
    }
    return { ...current, status: "PAID", balancePaid, subscribed, release: false };
  }

  return same;
}
