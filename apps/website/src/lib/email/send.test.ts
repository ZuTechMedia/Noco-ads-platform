import { describe, expect, it } from "vitest";
import { describeSendFailure, emailFromAddress, interpretResendResult } from "@/lib/email/send";

describe("Resend delivery", () => {
  it("reads the sender from EMAIL_FROM and falls back to the NOCO Ads address", () => {
    const previous = process.env.EMAIL_FROM;
    delete process.env.EMAIL_FROM;
    expect(emailFromAddress()).toBe("NOCO Ads <info@mail.nocoadsco.com>");
    process.env.EMAIL_FROM = "Desk <desk@example.com>";
    expect(emailFromAddress()).toBe("Desk <desk@example.com>");
    if (previous === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = previous;
  });

  it("keeps an unverified-domain rejection as a failed send with the Resend message", () => {
    const outcome = interpretResendResult({
      configured: true,
      error: { name: "validation_error", message: "The nocoadsco.com domain is not verified." },
    });
    expect(outcome).toEqual({
      status: "FAILED",
      error: "The nocoadsco.com domain is not verified.",
    });
    expect(describeSendFailure(new Error("network down"))).toBe("network down");
  });

  it("stores a preview when the API key is not configured", () => {
    expect(interpretResendResult({ configured: false })).toEqual({ status: "PREVIEW", error: "" });
  });
});
