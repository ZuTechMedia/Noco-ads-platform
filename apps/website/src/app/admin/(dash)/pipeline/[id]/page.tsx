import { approveAdAction, retrySocialAction, reviseAdAction, saveBrandAction } from "@/app/actions/pipeline";
import { SimpleForm } from "@/components/forms";
import { PipelineSteps } from "@/components/pipeline-steps";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { monthName } from "@/lib/format";
import { asBrand, emptyBrand } from "@/lib/pipeline/brand";
import { loadPlacementBundle } from "@/lib/pipeline/service";
import { paidInFull } from "@/lib/pipeline/stages";
import { placementSpotLabel } from "@/lib/layout/spots";
import { parseSlotConfig } from "@/lib/layout/geometry";
import { getSite } from "@/lib/tenancy/get-site";
import { notFound } from "next/navigation";

export const metadata = { title: "Pipeline detail" };

export default async function PipelineDetail({ params }: { params: Promise<{ id: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const { id } = await params;
  const placement = await loadPlacementBundle(site.tenant.id, id);
  if (!placement) notFound();
  const config = parseSlotConfig(placement.issue.market.slotConfig);
  const spot = placementSpotLabel({
    cols: config.cols,
    rows: config.rows,
    side: placement.side,
    anchorCol: placement.anchorCol,
    anchorRow: placement.anchorRow,
    cellSpan: placement.product.cellSpan,
    part: placement.occupancies[0]?.part === "TOP" || placement.occupancies[0]?.part === "BOTTOM" ? placement.occupancies[0].part : "FULL",
  });
  const brand = placement.advertiser.brandProfile ? asBrand(placement.advertiser.brandProfile) : emptyBrand();
  const form = placement.onboarding;
  const progress = {
    depositPaid: placement.depositPaid,
    onboarding: form?.status === "SUBMITTED" ? "submitted" as const : form ? "draft" as const : "missing" as const,
    creativeReady: Boolean(placement.creative),
    approved: placement.creative?.approvedVariant != null,
    paidInFull: paidInFull(placement),
    socialSent: placement.socialPackage?.status === "SENT",
  };
  return (
    <div>
      <h1 className="font-serif text-4xl">{placement.advertiser.businessName}</h1>
      <p className="mt-2 text-sm text-[#5c564e]">{placement.issue.market.name} · {monthName(placement.issue.year, placement.issue.month)} · {placement.product.name} · spot {spot}</p>
      <div className="mt-4"><PipelineSteps input={progress} /></div>
      <section className="mt-6 rounded-2xl bg-white p-4">
        <h2 className="font-serif text-2xl">Onboarding</h2>
        {form ? (
          <dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">
            {[
              ["Business", form.businessName],
              ["Legal name", form.legalName],
              ["Contact", form.contactName],
              ["Email", form.email],
              ["Phone", form.phone],
              ["Address", form.address],
              ["Website", form.website],
              ["Facebook", form.facebookUrl],
              ["Instagram", form.instagramUrl],
              ["TikTok", form.tiktokUrl],
              ["LinkedIn", form.linkedinUrl],
              ["Offer", form.offer],
              ["Status", form.status],
            ].map(([label, value]) => (
              <div key={label}><dt className="text-xs uppercase text-[#5c564e]">{label}</dt><dd>{value || "—"}</dd></div>
            ))}
          </dl>
        ) : <p className="mt-2 text-sm">Waiting for the deposit to open the form.</p>}
      </section>
      {placement.creative ? (
        <section className="mt-6">
          <h2 className="font-serif text-2xl">Three versions</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {[0, 1, 2, ...(placement.creative.palette && typeof placement.creative.palette === "object" && !Array.isArray(placement.creative.palette) && "ownAd" in placement.creative.palette ? [3] : [])].map((variant) => (
              <figure key={variant} className="rounded-xl bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/creative/${placement.creative?.id}/file?variant=${variant}`} alt={`Version ${variant + 1}`} className="w-full" />
                <figcaption className="mt-2 text-sm">{variant === 3 ? "Advertiser upload" : `Version ${variant + 1}`}{placement.creative?.approvedVariant === variant ? " · placed" : ""}</figcaption>
                <form action={approveAdAction}>
                  <input type="hidden" name="placementId" value={placement.id} />
                  <input type="hidden" name="variant" value={variant} />
                  <button className="text-sm font-semibold" type="submit">Place this one</button>
                </form>
              </figure>
            ))}
          </div>
          <div className="mt-4 max-w-xl">
            <SimpleForm action={reviseAdAction} submit="Regenerate from this note">
              <input type="hidden" name="placementId" value={placement.id} />
              <Textarea name="note" required placeholder="Admin override for the next three versions" />
            </SimpleForm>
          </div>
          <ol className="mt-4 grid gap-2">
            {placement.creative.revisions.map((revision) => (
              <li key={revision.id} className="rounded-xl bg-white p-3 text-sm"><span className="font-semibold">{revision.author}</span> · {revision.note}</li>
            ))}
          </ol>
        </section>
      ) : null}
      <section className="mt-6 rounded-2xl bg-white p-4">
        <h2 className="font-serif text-2xl">Brand profile</h2>
        <p className="mt-1 text-sm text-[#5c564e]">{brand.adminOverride ? "An admin override is on. It wins over what the advertiser approves." : "This updates when they approve a version or ask for an edit."}</p>
        <form action={saveBrandAction} className="mt-4 grid gap-3">
          <input type="hidden" name="advertiserId" value={placement.advertiserId} />
          <input type="hidden" name="placementId" value={placement.id} />
          <div><Label htmlFor="colors">Colors</Label><Input id="colors" name="colors" defaultValue={brand.colors.join(", ")} className="mt-1" /></div>
          <div><Label htmlFor="tone">Tone</Label><Input id="tone" name="tone" defaultValue={brand.tone} className="mt-1" /></div>
          <div><Label htmlFor="layout">Layout</Label><Input id="layout" name="layout" defaultValue={brand.layout} className="mt-1" /></div>
          <div><Label htmlFor="imagery">Imagery</Label><Input id="imagery" name="imagery" defaultValue={brand.imagery} className="mt-1" /></div>
          <div><Label htmlFor="offerStyle">Offer style</Label><Input id="offerStyle" name="offerStyle" defaultValue={brand.offerStyle} className="mt-1" /></div>
          <div><Label htmlFor="notes">Notes</Label><Textarea id="notes" name="notes" defaultValue={brand.notes} className="mt-1" /></div>
          <button className="justify-self-start rounded-full bg-[#1c1915] px-4 py-2 text-sm font-semibold text-white" type="submit">Save override</button>
        </form>
      </section>
      <section className="mt-6 rounded-2xl bg-white p-4">
        <h2 className="font-serif text-2xl">Social</h2>
        <p className="mt-2 text-sm">{placement.socialPackage?.status || "Not started"}{placement.socialPackage?.error ? ` · ${placement.socialPackage.error}` : ""}</p>
        {placement.socialPackage?.schedule ? <pre className="mt-3 whitespace-pre-wrap text-sm">{placement.socialPackage.schedule}</pre> : null}
        <form action={retrySocialAction} className="mt-3">
          <input type="hidden" name="placementId" value={placement.id} />
          <button className="text-sm font-semibold" type="submit">Retry social package</button>
        </form>
      </section>
    </div>
  );
}
