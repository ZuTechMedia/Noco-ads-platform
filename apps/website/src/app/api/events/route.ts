import { recordEvent } from "@/lib/tracking/record";
import { isClientEvent } from "@/lib/tracking/stats";
import { getSite } from "@/lib/tenancy/get-site";

const buckets = new Map<string, { count: number; reset: number }>();

export async function POST(request: Request) {
  const site = await getSite();
  if (site.type === "unknown") return new Response("Unknown host", { status: 404 });
  const body = (await request.json().catch(() => null)) as { code?: string; type?: string } | null;
  if (!body?.code || !body.type || !isClientEvent(body.type)) return new Response("Bad event", { status: 400 });
  const key = `${site.tenant.id}:${body.code}`;
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.reset < now) buckets.set(key, { count: 1, reset: now + 60_000 });
  else if (bucket.count > 60) return new Response("Slow down", { status: 429 });
  else bucket.count += 1;
  const link = await recordEvent(site.tenant.id, body.code, body.type);
  if (!link) return new Response("Not found", { status: 404 });
  return new Response(null, { status: 204 });
}
