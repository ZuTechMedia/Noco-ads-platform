import Link from "next/link";
import { redirect } from "next/navigation";
import { declineRenewalAction } from "@/app/actions/portal";
import { balanceAction } from "@/app/actions/public";
import { currentSession } from "@/lib/auth/guards";
import { loadAdvertiserPlacements } from "@/lib/booking/service";
import { effectiveIssueStatus } from "@/lib/catalog";
import { withTenant } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/format";
import { paidInFull } from "@/lib/pipeline/stages";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Your profile" };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// A year of monthly ads plus one, so a seasonal ad from last year is still there.
const PREVIOUS_LIMIT = 13;

type Placement = Awaited<ReturnType<typeof loadAdvertiserPlacements>>[number];

function byIssue(a: Placement, b: Placement) {
  return a.issue.year * 12 + a.issue.month - (b.issue.year * 12 + b.issue.month);
}

/** Upcoming ads (oldest first) and the newest PREVIOUS_LIMIT ads that have already mailed. */
function splitPlacements(items: Placement[]) {
  const now = Date.now();
  const sent = (item: Placement) => item.issue.status === "MAILED" || new Date(item.issue.dropDate).getTime() < now;
  return {
    planned: items.filter((item) => !sent(item)).sort(byIssue),
    previous: items.filter(sent).sort((a, b) => byIssue(b, a)).slice(0, PREVIOUS_LIMIT),
  };
}

function issueLabel(placement: Placement) {
  return `${MONTHS[placement.issue.month - 1] ?? placement.issue.month} ${placement.issue.year}`;
}

function AdThumb({ placement }: { placement: Placement }) {
  const creative = placement.creative;
  if (!creative || creative.approvedVariant == null) {
    return <div className="flex aspect-[3/4] w-24 items-center justify-center rounded-lg bg-[var(--paper)] text-xs text-muted">No ad yet</div>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/api/creative/${creative.id}/file?variant=${creative.approvedVariant}`} alt={`${placement.advertiser.businessName} ad`} className="w-24 rounded-lg bg-[var(--paper)]" />
  );
}

function NextStep({ placement }: { placement: Placement }) {
  const button = "inline-block rounded-full bg-[var(--button)] px-4 py-2 text-sm font-semibold text-[var(--button-ink)]";
  const open = effectiveIssueStatus(placement.issue) === "OPEN";
  if (!placement.depositPaid) {
    const deposit = placement.payments.find((payment) => payment.kind === "DEPOSIT" && payment.status === "PENDING");
    return deposit ? <Link className={button} href={`/pay/${deposit.id}`}>Pay the $50 deposit</Link> : <span className="text-sm">Waiting for the deposit.</span>;
  }
  if (placement.onboarding?.status !== "SUBMITTED") {
    return open ? <Link className={button} href={`/portal/onboarding?placement=${placement.id}`}>Add your ad details</Link> : <span className="text-sm">Details are locked for print. Call the desk.</span>;
  }
  if (placement.creative?.approvedVariant == null) {
    return open ? <Link className={button} href={`/portal/creative?placement=${placement.id}`}>Choose your ad</Link> : <span className="text-sm">Ad is locked for print. Call the desk.</span>;
  }
  if (!paidInFull(placement)) {
    return open ? (
      <form action={balanceAction}>
        <input type="hidden" name="placementId" value={placement.id} />
        <button className={button} type="submit">Pay the {formatMoney(Math.max(0, placement.priceCents - placement.depositCents))} balance</button>
      </form>
    ) : <span className="text-sm">Balance due. Call the desk.</span>;
  }
  return <span className="text-sm font-semibold">Ready for print</span>;
}

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [session, site, query] = await Promise.all([currentSession(), getSite(), searchParams]);
  if (!session || site.type === "unknown") redirect("/portal/login");
  const all = (await loadAdvertiserPlacements(site.tenant.id, session.sub)).filter((item) => item.advertiser.userId === session.sub);
  const live = all.filter((item) => item.status !== "RELEASED");
  const { planned, previous } = splitPlacements(live);
  const latest = [...all].sort((a, b) => byIssue(b, a))[0]?.advertiser;
  const advertiserIds = all.map((item) => item.advertiserId);
  const holds = advertiserIds.length
    ? await withTenant(site.tenant.id, (tx) =>
        tx.categoryRenewal.findMany({ where: { tenantId: site.tenant.id, advertiserId: { in: advertiserIds }, status: "HELD" }, include: { issue: true }, orderBy: { deadline: "asc" } }),
      )
    : [];
  const bookHref = site.type === "market" ? `/book/${site.market.slug}` : "/availability";
  const card = "rounded-2xl bg-white p-5";

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-serif text-4xl">Your profile</h1>
        <Link className="rounded-full bg-[var(--button)] px-5 py-3 text-sm font-semibold text-[var(--button-ink)]" href={bookHref}>Book a new ad</Link>
      </div>
      {query.error ? <p role="alert" className="text-sm text-red-800">{query.error}</p> : null}

      <div className="grid gap-6 md:grid-cols-2">
        <section className={card}>
          <h2 className="font-serif text-2xl">You</h2>
          <dl className="mt-3 grid gap-1 text-sm">
            <div><dt className="inline text-muted">Name: </dt><dd className="inline">{session.name || latest?.contactName || "Not set"}</dd></div>
            <div><dt className="inline text-muted">Email: </dt><dd className="inline">{session.email}</dd></div>
          </dl>
        </section>
        <section className={card}>
          <h2 className="font-serif text-2xl">Business</h2>
          {latest ? (
            <dl className="mt-3 grid gap-1 text-sm">
              <div><dt className="inline text-muted">Business: </dt><dd className="inline">{latest.businessName}</dd></div>
              <div><dt className="inline text-muted">Phone: </dt><dd className="inline">{latest.phone || "Not set"}</dd></div>
              <div><dt className="inline text-muted">Website: </dt><dd className="inline">{latest.website || "Not set"}</dd></div>
              <div><dt className="inline text-muted">Address: </dt><dd className="inline">{latest.address || "Not set"}</dd></div>
              <p className="mt-2 text-xs text-muted">These fill in automatically the next time you book. Update them on your next ad&apos;s details.</p>
            </dl>
          ) : (
            <p className="mt-3 text-sm">Your business details are saved when you book your first ad.</p>
          )}
        </section>
      </div>

      <section className={card}>
        <h2 className="font-serif text-2xl">Planned and reserved ads</h2>
        {planned.length ? (
          <ul className="mt-4 grid gap-4">
            {planned.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-4 first:border-0 first:pt-0">
                <AdThumb placement={item} />
                <div className="min-w-48 flex-1 text-sm">
                  <p className="font-semibold">{item.issue.market.name} · {issueLabel(item)}</p>
                  <p>{item.product.name} · {item.categories.map((entry) => entry.category.name).join(", ")}</p>
                  <p className="text-muted">Mails {formatDateTime(item.issue.dropDate)}</p>
                </div>
                <NextStep placement={item} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm">No ads booked yet. <Link className="font-semibold text-[var(--brand)]" href={bookHref}>Book your first ad</Link>.</p>
        )}
        {holds.length ? (
          <ul className="mt-4 grid gap-2 border-t border-[var(--line)] pt-4 text-sm">
            {holds.map((hold) => (
              <li key={hold.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>Your category is held for {MONTHS[hold.issue.month - 1]} until {formatDateTime(hold.deadline)}. Book again before then to keep it.</span>
                <form action={declineRenewalAction}><input type="hidden" name="id" value={hold.id} /><button className="underline" type="submit">Release it</button></form>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className={card}>
        <h2 className="font-serif text-2xl">Previous ads</h2>
        {previous.length ? (
          <>
            <p className="mt-1 text-sm text-muted">Your last {PREVIOUS_LIMIT} at most. When you book again you can run any of these as-is.</p>
            <ul className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              {previous.map((item) => (
                <li key={item.id} className="grid gap-1 text-sm">
                  <AdThumb placement={item} />
                  <span className="font-semibold">{item.issue.market.name}</span>
                  <span className="text-muted">{issueLabel(item)} · {item.product.name}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-3 text-sm">Ads you have run will show here.</p>
        )}
      </section>
    </div>
  );
}
