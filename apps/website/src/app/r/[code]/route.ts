import { redirect, notFound } from "next/navigation";
import { recordEvent } from "@/lib/tracking/record";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") notFound();
  const { code } = await context.params;
  const link = await recordEvent(site.tenant.id, code, "SCAN");
  if (!link) notFound();
  redirect(`/a/${code}`);
}
