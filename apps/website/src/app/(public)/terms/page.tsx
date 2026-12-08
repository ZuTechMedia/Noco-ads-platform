import { telHref } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Terms of Service" };

export default async function TermsPage() {
  const site = await getSite();
  const phone = site.type === "unknown" ? "" : site.tenant.contactPhone;
  const email = site.type === "unknown" ? "" : site.tenant.contactEmail;
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 py-12">
      <p className="rounded-xl border border-[var(--brand)] bg-white p-4 text-sm text-ink">Draft for attorney review. This is not legal advice and it is not a final customer agreement.</p>
      <h1 className="mt-6 font-serif text-5xl">Terms of Service</h1>
      <p>These terms describe how a business buys space on a shared postcard mailed by the regional company that operates this site. The company name, markets, prices, and deposit are the values stored for that tenant.</p>
      <h2>The product</h2>
      <p>Each market mails one postcard in the first week of the month to a planned set of carrier routes. A standard ad fills one cell. A half fills half of one cell. A double fills two side-by-side cells and the gutter between them. Print size is calculated from that market&apos;s layout, not from a fixed number in the page design.</p>
      <h2>Category exclusivity</h2>
      <p>Spots are numbered 1–4 and 5–8 on the front, and 9–12 and 13–16 on the back, left to right. A half is the top (A) or bottom (B) of one spot, labeled like 4-A. A double is two adjoining spots in the same row only, labeled like 2-3. It cannot cross a row or a side, and both spots must be fully open. A standard or half holds one category. A double holds two. While the placement is held or paid, another advertiser cannot buy those categories. An unpaid checkout hold expires. After the deposit is paid, the hold lasts through the print deadline unless you back out.</p>
      <h2>Payment</h2>
      <p>The deposit is a non-refundable hold. It reserves both the category and the specific spot: a full spot, a half labeled A or B, or a same-row pair such as 2-3. If you back out, the company keeps the deposit and the spot opens again. The deposit is credited to the first month, so the balance due before print is the size price minus the deposit. A subscription&apos;s first charge is reduced by that same deposit. Every later month is the full size price.</p>
      <h2>Artwork</h2>
      <p>You approve one mockup. The company may substitute a corrected file if the approved file cannot be printed. Files lock at the print deadline. Changes after that need the company&apos;s written agreement.</p>
      <h2>Results</h2>
      <p>QR scans and on-page actions are counted by this site. Counts are not a promise of sales. There is no third-party ad pixel on the postcard page.</p>
      <h2>Liability</h2>
      <p>The company&apos;s responsibility for a missed mailing or a production error is limited to the amount you paid for that issue. Postal delivery is controlled by USPS.</p>
      <h2>Contact</h2>
      <p>
        {phone ? <a href={telHref(phone)}>{phone}</a> : null}
        {phone && email ? " · " : null}
        {email ? <a href={`mailto:${email}`}>{email}</a> : null}
      </p>
    </article>
  );
}
