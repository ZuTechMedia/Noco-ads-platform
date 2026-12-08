import { describe, expect, it } from "vitest";
import { describePipeline, paidInFull } from "@/lib/pipeline/stages";

const base = {
  depositPaid: false,
  onboarding: "missing" as const,
  creativeReady: false,
  approved: false,
  paidInFull: false,
  socialSent: false,
};

describe("advertiser pipeline", () => {
  it("starts at the deposit and holds the later stages", () => {
    const progress = describePipeline(base);
    expect(progress.current).toBe("deposit");
    expect(progress.steps.map((step) => step.state)).toEqual(["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
  });

  it("moves to onboarding once the deposit is paid, including a saved draft", () => {
    const progress = describePipeline({ ...base, depositPaid: true, onboarding: "draft" });
    expect(progress.current).toBe("onboarding");
    expect(progress.steps[0].state).toBe("complete");
    expect(progress.steps[1].detail).toContain("draft");
  });

  it("asks for a pick after onboarding and blocks social until the size is paid in full", () => {
    const choosing = describePipeline({ ...base, depositPaid: true, onboarding: "submitted", creativeReady: true });
    expect(choosing.current).toBe("creative");
    expect(choosing.steps[3].detail).toContain("postcard");
    const placed = describePipeline({ ...base, depositPaid: true, onboarding: "submitted", creativeReady: true, approved: true });
    expect(placed.current).toBe("social");
    expect(placed.steps[3].state).toBe("complete");
    expect(placed.steps[4].state).toBe("blocked");
    expect(placed.steps[4].detail).toContain("payment in full");
  });

  it("treats the deposit plus the balance, or a subscription, as paid in full", () => {
    expect(paidInFull({ depositPaid: true, balancePaid: false, subscribed: false })).toBe(false);
    expect(paidInFull({ depositPaid: true, balancePaid: true, subscribed: false })).toBe(true);
    expect(paidInFull({ depositPaid: true, balancePaid: false, subscribed: true })).toBe(true);
    const done = describePipeline({ ...base, depositPaid: true, onboarding: "submitted", creativeReady: true, approved: true, paidInFull: true, socialSent: true });
    expect(done.done).toBe(true);
  });
});
