export const PIPELINE_STEPS = [
  { id: "deposit", label: "Deposit" },
  { id: "onboarding", label: "Onboarding" },
  { id: "creative", label: "Ad creative" },
  { id: "approval", label: "Approval and placement" },
  { id: "social", label: "Social" },
] as const;

export type PipelineStepId = (typeof PIPELINE_STEPS)[number]["id"];
export type StepState = "complete" | "current" | "upcoming" | "blocked";

export type PipelineInput = {
  depositPaid: boolean;
  onboarding: "missing" | "draft" | "submitted";
  creativeReady: boolean;
  approved: boolean;
  paidInFull: boolean;
  socialSent: boolean;
};

export function paidInFull(input: { depositPaid: boolean; balancePaid: boolean; subscribed: boolean }) {
  return input.depositPaid && (input.balancePaid || input.subscribed);
}

export function describePipeline(input: PipelineInput) {
  const deposit = input.depositPaid;
  const onboarded = input.onboarding === "submitted";
  const approved = input.approved;
  const social = input.socialSent;

  function state(id: PipelineStepId): StepState {
    if (id === "deposit") return deposit ? "complete" : "current";
    if (id === "onboarding") {
      if (!deposit) return "upcoming";
      return onboarded ? "complete" : "current";
    }
    if (id === "creative") {
      if (!onboarded) return "upcoming";
      return approved ? "complete" : "current";
    }
    if (id === "approval") return approved ? "complete" : "upcoming";
    if (!approved) return "upcoming";
    if (social) return "complete";
    if (!input.paidInFull) return "blocked";
    return "current";
  }

  const details: Record<PipelineStepId, string> = {
    deposit: deposit ? "The $50 hold is paid. The spot and category stay reserved." : "Pay the $50 non-refundable hold. Stripe confirmation starts onboarding.",
    onboarding: !deposit
      ? "The form opens after the deposit is confirmed."
      : onboarded
        ? "Business details, slot, and category are saved."
        : input.onboarding === "draft"
          ? "A draft is saved. Submit it to start the three ads."
          : "Add the business, an open slot, and this month's offer.",
    creative: !onboarded
      ? "Three print-size versions are made after onboarding."
      : approved
        ? "A version was chosen."
        : input.creativeReady
          ? "Pick one version, or write an edit."
          : "Preparing three versions at the print size of this slot.",
    approval: approved ? "The approved ad is on this month's postcard and print proof." : "Approving a version places it on the postcard.",
    social: social
      ? "The zip and posting schedule were emailed."
      : !approved
        ? "Social starts after the postcard ad is approved."
        : !input.paidInFull
          ? "Waiting for the rest of the size price. Social is sent only after payment in full."
          : "Packaging images for the pages listed on the form.",
  };

  const steps = PIPELINE_STEPS.map((step) => ({
    id: step.id,
    label: step.label,
    state: state(step.id),
    detail: details[step.id],
  }));
  const active = steps.find((step) => step.state === "current" || step.state === "blocked");
  return {
    current: active?.id ?? "social",
    done: steps.every((step) => step.state === "complete"),
    steps,
  };
}
