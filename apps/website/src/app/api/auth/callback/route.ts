import { NextResponse } from "next/server";
import { safeNext, signHandoff, tenantHosts } from "@/lib/auth/handoff";
import { SESSION_COOKIE, signSession } from "@/lib/auth/session";
import { consumeMagicLink } from "@/lib/auth/magic";
import { getSite } from "@/lib/tenancy/get-site";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") || "";
  const site = await getSite();
  if (site.type === "unknown" || !token) return new Response("This sign-in link is not valid.", { status: 400 });
  const user = await consumeMagicLink(site.tenant.id, token);
  if (!user) return new Response("This sign-in link expired or was already used.", { status: 400 });
  const session = {
    sub: user.id,
    email: user.email,
    role: user.role,
    tenantId: user.tenantId,
    name: user.name,
  };
  const jwt = await signSession(session);
  const next = safeNext(url.searchParams.get("next"), tenantHosts(site.tenant));
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
  const proto = (request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "")).split(",")[0];
  let destination = user.role === "ADVERTISER" ? "/portal" : "/admin";
  if (next.startsWith("http")) {
    const target = new URL(next);
    const currentHost = host.split(":")[0];
    if (target.hostname !== currentHost) {
      const handoff = await signHandoff(session, target.hostname);
      destination = `${target.origin}/api/auth/handoff?token=${encodeURIComponent(handoff)}&next=${encodeURIComponent(target.pathname || "/portal")}`;
    } else {
      destination = `${target.pathname}${target.search}`;
    }
  } else if (next) {
    destination = next;
  }
  const response = NextResponse.redirect(destination.startsWith("http") ? destination : `${proto}://${host}${destination}`);
  response.cookies.set(SESSION_COOKIE, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
