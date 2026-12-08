import { updateLead } from "@/app/actions/admin";
import { withTenant } from "@/lib/db";
import { getSite } from "@/lib/tenancy/get-site";
import { notFound } from "next/navigation";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const { id } = await params;
  const lead = await withTenant(site.tenant.id, (tx) => tx.lead.findFirst({ where: { id, tenantId: site.tenant.id } }));
  if (!lead) notFound();
  return (
    <form action={updateLead} className="grid max-w-lg gap-3">
      <h1 className="font-serif text-4xl">{lead.businessName}</h1>
      <p className="text-sm">{lead.contactName} · {lead.email} · {lead.phone}</p>
      <input type="hidden" name="id" value={lead.id} />
      <label className="text-sm">Status
        <select name="status" defaultValue={lead.status} className="mt-1 block h-10 w-full rounded border px-2">
          {["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"].map((status) => <option key={status}>{status}</option>)}
        </select>
      </label>
      <label className="text-sm">Follow-up date<input type="date" name="followUpDate" defaultValue={lead.followUpDate ? lead.followUpDate.toISOString().slice(0, 10) : ""} className="mt-1 block h-10 w-full rounded border px-2" /></label>
      <label className="text-sm">Notes<textarea name="notes" defaultValue={lead.notes} className="mt-1 block min-h-32 w-full rounded border px-2 py-2" /></label>
      <button className="text-left text-sm font-semibold" type="submit">Save lead</button>
    </form>
  );
}
