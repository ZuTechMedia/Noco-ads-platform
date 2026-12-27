import { NextResponse } from "next/server";
import { safeNext, tenantHosts, verifyHandoff } from "@/lib/auth/handoff";
import { SESSION_COOKIE, signSession } from "@/lib/auth/session";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const site = await getSite();
  if (site.type === "unknown") return new Response("This sign-in link is not valid.", { status: 400 });
  const host = site.type === "market" ? site.market.domain || "" : site.tenant.hubDomain;
  const session = await verifyHandoff(url.searchParams.get("token") || "", host);
  if (!session || session.tenantId !== site.tenant.id) return new Response("This sign-in link expired or was already used.", { status: 400 });
  const destination = safeNext(url.searchParams.get("next"), tenantHosts(site.tenant)).startsWith("/")
    ? safeNext(url.searchParams.get("next"), tenantHosts(site.tenant))
    : "/portal";
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.cookies.set(SESSION_COOKIE, await signSession(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
