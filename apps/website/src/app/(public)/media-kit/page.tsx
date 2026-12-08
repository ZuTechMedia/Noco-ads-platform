import { PrintButton } from "@/components/print-button";
import { loadBoard } from "@/lib/booking/service";
import { explainGeometry, parseSlotConfig } from "@/lib/layout/geometry";
import { formatInches, telHref } from "@/lib/format";
import { EDDM_ADDRESS, EDDM_INDICIA_LINES } from "@/lib/print/indicia";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Media kit" };

export default async function MediaKitPage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const board = await loadBoard(site.tenant.id);
  const market = site.type === "market" ? board.markets.find((item) => item.id === site.market.id) : board.markets.find((item) => item.status === "ACTIVE");
  if (!market) return null;
  const config = parseSlotConfig(market.slotConfig);
  const geometry = explainGeometry(config);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="print-sheet rounded-2xl border border-[var(--line)] bg-white p-6">
        <p className="text-xs tracking-[0.18em] uppercase text-muted">Printable spec · {market.name}</p>
        <h1 className="mt-2 font-serif text-4xl">Postcard spec sheet</h1>
        <p className="mt-3 text-sm text-muted">{geometry.orientation}</p>
        <dl className="mt-6 grid gap-3 text-sm">
          <Row term="Trim" value={`${formatInches(config.postcardWidthIn)} × ${formatInches(config.postcardHeightIn)} landscape`} />
          <Row term="Bleed" value={`${formatInches(config.bleedIn)} outside the trim`} />
          <Row term="Grid" value={`${config.cols} columns × ${config.rows} rows of standard cells`} />
          <Row term="Standard" value={`${formatInches(geometry.standard.widthIn)} wide × ${formatInches(geometry.standard.heightIn)} tall`} />
          <Row term="Half" value={geometry.halfFormula} />
          <Row term="Double" value={geometry.formula} />
          <Row term="Header band" value={`${formatInches(config.headerHeightIn)} for the brand on the front and the indicia on the back`} />
          <Row term="Resolution" value="300 DPI for the advertiser mockups" />
          <Row term="Households" value={`${market.householdCount.toLocaleString("en-US")}. ${market.householdNote}`} />
          <Row term="ZIPs" value={market.zips.join(", ")} />
          <Row term="Spot numbers" value="Front row 1 is 1-4, row 2 is 5-8. Back row 1 is 9-12, row 2 is 13-16. Halves are A (top) and B (bottom), like 4-A. Doubles are same-row pairs only, like 2-3." />
          <Row term="Advertising desk" value={[site.tenant.contactPhone, site.tenant.contactEmail].filter(Boolean).join(" · ")} />
        </dl>
        {site.tenant.contactPhone || site.tenant.contactEmail ? (
          <p className="mt-4 text-sm">
            {site.tenant.contactPhone ? <a href={telHref(site.tenant.contactPhone)}>{site.tenant.contactPhone}</a> : null}
            {site.tenant.contactPhone && site.tenant.contactEmail ? " · " : null}
            {site.tenant.contactEmail ? <a href={`mailto:${site.tenant.contactEmail}`}>{site.tenant.contactEmail}</a> : null}
          </p>
        ) : null}
        <h2 className="mt-8 font-serif text-2xl">Back-of-card indicia</h2>
        <pre className="mt-3 border border-[var(--ink)] p-3 text-sm leading-tight">{EDDM_INDICIA_LINES.join("\n")}</pre>
        <p className="mt-2 font-semibold">{EDDM_ADDRESS}</p>
        <p className="mt-2 text-sm text-muted">This is the EDDM Retail form. Do not add a permit number or a MID.</p>
        <p className="mt-4 text-sm text-muted">Internal ads do not bleed into a neighbor. The downloaded mockup includes 0.125 in of bleed for the outer edge. On the shared card, art is placed at the trim size so the gutter stays clean. A double includes the gutter inside its trim.</p>
      </div>
      <PrintButton />
    </div>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="grid gap-1 border-b border-[var(--line)] py-2 sm:grid-cols-[8rem_1fr]">
      <dt className="font-semibold">{term}</dt>
      <dd>{value}</dd>
    </div>
  );
}
