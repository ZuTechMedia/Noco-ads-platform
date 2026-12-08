import { telHref } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Privacy Policy" };

export default async function PrivacyPage() {
  const site = await getSite();
  const phone = site.type === "unknown" ? "" : site.tenant.contactPhone;
  const email = site.type === "unknown" ? "" : site.tenant.contactEmail;
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 py-12">
      <p className="rounded-xl border border-[var(--brand)] bg-white p-4 text-sm text-ink">Draft for attorney review. This is not legal advice and it is not a final privacy policy.</p>
      <h1 className="mt-6 font-serif text-5xl">Privacy Policy</h1>
      <p>The company that runs this site collects only what it needs to sell, print, and report on postcard ads.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Contact and business details you type into a form.</li>
        <li>Payment status from Stripe. Card numbers stay with Stripe.</li>
        <li>Advertiser artwork you upload.</li>
        <li>First-party events: QR scans, page views, and taps on call, website, and directions. We do not store your IP address or a device fingerprint, and we do not use a third-party analytics pixel.</li>
        <li>A sign-in cookie after you use a magic link, and, on a local preview, a cookie that remembers which domain you are viewing.</li>
      </ul>
      <h2>What the public can see</h2>
      <p>The availability board shows whether a category is open, held, or filled. It does not show the advertiser&apos;s email or the name of the person who bought it. A paid ad can show the business name, the public phone, the website, and the offer, because that is the advertisement.</p>
      <h2>How long</h2>
      <p>Lead notes, invoices, and artwork are kept for the company&apos;s bookkeeping and for reprint questions. You can ask for a correction through the contact form.</p>
      <h2>Sharing</h2>
      <p>We share data with the printer as artwork, with the email provider when a message is sent, and with Stripe when you pay. We do not sell personal information.</p>
      <h2>Contact</h2>
      <p>
        Ask for a correction or a copy of what we hold through the contact form, or reach the advertising desk
        {phone ? <> at <a href={telHref(phone)}>{phone}</a></> : null}
        {email ? <> or <a href={`mailto:${email}`}>{email}</a></> : null}.
      </p>
    </article>
  );
}
