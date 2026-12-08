import Link from "next/link";
import { loadBoard } from "@/lib/booking/service";
import { getSite } from "@/lib/tenancy/get-site";
import { showDemoAdvertisers } from "@/lib/view/selectors";

export const metadata = { title: "Advertisers" };

export default async function AdvertisersPage() {
  const site = await getSite();
  if (site.type !== "market") {
    return <div className="mx-auto max-w-3xl px-4 py-12"><h1 className="font-serif text-4xl">Advertisers are listed on each market site.</h1></div>;
  }
  const board = await loadBoard(site.tenant.id);
  const issue = board.issues.find((item) => item.marketId === site.market.id && item.status === "OPEN");
  const ads = (issue?.placements ?? []).filter((placement) => {
    if (placement.advertiser.status !== "ACTIVE") return false;
    if (placement.advertiser.isDemo && !showDemoAdvertisers()) return false;
    return placement.status === "PAID" || placement.depositPaid;
  });
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-serif text-5xl">On the card</h1>
      {ads.length === 0 ? <p className="mt-4 text-muted">No advertisers are on this month&apos;s card yet. Open categories are still available.</p> : (
        <ul className="mt-6 grid gap-3">
          {ads.map((placement) => (
            <li key={placement.id}>
              <Link href={placement.trackingLink ? `/a/${placement.trackingLink.code}` : `/advertisers/${placement.advertiser.id}`} className="block rounded-xl border border-[var(--line)] bg-white p-4">
                <span className="font-serif text-2xl">{placement.advertiser.businessName}</span>
                <span className="mt-1 block text-sm text-muted">{placement.categories.map((item) => item.category.name).join(", ")} · {placement.product.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
