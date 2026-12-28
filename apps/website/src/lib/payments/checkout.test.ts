import { describe, expect, it } from "vitest";
import { readCheckoutSession, simulatedPaymentsAllowed } from "@/lib/payments/checkout";

describe("simulatedPaymentsAllowed", () => {
  it("is never allowed on Vercel production", () => {
    expect(simulatedPaymentsAllowed({ VERCEL_ENV: "production", ALLOW_SIMULATED_PAYMENTS: "true" })).toBe(false);
    expect(simulatedPaymentsAllowed({ VERCEL_ENV: "production", NODE_ENV: "development" })).toBe(false);
  });
  it("is allowed on previews and local dev", () => {
    expect(simulatedPaymentsAllowed({ VERCEL_ENV: "preview", NODE_ENV: "production" })).toBe(true);
    expect(simulatedPaymentsAllowed({ NODE_ENV: "development" })).toBe(true);
    expect(simulatedPaymentsAllowed({})).toBe(true);
  });
  it("is off for a production build outside Vercel unless opted in", () => {
    expect(simulatedPaymentsAllowed({ NODE_ENV: "production" })).toBe(false);
    expect(simulatedPaymentsAllowed({ NODE_ENV: "production", ALLOW_SIMULATED_PAYMENTS: "true" })).toBe(true);
  });
});

describe("readCheckoutSession payment_status", () => {
  const event = (type: string, payment_status?: string) => ({
    type,
    data: { object: { id: "cs_1", payment_status, metadata: { paymentId: "p1", tenantId: "t1" } } },
  });
  it("ignores completed sessions that are unpaid", () => {
    expect(readCheckoutSession(event("checkout.session.completed", "unpaid"))).toBeNull();
  });
  it("accepts paid and no_payment_required", () => {
    expect(readCheckoutSession(event("checkout.session.completed", "paid"))?.outcome).toBe("completed");
    expect(readCheckoutSession(event("checkout.session.completed", "no_payment_required"))?.outcome).toBe("completed");
  });
  it("still maps expired sessions", () => {
    expect(readCheckoutSession(event("checkout.session.expired", "unpaid"))?.outcome).toBe("expired");
  });
});
