import { describe, expect, it } from "vitest";
import { balanceDueCents, firstSubscriptionChargeCents, nextPlacement, renewalChargeCents } from "@/lib/payments/state";
import { summarizeRevenue } from "@/lib/payments/revenue";

const held = { status: "HELD" as const, depositPaid: false, balancePaid: false, subscribed: false };

describe("payment state", () => {
  it("prices the balance as the size price minus the deposit", () => {
    expect(balanceDueCents(60000, 5000)).toBe(55000);
    expect(balanceDueCents(37500, 5000)).toBe(32500);
    expect(balanceDueCents(115000, 5000)).toBe(110000);
    expect(firstSubscriptionChargeCents(60000, 5000)).toBe(55000);
    expect(renewalChargeCents(60000)).toBe(60000);
  });

  it("moves a deposit to held, a balance or subscription to paid, and an abandoned deposit back to open", () => {
    expect(nextPlacement(held, { type: "checkout_completed", kind: "DEPOSIT" })).toMatchObject({
      status: "HELD",
      depositPaid: true,
      release: false,
    });
    const deposited = nextPlacement(held, { type: "checkout_completed", kind: "DEPOSIT" });
    expect(nextPlacement(deposited, { type: "checkout_completed", kind: "BALANCE" })).toMatchObject({
      status: "PAID",
      balancePaid: true,
    });
    expect(nextPlacement(deposited, { type: "checkout_completed", kind: "SUBSCRIPTION" })).toMatchObject({
      status: "PAID",
      subscribed: true,
    });
    expect(nextPlacement(held, { type: "checkout_expired", kind: "DEPOSIT" })).toMatchObject({
      status: "RELEASED",
      release: true,
    });
    expect(nextPlacement(deposited, { type: "hold_expired" }).status).toBe("HELD");
  });

  it("keeps a paid deposit when the advertiser backs out, and does not refund it", () => {
    const paid = { status: "PAID" as const, depositPaid: true, balancePaid: true, subscribed: false };
    expect(nextPlacement(paid, { type: "refunded", kind: "BALANCE" })).toMatchObject({
      status: "HELD",
      depositPaid: true,
      balancePaid: false,
      release: false,
    });
    const deposited = { ...held, depositPaid: true };
    expect(nextPlacement(deposited, { type: "refunded", kind: "DEPOSIT" })).toMatchObject({
      status: "HELD",
      depositPaid: true,
      release: false,
    });
    expect(nextPlacement(deposited, { type: "back_out" })).toMatchObject({
      status: "RELEASED",
      depositPaid: true,
      release: true,
    });
    expect(nextPlacement(held, { type: "back_out" })).toMatchObject({
      status: "RELEASED",
      depositPaid: false,
      release: true,
    });
  });
});

describe("go / no-go revenue", () => {
  it("uses nine standard prices as the break-even line, not a raw slot count", () => {
    const standard = { status: "PAID", priceCents: 60000, depositPaid: true };
    const half = { status: "PAID", priceCents: 37500, depositPaid: true };
    expect(summarizeRevenue(Array.from({ length: 9 }, () => standard), 60000).decision).toBe("GO");
    expect(summarizeRevenue(Array.from({ length: 8 }, () => standard), 60000).decision).toBe("NO_GO");
    expect(summarizeRevenue([...Array.from({ length: 8 }, () => standard), half, half], 60000)).toMatchObject({
      paidCents: 555000,
      decision: "GO",
    });
    expect(summarizeRevenue([{ status: "HELD", priceCents: 60000, depositPaid: true }], 60000)).toMatchObject({
      paidCents: 0,
      heldCents: 60000,
      decision: "NO_GO",
    });
  });
});
