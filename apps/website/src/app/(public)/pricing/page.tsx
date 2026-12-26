import Link from "next/link";
import { PricingAccount } from "@/components/pricing-account";
import { currentSession } from "@/lib/auth/guards";
import { loadBoard } from "@/lib/booking/service";
import { formatInches, formatMoney } from "@/lib/format";
import { balanceDueCents } from "@/lib/payments/state";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Pricing" };

export default async function PricingPage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const session = await currentSession();
  const signedIn = Boolean(session && session.tenantId === site.tenant.id);
  const board = await loadBoard(site.tenant.id);
  const markets = (site.type === "market" ? board.markets.filter((market) => market.id === site.market.id) : board.markets.filter((market) => market.status === "ACTIVE"));
  const deposit = board.tenant?.depositCents ?? site.tenant.depositCents;
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-serif text-5xl">Pricing</h1>
      <p className="mt-3 max-w-2xl text-muted">Prices, sizes, and how many categories a size holds are stored on each market. The deposit is {formatMoney(deposit)}. The balance is the size price minus that deposit.</p>
      <div className="mt-8 grid gap-6">
        {markets.map((market) => (
          <section key={market.id}>
            <h2 className="font-serif text-3xl">{market.name}</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {market.products.map((product) => (
                <article key={product.id} className="rounded-2xl border border-[var(--line)] bg-white p-5">
                  <h3 className="font-serif text-2xl">{product.name}</h3>
                  <p className="mt-2 font-serif text-4xl">{formatMoney(product.priceCents)}<span className="text-base text-muted"> / month</span></p>
                  <p className="mt-2 text-sm">{formatInches(product.widthIn)} × {formatInches(product.heightIn)}</p>
                  <p className="text-sm">Exclusive in {product.categoryCount} categor{product.categoryCount === 1 ? "y" : "ies"}</p>
                  <p className="mt-3 text-sm text-muted">Deposit {formatMoney(deposit)} · balance {formatMoney(balanceDueCents(product.priceCents, deposit))}</p>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
      {signedIn ? (
        <p className="mt-8"><Link className="font-semibold text-[var(--brand)]" href="/availability">Check category availability</Link></p>
      ) : (
        <PricingAccount />
      )}
      <p className="mt-8 max-w-2xl text-sm text-muted">The deposit is not refundable. It is credited to the first month, so the balance and the first subscription charge are the size price minus the deposit. Every later month is the full size price. A double uses two spots in the same row, such as 2-3, and never crosses a row.</p>
    </div>
  );
}
