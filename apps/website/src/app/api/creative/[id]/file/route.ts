import { canAdmin, currentSession } from "@/lib/auth/guards";
import { withTenant } from "@/lib/db";
import { readBuffer } from "@/lib/storage";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return new Response("Not found", { status: 404 });
  const { id } = await context.params;
  const variant = Number(new URL(request.url).searchParams.get("variant") ?? "0");
  const creative = await withTenant(site.tenant.id, (tx) =>
    tx.creative.findFirst({ where: { id, tenantId: site.tenant.id }, include: { placement: { include: { advertiser: true } } } }),
  );
  if (!creative || ![0, 1, 2, 3].includes(variant)) return new Response("Not found", { status: 404 });
  const session = await currentSession();
  const owns = session && creative.placement.advertiser.userId === session.sub;
  const staff = session && canAdmin(session, site.tenant.id);
  const approvedPublic = creative.approvedVariant === variant;
  if (!approvedPublic && !owns && !staff) return new Response("Forbidden", { status: 403 });
  try {
    const bytes = await readBuffer(`placements/${creative.placementId}/variant-${variant}.png`);
    return new Response(new Uint8Array(bytes), { headers: { "content-type": "image/png", "cache-control": "private, max-age=60" } });
  } catch {
    return new Response("Not ready", { status: 404 });
  }
}
