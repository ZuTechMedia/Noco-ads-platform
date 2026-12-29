import { withTenant } from "@/lib/db";
import { redirect } from "next/navigation";
import { requestCategoryAction, reserveAction } from "@/app/actions/public";
import { ReserveForm, SimpleForm } from "@/components/forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { currentSession } from "@/lib/auth/guards";
import { loadBoard } from "@/lib/booking/service";
import { effectiveIssueStatus } from "@/lib/catalog";
import { formatInches, formatMoney, monthName, telHref } from "@/lib/format";
import { devPreview, getSite } from "@/lib/tenancy/get-site";
import { crossSiteHref } from "@/lib/tenancy/urls";
import { categoryRows, facesFor } from "@/lib/view/selectors";

export const metadata = { title: "Reserve a category" };

export default async function BookMarketPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ waitlist?: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const { slug } = await params;
  const dev = await devPreview();
  if (site.type === "market") redirect(crossSiteHref(dev, site.tenant.hubDomain, `/book/${slug}`));
  const market = site.tenant.markets.find((item) => item.slug === slug && item.status === "ACTIVE");
  if (!market) redirect("/reserve");
  const waitlist = (await searchParams).waitlist === "1";
  const session = await currentSession();
  const board = await loadBoard(site.tenant.id);
  // A returning advertiser starts from the details they used last time.
  const saved = session?.role === "ADVERTISER"
    ? await withTenant(site.tenant.id, (tx) =>
        tx.advertiser.findFirst({
          where: { tenantId: site.tenant.id, userId: session.sub },
          orderBy: { createdAt: "desc" },
          select: { businessName: true, contactName: true, phone: true, website: true, address: true, offer: true },
        }),
      )
    : null;
  const issues = board.issues.filter((issue) => issue.marketId === market.id && effectiveIssueStatus(issue) === "OPEN");
  const products = board.markets.find((item) => item.id === market.id)?.products ?? [];
  const deposit = formatMoney(board.tenant?.depositCents ?? site.tenant.depositCents);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-xs tracking-[0.16em] uppercase text-muted">{site.tenant.name}</p>
      <h1 className="mt-2 font-serif text-5xl">Reserve in {market.name}</h1>
      <p className="mt-3 text-muted">This booking page is for advertisers. The {deposit} deposit is not refundable. It holds the category and the specific spot, half (A/B), or same-row pair, and it is credited toward the first month.</p>
      <p className="mt-2 text-sm">
        The public card stays on {market.domain ? <a href={crossSiteHref(dev, market.domain)}>{market.domain}</a> : market.name}.
        {" "}Questions: {site.tenant.contactPhone ? <a href={telHref(site.tenant.contactPhone)}>{site.tenant.contactPhone}</a> : null}
        {site.tenant.contactPhone && site.tenant.contactEmail ? " · " : null}
        {site.tenant.contactEmail ? <a href={`mailto:${site.tenant.contactEmail}`}>{site.tenant.contactEmail}</a> : null}
      </p>
      {waitlist ? <p role="status" className="mt-4 rounded-xl bg-white p-4">That category or size is taken. You are on the waitlist.</p> : null}
      <div className="mt-8">
        <ReserveForm
          action={reserveAction}
          depositLabel={deposit}
          marketId={market.id}
          marketSlug={market.slug}
          email={session?.role === "ADVERTISER" ? session.email : ""}
          saved={saved ?? undefined}
          issues={issues.map((issue) => {
            const face = facesFor(board, market.id, issue.id);
            return {
              id: issue.id,
              label: monthName(issue.year, issue.month),
              products: products.map((product) => ({
                key: product.key,
                name: product.name,
                price: formatMoney(product.priceCents),
                categories: product.categoryCount,
                width: formatInches(product.widthIn),
                height: formatInches(product.heightIn),
                spaces: product.key === "half" ? face?.inventory.half ?? 0 : product.key === "double" ? face?.inventory.double ?? 0 : face?.inventory.standard ?? 0,
              })),
              categories: categoryRows(board, market.id, issue.id, board.conflicts).map((category) => ({
                id: category.id,
                name: category.name,
                groupName: category.groupName,
                ltvScore: category.ltvScore,
                status: category.status,
              })),
            };
          })}
        />
      </div>
      <section className="mt-10 rounded-2xl border border-[var(--line)] bg-white p-5">
        <h2 className="font-serif text-2xl">Request a category that is not listed</h2>
        <p className="mt-2 text-sm text-muted">Admin reviews it before anyone can book it. It does not hold a spot.</p>
        <div className="mt-4">
          <SimpleForm action={requestCategoryAction} submit="Send request">
            <input type="hidden" name="marketId" value={market.id} />
            <div><Label htmlFor="request-business">Business name</Label><Input id="request-business" name="businessName" required className="mt-1" /></div>
            <div><Label htmlFor="request-email">Email</Label><Input id="request-email" name="email" type="email" required className="mt-1" /></div>
            <div><Label htmlFor="request-category">Category</Label><Input id="request-category" name="categoryName" required className="mt-1" /></div>
          </SimpleForm>
        </div>
      </section>
    </div>
  );
}
