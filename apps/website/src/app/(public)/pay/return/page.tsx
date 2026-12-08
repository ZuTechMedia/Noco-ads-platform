import Link from "next/link";
import { withTenant } from "@/lib/db";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Payment received" };

export default async function ReturnPage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const site = await getSite();
  const paymentId = (await searchParams).payment;
  const payment = site.type !== "unknown" && paymentId
    ? await withTenant(site.tenant.id, (tx) => tx.payment.findFirst({ where: { id: paymentId, tenantId: site.tenant.id }, include: { placement: true } }))
    : null;
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <h1 className="font-serif text-4xl">{payment?.status === "PAID" ? "Payment recorded" : "Back from checkout"}</h1>
      <p className="mt-3 text-muted">
        {payment?.kind === "DEPOSIT" && payment.status === "PAID"
          ? "The deposit is not refundable. It holds your category and spot, and it is credited toward the first month. A receipt was emailed to you."
          : "Sign in to the advertiser portal to upload artwork, approve a mockup, and download the QR code."}
      </p>
      <p className="mt-6"><Link className="font-semibold text-[var(--brand)]" href="/portal/login">Advertiser sign-in</Link></p>
    </div>
  );
}
