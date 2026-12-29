import Link from "next/link";
import { HubHome } from "@/components/hub-home";
import { ConsumerOffers } from "@/components/consumer-offers";
import { Postcard } from "@/components/postcard-view";
import { currentSession } from "@/lib/auth/guards";
import { loadBoard } from "@/lib/booking/service";
import { consumerCardUrl, consumerIssue } from "@/lib/consumer/card";
import { monthName } from "@/lib/format";
import { devPreview, getSite } from "@/lib/tenancy/get-site";
import { crossSiteHref } from "@/lib/tenancy/urls";
import { facesFor, showDemoAdvertisers } from "@/lib/view/selectors";

export default async function HomePage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const [board, dev, session] = await Promise.all([loadBoard(site.tenant.id), devPreview(), currentSession()]);
  const signedIn = Boolean(session && session.tenantId === site.tenant.id);
  if (site.type === "hub") {
    const sample = board.markets.find((market) => market.status === "ACTIVE");
    const standard = sample?.products.find((product) => product.key === "standard");
    return (
      <HubHome
        tenant={site.tenant}
        markets={site.tenant.markets}
        dev={dev}
        standardPrice={standard?.priceCents ?? 60000}
        categoryCount={board.categories.length}
        signedIn={signedIn}
      />
    );
  }
  const marketRow = board.markets.find((market) => market.id === site.market.id);
  const backdrop = marketRow?.backdropUrl ?? "";
  const backdropCredit = backdrop ? marketRow?.backdropCredit ?? "" : "";
  const issues = board.issues.filter((issue) => issue.marketId === site.market.id);
  const current = consumerIssue(issues);
  const face = current ? facesFor(board, site.market.id, current.id, { consumer: true }) : null;
  const ads = (current?.placements ?? [])
    .filter((placement) => placement.depositPaid || placement.status === "PAID")
    .filter((placement) => placement.advertiser && placement.advertiser.status === "ACTIVE" && (!placement.advertiser.isDemo || showDemoAdvertisers()))
    .filter((placement) => placement.trackingLink)
    .map((placement) => ({
      id: placement.id,
      code: placement.trackingLink?.code || "",
      businessName: placement.advertiser?.businessName || "",
      offer: placement.advertiser?.offer || "",
      phone: placement.advertiser?.callTrackingNumber || placement.advertiser?.phone || "",
      website: placement.advertiser?.website || "",
      category: placement.categories.map((item) => item.category.name).join(" · "),
    }));
  const cardUrl = site.market.domain ? consumerCardUrl(site.market.domain) : "";
  return (
    <div className="relative isolate">
      {backdrop ? <MarketBackdrop url={backdrop} /> : null}
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-10">
      <header>
        <p className="text-xs tracking-[0.18em] uppercase text-muted">{site.market.city} · this month&apos;s card</p>
        <h1 className="mt-2 font-serif text-5xl md:text-6xl">{site.market.name}</h1>
        {current ? <p className="mt-3 max-w-2xl text-lg">{monthName(current.year, current.month)}. Scan the code on the postcard, or use the offers below.</p> : null}
        {cardUrl ? <p className="mt-2 text-sm text-muted">The card QR opens {cardUrl}</p> : null}
      </header>
      {current && face ? (
        <Postcard config={face.config} title={site.market.name} monthLabel={monthName(current.year, current.month)} front={face.front} back={face.back} cardQr />
      ) : (
        <p>The next postcard is not on the press yet.</p>
      )}
      <ConsumerOffers ads={ads} />
      <p className="text-sm">
        <Link className="font-semibold text-[var(--brand)]" href={crossSiteHref(dev, site.tenant.hubDomain, `/book/${site.market.slug}`)}>
          Businesses: reserve a category on {site.tenant.name}
        </Link>
      </p>
      {backdropCredit ? <p className="text-xs text-muted">Background {backdropCredit.charAt(0).toLowerCase() + backdropCredit.slice(1)}</p> : null}
    </div>
    </div>
  );
}

/** A local photo behind the top of the market page, washed with the paper color so text stays readable. */
function MarketBackdrop({ url }: { url: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[60rem] overflow-hidden">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${url}")` }} />
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(to bottom, color-mix(in srgb, var(--paper) 74%, transparent) 0%, color-mix(in srgb, var(--paper) 80%, transparent) 30%, color-mix(in srgb, var(--paper) 82%, transparent) 60%, var(--paper) 100%)" }}
      />
    </div>
  );
}
