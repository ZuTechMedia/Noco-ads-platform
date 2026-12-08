import { runReports } from "@/lib/email/jobs";
import { authorizeCron } from "@/lib/email/cron-auth";

export async function GET(request: Request) {
  if (!authorizeCron(request)) return new Response("Unauthorized", { status: 401 });
  const sent = await runReports("monthly");
  return Response.json({ sent });
}
