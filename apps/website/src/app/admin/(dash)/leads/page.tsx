import Link from "next/link";
import { withTenant } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Leads" };

export default async function LeadsPage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const leads = await withTenant(site.tenant.id, (tx) => tx.lead.findMany({ where: { tenantId: site.tenant.id }, orderBy: { createdAt: "desc" } }));
  return (
    <div>
      <h1 className="font-serif text-4xl">Leads</h1>
      <ul className="mt-4 grid gap-2">
        {leads.map((lead) => (
          <li key={lead.id}><Link href={`/admin/leads/${lead.id}`}>{lead.businessName}</Link> <span className="text-sm text-[#5c564e]">{lead.status} · {lead.email} · {formatDate(lead.createdAt)}{lead.followUpDate ? ` · follow up ${formatDate(lead.followUpDate)}` : ""}</span></li>
        ))}
      </ul>
    </div>
  );
}
