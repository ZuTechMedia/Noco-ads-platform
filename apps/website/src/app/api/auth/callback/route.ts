import { NextResponse } from "next/server";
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
  const jwt = await signSession({
    sub: user.id,
    email: user.email,
    role: user.role,
    tenantId: user.tenantId,
    name: user.name,
  });
  const destination = user.role === "ADVERTISER" ? "/portal" : "/admin";
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
  const proto = (request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "")).split(",")[0];
  const response = NextResponse.redirect(`${proto}://${host}${destination}`);
  response.cookies.set(SESSION_COOKIE, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
