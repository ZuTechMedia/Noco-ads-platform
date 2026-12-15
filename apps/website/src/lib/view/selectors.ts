import { effectiveIssueStatus } from "@/lib/catalog";
import { categoryAvailability, type CategoryConflictLink } from "@/lib/categories/availability";
import { issueInventory, loadBoard } from "@/lib/booking/service";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { buildFace, type FacePlacement } from "@/lib/layout/view";

export type Board = Awaited<ReturnType<typeof loadBoard>>;

export function showDemoAdvertisers() {
  return process.env.DEMO_ADVERTISERS === "true";
}

export function categoryRows(board: Board, marketId: string, issueId: string, conflicts: CategoryConflictLink[] = []) {
  const issue = board.issues.find((item) => item.id === issueId);
  const enabled = new Set(
    board.categories.flatMap((category) => category.markets.filter((item) => item.marketId === marketId && item.enabled).map(() => category.id)),
  );
  const claims = [
    ...(issue?.placements ?? []).flatMap((placement) =>
      placement.categories.map((held) => ({
        categoryId: held.category.id,
        status: placement.status,
        depositPaid: placement.depositPaid,
        balancePaid: placement.balancePaid,
      })),
    ),
    ...((board as Board & { renewals?: { nextIssueId: string; categoryId: string }[] }).renewals ?? [])
      .filter((renewal) => renewal.nextIssueId === issueId)
      .map((renewal) => ({ categoryId: renewal.categoryId, status: "HELD", depositPaid: true, balancePaid: false })),
  ];
  return categoryAvailability({
    categories: board.categories.filter((category) => category.active && enabled.has(category.id)),
    claims,
    conflicts,
  }).map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description,
    groupName: category.groupName,
    ltvScore: category.ltvScore,
    status: category.status === "booked" ? "booked" as const : category.status === "held" ? "held" as const : "open" as const,
    viaConflict: category.viaConflict,
  }));
}

export function facesFor(board: Board, marketId: string, issueId: string, options?: { consumer?: boolean }) {
  const market = board.markets.find((item) => item.id === marketId);
  const issue = board.issues.find((item) => item.id === issueId);
  if (!market || !issue) return null;
  const config = parseSlotConfig(market.slotConfig);
  const placements = issue.placements as unknown as FacePlacement[];
  const reserveHref = `/reserve?issue=${issue.id}`;
  return {
    config,
    front: buildFace({ config, side: "FRONT", placements, demoVisible: showDemoAdvertisers(), reserveHref, linkOpenSlots: !options?.consumer }),
    back: buildFace({ config, side: "BACK", placements, demoVisible: showDemoAdvertisers(), reserveHref, linkOpenSlots: !options?.consumer }),
    inventory: issueInventory(
      config,
      issue.placements.flatMap((placement) => placement.occupancies),
    ),
    status: effectiveIssueStatus(issue),
  };
}
