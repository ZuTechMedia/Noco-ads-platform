import Link from "next/link";
import { OnboardingForm } from "@/components/onboarding-form";
import { PipelineSteps } from "@/components/pipeline-steps";
import { currentSession } from "@/lib/auth/guards";
import { loadAdvertiserPlacements } from "@/lib/booking/service";
import { withTenant } from "@/lib/db";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { openSlotChoices } from "@/lib/pipeline/slots";
import { paidInFull } from "@/lib/pipeline/stages";
import { getSite } from "@/lib/tenancy/get-site";
import { redirect } from "next/navigation";

export const metadata = { title: "Onboarding" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ placement?: string }> }) {
  const [session, site, query] = await Promise.all([currentSession(), getSite(), searchParams]);
  if (!session || site.type === "unknown") redirect("/portal/login");
  const placements = await loadAdvertiserPlacements(site.tenant.id, session.sub);
  const placement = placements.find((item) => item.id === query.placement) ?? placements.find((item) => item.depositPaid) ?? placements[0];
  if (!placement) return <p>Reserve a spot before onboarding.</p>;
  if (!placement.depositPaid) {
    return (
      <div>
        <h1 className="font-serif text-4xl">Onboarding</h1>
        <p className="mt-3">The form opens after the $50 deposit is confirmed.</p>
        <Link className="mt-4 inline-block font-semibold text-[var(--brand)]" href={`/pay/${placement.payments.find((payment) => payment.kind === "DEPOSIT")?.id ?? ""}`}>Finish the deposit</Link>
      </div>
    );
  }
  const config = parseSlotConfig(placement.issue.market.slotConfig);
  const occupancies = await withTenant(site.tenant.id, (tx) =>
    tx.occupancy.findMany({ where: { tenantId: site.tenant.id, issueId: placement.issueId, placementId: { not: placement.id } } }),
  );
  const held = await withTenant(site.tenant.id, (tx) =>
    tx.placementCategory.findMany({
      where: { tenantId: site.tenant.id, issueId: placement.issueId, placementId: { not: placement.id } },
      select: { categoryId: true },
    }),
  );
  const enabled = await withTenant(site.tenant.id, (tx) =>
    tx.marketCategory.findMany({
      where: { tenantId: site.tenant.id, marketId: placement.marketId, enabled: true },
      include: { category: true },
      orderBy: { sortOrder: "asc" },
    }),
  );
  const taken = new Set(held.map((item) => item.categoryId));
  const own = new Set(placement.categories.map((item) => item.categoryId));
  const categories = enabled.filter((item) => own.has(item.categoryId) || !taken.has(item.categoryId)).map((item) => item.category);
  const slots = openSlotChoices({
    cols: config.cols,
    rows: config.rows,
    product: { cellSpan: placement.product.cellSpan, part: placement.product.split },
    occupancies,
  });
  const form = placement.onboarding;
  const progress = {
    depositPaid: true,
    onboarding: form?.status === "SUBMITTED" ? "submitted" as const : form ? "draft" as const : "missing" as const,
    creativeReady: Boolean(placement.creative),
    approved: placement.creative?.approvedVariant != null,
    paidInFull: paidInFull(placement),
    socialSent: placement.socialPackage?.status === "SENT",
  };
  return (
    <div>
      <h1 className="font-serif text-4xl">Onboarding</h1>
      <p className="mt-2 text-sm text-[#5c564e]">{placement.issue.market.name} · {placement.product.name}. The deposit holds the slot and category while you fill this in.</p>
      <div className="mt-4"><PipelineSteps input={progress} /></div>
      {form?.status === "SUBMITTED" ? (
        <div className="mt-6 rounded-2xl bg-white p-5">
          <p>Onboarding is in for {form.businessName}. The next step is choosing one of the three ads.</p>
          <Link className="mt-3 inline-block font-semibold text-[var(--brand)]" href={`/portal/creative?placement=${placement.id}`}>Open the ad picker</Link>
        </div>
      ) : (
        <div className="mt-6">
          <OnboardingForm
            placementId={placement.id}
            categoryCount={placement.product.categoryCount}
            slots={slots.map((slot) => ({ key: slot.key, label: slot.label, side: slot.side }))}
            categories={categories.map((category) => ({ id: category.id, name: category.name }))}
            values={{
              businessName: form?.businessName || placement.advertiser.businessName,
              legalName: form?.legalName || "",
              contactName: form?.contactName || placement.advertiser.contactName,
              email: form?.email || placement.advertiser.email,
              address: form?.address || placement.advertiser.address,
              phone: form?.phone || placement.advertiser.phone,
              website: form?.website || placement.advertiser.website,
              facebookUrl: form?.facebookUrl || "",
              instagramUrl: form?.instagramUrl || "",
              tiktokUrl: form?.tiktokUrl || "",
              linkedinUrl: form?.linkedinUrl || "",
              offer: form?.offer || placement.advertiser.offer,
              slotKey: form?.slotKey || slots[0]?.key || "",
              categoryIds: form?.categoryIds.length ? form.categoryIds : placement.categories.map((item) => item.categoryId),
              logoOnFile: Boolean(form?.logoKey),
              includeQr: Boolean(form?.includeQr),
              photoCount: form?.photoKeys.length ?? 0,
            }}
          />
        </div>
      )}
    </div>
  );
}
