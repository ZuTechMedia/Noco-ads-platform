import Link from "next/link";
import { loadPipeline } from "@/lib/pipeline/service";
import { PIPELINE_STEPS, describePipeline, paidInFull } from "@/lib/pipeline/stages";
import { monthName } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Pipeline" };

export default async function PipelinePage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const placements = await loadPipeline(site.tenant.id);
  const cards = placements.map((placement) => {
    const progress = describePipeline({
      depositPaid: placement.depositPaid,
      onboarding: placement.onboarding?.status === "SUBMITTED" ? "submitted" : placement.onboarding ? "draft" : "missing",
      creativeReady: Boolean(placement.creative),
      approved: placement.creative?.approvedVariant != null,
      paidInFull: paidInFull(placement),
      socialSent: placement.socialPackage?.status === "SENT",
    });
    return { placement, progress };
  });
  return (
    <div>
      <h1 className="font-serif text-4xl">Advertiser pipeline</h1>
      <p className="mt-2 max-w-2xl text-sm text-[#5c564e]">Deposit, onboarding, three ads, placement on the postcard, then social after the size is paid in full.</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        {PIPELINE_STEPS.map((step) => (
          <section key={step.id}>
            <h2 className="font-serif text-xl">{step.label}</h2>
            <div className="mt-3 grid gap-3">
              {cards.filter((card) => card.progress.current === step.id && !card.progress.done).map(({ placement, progress }) => {
                const active = progress.steps.find((item) => item.id === step.id);
                return (
                  <Link key={placement.id} href={`/admin/pipeline/${placement.id}`} className="block rounded-2xl bg-white p-3 text-sm">
                    <p className="font-semibold">{placement.advertiser.businessName}</p>
                    <p className="text-[#5c564e]">{placement.issue.market.name}</p>
                    <p className="text-[#5c564e]">{monthName(placement.issue.year, placement.issue.month)} · {placement.product.name}</p>
                    <p className="mt-2 text-xs">{active?.detail}</p>
                  </Link>
                );
              })}
              {cards.filter((card) => card.progress.current === step.id && !card.progress.done).length === 0 ? <p className="text-xs text-[#5c564e]">None here.</p> : null}
            </div>
          </section>
        ))}
      </div>
      {cards.some((card) => card.progress.done) ? (
        <section className="mt-8">
          <h2 className="font-serif text-xl">Finished</h2>
          <ul className="mt-3 grid gap-2">
            {cards.filter((card) => card.progress.done).map(({ placement }) => (
              <li key={placement.id}><Link href={`/admin/pipeline/${placement.id}`}>{placement.advertiser.businessName} · {placement.issue.market.name}</Link></li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
