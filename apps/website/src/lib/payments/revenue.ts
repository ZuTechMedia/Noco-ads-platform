export function breakEvenCents(standardPriceCents: number, units = 9) {
  return standardPriceCents * units;
}

export function summarizeRevenue(
  placements: { status: string; priceCents: number; depositPaid: boolean }[],
  standardPriceCents: number,
  units = 9,
) {
  const paidCents = placements
    .filter((item) => item.status === "PAID")
    .reduce((sum, item) => sum + item.priceCents, 0);
  const heldCents = placements
    .filter((item) => item.status === "HELD" && item.depositPaid)
    .reduce((sum, item) => sum + item.priceCents, 0);
  const goalCents = breakEvenCents(standardPriceCents, units);
  return {
    paidCents,
    heldCents,
    goalCents,
    decision: paidCents >= goalCents ? ("GO" as const) : ("NO_GO" as const),
    equivalents: standardPriceCents > 0 ? paidCents / standardPriceCents : 0,
  };
}
