import Link from "next/link";
import { approveAdAction, reuseAdAction, reviseAdAction, uploadOwnAdAction } from "@/app/actions/pipeline";
import { SimpleForm } from "@/components/forms";
import { ShrinkImages } from "@/components/shrink-images";
import { PipelineSteps } from "@/components/pipeline-steps";
import { Textarea } from "@/components/ui/textarea";
import { currentSession } from "@/lib/auth/guards";
import { loadAdvertiserPlacements } from "@/lib/booking/service";
import { effectiveIssueStatus } from "@/lib/catalog";
import { formatInches } from "@/lib/format";
import { paidInFull } from "@/lib/pipeline/stages";
import { getSite } from "@/lib/tenancy/get-site";
import { redirect } from "next/navigation";

export const metadata = { title: "Choose an ad" };

export default async function CreativePage({ searchParams }: { searchParams: Promise<{ placement?: string; approved?: string; locked?: string; revised?: string; uploaded?: string; reuse?: string }> }) {
  const [session, site, query] = await Promise.all([currentSession(), getSite(), searchParams]);
  if (!session || site.type === "unknown") redirect("/portal/login");
  const placements = await loadAdvertiserPlacements(site.tenant.id, session.sub);
  const placement = placements.find((item) => item.id === query.placement) ?? placements[0];
  if (!placement) return <p>Reserve a category before the ads can be made.</p>;
  const progress = {
    depositPaid: placement.depositPaid,
    onboarding: placement.onboarding?.status === "SUBMITTED" ? "submitted" as const : placement.onboarding ? "draft" as const : "missing" as const,
    creativeReady: Boolean(placement.creative),
    approved: placement.creative?.approvedVariant != null,
    paidInFull: paidInFull(placement),
    socialSent: placement.socialPackage?.status === "SENT",
  };
  const locked = effectiveIssueStatus(placement.issue) !== "OPEN";
  // Up to 13 earlier approved ads (a year plus one, for seasonal offers).
  const previousAds = placements
    .filter((item) => item.id !== placement.id && item.creative?.approvedVariant != null)
    .sort((a, b) => b.issue.year * 12 + b.issue.month - (a.issue.year * 12 + a.issue.month))
    .slice(0, 13);
  return (
    <div>
      <h1 className="font-serif text-4xl">Choose an ad</h1>
      <p className="mt-2 text-sm text-[#5c564e]">{placement.issue.market.name} · {placement.product.name} · {formatInches(placement.product.widthIn)} × {formatInches(placement.product.heightIn)} at 300 DPI, with the bleed the printer needs.</p>
      <div className="mt-4"><PipelineSteps input={progress} /></div>
      {query.approved ? <p className="mt-4 text-sm" role="status">That version is on the postcard and the print proof.</p> : null}
      {query.revised ? <p className="mt-4 text-sm" role="status">The note is on the revision list, and three updated versions are ready.</p> : null}
      {query.uploaded ? <p className="mt-4 text-sm" role="status">Your ad is fitted to the slot. Read the notes, then place it if it looks right.</p> : null}
      {query.locked || locked ? <p className="mt-4 text-sm">This issue is locked for print.</p> : null}
      {!placement.depositPaid ? <p className="mt-6">Pay the deposit before the ads are made.</p> : null}
      {placement.depositPaid && placement.onboarding?.status !== "SUBMITTED" ? (
        <p className="mt-6">Submit onboarding first. <Link className="font-semibold text-[var(--brand)]" href={`/portal/onboarding?placement=${placement.id}`}>Open the form</Link></p>
      ) : null}
      {placement.onboarding?.status === "SUBMITTED" && !locked && previousAds.length ? (
        <section className="mt-8 rounded-2xl bg-white p-5">
          <h2 className="font-serif text-2xl">Run a previous ad again</h2>
          <p className="mt-1 text-sm text-[#5c564e]">Pick an ad you ran before. It is fitted to this slot, and you approve it like any other version.</p>
          {query.reuse === "failed" ? <p role="alert" className="mt-2 text-sm text-red-800">That ad could not be reused. Choose another or use one of the new versions.</p> : null}
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            {previousAds.map((item) => (
              <form key={item.id} action={reuseAdAction} className="grid gap-2 text-sm">
                <input type="hidden" name="placementId" value={placement.id} />
                <input type="hidden" name="fromPlacementId" value={item.id} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/creative/${item.creative!.id}/file?variant=${item.creative!.approvedVariant}`} alt={`Ad from ${item.issue.month}/${item.issue.year}`} className="w-full bg-[var(--paper)]" />
                <span>{item.issue.market.name} · {item.issue.month}/{item.issue.year}</span>
                <button type="submit" className="rounded-full border border-[var(--line)] px-3 py-1">Use this ad</button>
              </form>
            ))}
          </div>
        </section>
      ) : null}
      {placement.onboarding?.status === "SUBMITTED" && !locked ? <OwnAdForm placementId={placement.id} palette={placement.creative?.palette} creativeId={placement.creative?.id} approved={placement.creative?.approvedVariant === 3} /> : null}
      {placement.creative ? (
        <>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((variant) => (
              <figure key={variant} className="rounded-xl bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/creative/${placement.creative?.id}/file?variant=${variant}`} alt={`Ad version ${variant + 1}`} className="w-full bg-[var(--paper)]" />
                <figcaption className="mt-2 text-sm">Version {variant + 1}{placement.creative?.approvedVariant === variant ? " · on the postcard" : ""}</figcaption>
                <form action={approveAdAction} className="mt-2">
                  <input type="hidden" name="placementId" value={placement.id} />
                  <input type="hidden" name="variant" value={variant} />
                  <button className="text-sm font-semibold text-[var(--brand)]" type="submit">Use this one</button>
                </form>
              </figure>
            ))}
          </div>
          <div className="mt-8 max-w-xl">
            <h2 className="font-serif text-2xl">Ask for an edit</h2>
            {placement.creative.revisions.filter((revision) => revision.variant == null && revision.author === "ADVERTISER").length >= 3 ? (
              <p className="mt-2 text-sm">Three online revision rounds are used. Chuck can still change the ad from the pipeline.</p>
            ) : (
              <SimpleForm action={reviseAdAction} submit="Send revision">
                <input type="hidden" name="placementId" value={placement.id} />
                <Textarea name="note" required placeholder="What should change?" />
              </SimpleForm>
            )}
            {placement.creative.revisions.length ? (
              <ol className="mt-4 grid gap-2">
                {placement.creative.revisions.map((revision) => (
                  <li key={revision.id} className="rounded-xl bg-white p-3 text-sm">
                    <span className="font-semibold">{revision.author}</span> · {revision.note}
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        </>
      ) : placement.onboarding?.status === "SUBMITTED" ? <p className="mt-6">The three versions are still being prepared. Refresh in a moment.</p> : null}
    </div>
  );
}

function OwnAdForm({ placementId, palette, creativeId, approved }: { placementId: string; palette: unknown; creativeId?: string; approved: boolean }) {
  const review = palette && typeof palette === "object" && !Array.isArray(palette) ? (palette as { ownAd?: { suggestions?: string[] } }).ownAd : undefined;
  return (
    <section className="mt-8 max-w-xl rounded-2xl bg-white p-5">
      <h2 className="font-serif text-2xl">Use your own ad</h2>
      <p className="mt-1 text-sm text-[#5c564e]">Upload a finished ad if you do not want one of the three versions. It is fitted to the slot, and the notes say if the file will print soft or needs room around it.</p>
      <SimpleForm action={uploadOwnAdAction} submit="Check and fit this ad">
        <input type="hidden" name="placementId" value={placementId} />
        <input name="ownAd" type="file" accept="image/png,image/jpeg,image/webp" required />
        <ShrinkImages />
      </SimpleForm>
      {review?.suggestions?.length && creativeId ? (
        <div className="mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/creative/${creativeId}/file?variant=3`} alt="Your fitted ad" className="w-full max-w-xs bg-[var(--paper)]" />
          <ul className="mt-3 grid gap-2 text-sm">
            {review.suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}
          </ul>
          <form action={approveAdAction} className="mt-3">
            <input type="hidden" name="placementId" value={placementId} />
            <input type="hidden" name="variant" value="3" />
            <button className="text-sm font-semibold text-[var(--brand)]" type="submit">{approved ? "Your ad is on the postcard" : "Place my ad"}</button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
