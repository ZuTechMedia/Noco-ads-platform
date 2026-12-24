import { currentSession } from "@/lib/auth/guards";
import { loadAdvertiserPlacements } from "@/lib/booking/service";
import { getSite } from "@/lib/tenancy/get-site";
import { redirect } from "next/navigation";

export const metadata = { title: "QR code" };

export default async function QrPage() {
  const [session, site] = await Promise.all([currentSession(), getSite()]);
  if (!session || site.type === "unknown") redirect("/portal/login");
  const placements = await loadAdvertiserPlacements(site.tenant.id, session.sub);
  const placement = placements.find((item) => item.trackingLink) ?? placements[0];
  if (!placement?.trackingLink) return <p>The QR code is created after the deposit is paid.</p>;
  const code = placement.trackingLink.code;
  const domain = placement.issue.market.domain || site.tenant.hubDomain;
  return (
    <div>
      <h1 className="font-serif text-4xl">QR code</h1>
      <p className="mt-2 text-sm text-muted">Print this on the ad. It opens https://{domain}/r/{code}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img data-keep-light alt={`QR code for ${placement.advertiser.businessName}`} src={`/api/qr/${code}?format=png`} className="mt-4 h-56 w-56 bg-white p-2" />
      <div className="mt-4 flex gap-4 text-sm">
        <a className="font-semibold text-[var(--brand)]" href={`/api/qr/${code}?format=svg`}>Download SVG</a>
        <a className="font-semibold text-[var(--brand)]" href={`/api/qr/${code}?format=png`}>Download PNG</a>
        <a className="font-semibold text-[var(--brand)]" href={`/r/${code}`}>Simulate a scan</a>
      </div>
      <form className="mt-6 grid max-w-sm gap-2" action={async (formData) => {
        "use server";
        const { withTenant } = await import("@/lib/db");
        const value = String(formData.get("callTrackingNumber") || "");
        await withTenant(site.tenant.id, (tx) => tx.advertiser.update({ where: { id: placement.advertiserId }, data: { callTrackingNumber: value } }));
      }}>
        <label htmlFor="callTrackingNumber" className="text-sm font-medium">Call-tracking number</label>
        <input id="callTrackingNumber" name="callTrackingNumber" defaultValue={placement.advertiser.callTrackingNumber} className="h-11 rounded-md border border-[var(--line)] px-3" />
        <button className="text-left text-sm font-semibold text-[var(--brand)]" type="submit">Save number</button>
        <p className="text-xs text-muted">If set, the digital postcard calls this number instead of the number printed for customers who already have it.</p>
      </form>
    </div>
  );
}
