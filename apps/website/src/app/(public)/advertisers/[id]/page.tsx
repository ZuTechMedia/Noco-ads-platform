import { notFound } from "next/navigation";
import { publicAdvertiserSelect } from "@/lib/catalog";
import { withTenant } from "@/lib/db";
import { externalUrl } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";
import { showDemoAdvertisers } from "@/lib/view/selectors";

export default async function AdvertiserPage({ params }: { params: Promise<{ id: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") notFound();
  const { id } = await params;
  const advertiser = await withTenant(site.tenant.id, (tx) =>
    tx.advertiser.findFirst({ where: { id, tenantId: site.tenant.id }, select: publicAdvertiserSelect }),
  );
  if (!advertiser || advertiser.status !== "ACTIVE" || (advertiser.isDemo && !showDemoAdvertisers())) notFound();
  const dial = advertiser.callTrackingNumber || advertiser.phone;
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <h1 className="font-serif text-5xl">{advertiser.businessName}</h1>
      {advertiser.offer ? <p className="mt-4 rounded-xl border border-dashed border-[var(--brand)] p-4">{advertiser.offer}</p> : null}
      {advertiser.description ? <p className="mt-4 text-muted">{advertiser.description}</p> : null}
      <div className="mt-6 grid gap-2">
        {dial ? <a className="min-h-11 rounded-full bg-[var(--button)] px-4 py-3 text-center font-semibold text-[var(--button-ink)]" href={`tel:${dial}`}>Call</a> : null}
        {advertiser.website ? <a className="min-h-11 rounded-full border border-[var(--line)] px-4 py-3 text-center" href={externalUrl(advertiser.website)}>Website</a> : null}
        {advertiser.address ? <a className="min-h-11 rounded-full border border-[var(--line)] px-4 py-3 text-center" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(advertiser.address)}`}>Directions</a> : null}
      </div>
    </div>
  );
}
