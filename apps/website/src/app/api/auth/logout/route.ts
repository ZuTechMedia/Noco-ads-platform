import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";

async function logout(request: Request) {
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}

export const GET = logout;
export const POST = logout;
