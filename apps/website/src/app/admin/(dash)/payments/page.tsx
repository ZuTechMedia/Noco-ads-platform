import { withTenant } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Payments" };

export default async function PaymentsPage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const payments = await withTenant(site.tenant.id, (tx) => tx.payment.findMany({ where: { tenantId: site.tenant.id }, orderBy: { createdAt: "desc" }, take: 50, include: { placement: { include: { advertiser: true, product: true } } } }));
  return (
    <div>
      <h1 className="font-serif text-4xl">Payments</h1>
      <table className="mt-4 w-full text-left text-sm">
        <tbody>
          {payments.map((payment) => (
            <tr key={payment.id} className="border-t border-[#ddd]">
              <td>{payment.placement.advertiser.businessName}</td>
              <td>{payment.kind}</td>
              <td>{payment.status}{payment.manual ? " · manual" : ""}</td>
              <td>{formatMoney(payment.amountCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
