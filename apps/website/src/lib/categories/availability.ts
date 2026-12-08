export type ClaimState = "open" | "held" | "booked";

export type CategoryConflictLink = { categoryId: string; otherId: string };

export function claimStatus(placement?: { status: string; depositPaid: boolean; balancePaid: boolean } | null): ClaimState {
  if (!placement) return "open";
  if (placement.status === "PAID" || placement.balancePaid) return "booked";
  return "held";
}

export function blockedCategoryIds(heldIds: string[], conflicts: CategoryConflictLink[]) {
  const blocked = new Set(heldIds);
  for (const link of conflicts) {
    if (blocked.has(link.categoryId)) blocked.add(link.otherId);
    if (blocked.has(link.otherId)) blocked.add(link.categoryId);
  }
  return blocked;
}

export function rankCategories<T extends { ltvScore: number; sortOrder: number; name: string }>(categories: T[]) {
  return [...categories].sort((a, b) => b.ltvScore - a.ltvScore || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

const rank: Record<ClaimState, number> = { open: 0, held: 1, booked: 2 };

export function categoryAvailability<T extends { id: string; active: boolean; ltvScore: number; sortOrder: number; name: string }>(input: {
  categories: T[];
  claims: { categoryId: string; status: string; depositPaid: boolean; balancePaid: boolean }[];
  conflicts: CategoryConflictLink[];
}) {
  const direct = new Map(input.claims.map((claim) => [claim.categoryId, claimStatus(claim)]));
  return rankCategories(input.categories.filter((category) => category.active)).map((category) => {
    let status = direct.get(category.id) ?? "open";
    let viaConflict = false;
    if (status === "open") {
      for (const link of input.conflicts) {
        const otherId = link.categoryId === category.id ? link.otherId : link.otherId === category.id ? link.categoryId : "";
        if (!otherId) continue;
        const other = direct.get(otherId) ?? "open";
        if (rank[other] > rank[status]) {
          status = other;
          viaConflict = true;
        }
      }
    }
    return { ...category, status, viaConflict };
  });
}
