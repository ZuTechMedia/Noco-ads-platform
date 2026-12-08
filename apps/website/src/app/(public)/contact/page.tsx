import { contactAction } from "@/app/actions/public";
import { SimpleForm } from "@/components/forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { telHref } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Contact" };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const site = await getSite();
  const sent = (await searchParams).sent === "1";
  const phone = site.type === "unknown" ? "" : site.tenant.contactPhone;
  const email = site.type === "unknown" ? "" : site.tenant.contactEmail;
  return (
    <div className="mx-auto grid max-w-3xl gap-8 px-4 py-12">
      <div>
        <h1 className="font-serif text-5xl">Contact</h1>
        <p className="mt-3 text-muted">Call or email the advertising desk, or send a note with the form. The phone and inbox come from the company record, so every market uses the same desk.</p>
        {phone ? <p className="mt-4 text-lg"><a href={telHref(phone)}>{phone}</a></p> : null}
        {email ? <p className="text-lg"><a href={`mailto:${email}`}>{email}</a></p> : null}
      </div>
      {sent ? <p role="status" className="rounded-xl bg-white p-4">Message received. An admin can read it in the lead list.</p> : null}
      <SimpleForm action={contactAction} submit="Send">
        <div className="grid gap-3 md:grid-cols-2">
          <div><Label htmlFor="businessName">Business</Label><Input id="businessName" name="businessName" required className="mt-1" /></div>
          <div><Label htmlFor="contactName">Your name</Label><Input id="contactName" name="contactName" required className="mt-1" /></div>
          <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required className="mt-1" /></div>
          <div><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" type="tel" className="mt-1" /></div>
        </div>
        <div><Label htmlFor="message">Message</Label><Textarea id="message" name="message" required className="mt-1" /></div>
      </SimpleForm>
    </div>
  );
}
