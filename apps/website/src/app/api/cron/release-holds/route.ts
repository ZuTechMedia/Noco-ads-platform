import { authorizeCron } from "@/lib/email/cron-auth";
import { releaseAllHolds } from "@/lib/email/jobs";

export async function GET(request: Request) {
  if (!authorizeCron(request)) return new Response("Unauthorized", { status: 401 });
  const released = await releaseAllHolds();
  return Response.json({ released });
}
