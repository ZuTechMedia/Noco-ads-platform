export const CARD_SPOTS = 16;

export function spotIsFilled(input: {
  comped: boolean;
  balancePaid: boolean;
  subscribed: boolean;
  status: string;
  approved: boolean;
}) {
  const paidOrComp = input.comped || input.balancePaid || input.subscribed || input.status === "PAID";
  return paidOrComp && input.approved;
}

export function cardIsFull(filledCellCounts: number[]) {
  return filledCellCounts.reduce((sum, count) => sum + count, 0) >= CARD_SPOTS;
}
