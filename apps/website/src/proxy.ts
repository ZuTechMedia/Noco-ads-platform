import { NextResponse, type NextRequest } from "next/server";
import { HOST_COOKIE, SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { bareHost, isLocalHost, planRequest } from "@/lib/tenancy/hosts";

export async function proxy(request: NextRequest) {
  const hostHeader = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const proto = (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol).replace(":", "");
  const plan = planRequest({
    hostHeader,
    proto,
    queryHost: request.nextUrl.searchParams.get("host"),
    cookieHost: request.cookies.get(HOST_COOKIE)?.value,
    previewDefaultHost: process.env.VERCEL_ENV === "preview" ? process.env.PREVIEW_DEFAULT_HOST || "nocoadsco.com" : undefined,
  });
  const url = request.nextUrl.clone();

  if (plan.kind === "redirect-www") {
    url.hostname = plan.apex;
    url.protocol = `${plan.protocol}:`;
    return NextResponse.redirect(url, 308);
  }
  if (plan.kind === "redirect-https") {
    url.protocol = "https:";
    return NextResponse.redirect(url, 308);
  }
  if (plan.kind === "redirect-clean") {
    url.searchParams.delete("host");
    const response = NextResponse.redirect(url);
    response.cookies.set(HOST_COOKIE, plan.setCookie, { path: "/", sameSite: "lax", httpOnly: true, secure: !isLocalHost(bareHost(hostHeader)) });
    return response;
  }

  const path = request.nextUrl.pathname;
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (path.startsWith("/admin") && path !== "/admin/login") {
    if (!session || (session.role !== "SUPERADMIN" && session.role !== "TENANT_ADMIN")) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }
  if (path.startsWith("/portal") && path !== "/portal/login") {
    if (!session) return NextResponse.redirect(new URL("/portal/login", request.url));
  }
  if (path === "/availability" && !session) {
    return NextResponse.redirect(new URL("/portal/login?next=/availability", request.url));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-noco-host", plan.effectiveHost);
  requestHeaders.set("x-noco-dev", plan.dev ? "1" : "0");
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
