import { readBuffer } from "@/lib/storage";
import { withTenant } from "@/lib/db";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return new Response("Not found", { status: 404 });
  const { id } = await context.params;
  const issue = await withTenant(site.tenant.id, (tx) => tx.issue.findFirst({ where: { id, tenantId: site.tenant.id } }));
  if (!issue?.printPdfKey) return new Response("No printed mailer is on file.", { status: 404 });
  try {
    const bytes = await readBuffer(issue.printPdfKey);
    return new Response(new Uint8Array(bytes), { headers: { "content-type": "application/pdf" } });
  } catch {
    return new Response("The file is missing.", { status: 404 });
  }
}
