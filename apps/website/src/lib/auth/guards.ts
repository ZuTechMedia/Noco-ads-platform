import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession, type Session } from "@/lib/auth/session";

export async function currentSession(): Promise<Session | null> {
  const jar = await cookies();
  return verifySession(jar.get(SESSION_COOKIE)?.value);
}

export function canAdmin(session: Session | null, tenantId: string) {
  if (!session) return false;
  if (session.role === "SUPERADMIN") return true;
  return session.role === "TENANT_ADMIN" && session.tenantId === tenantId;
}

export function canPortal(session: Session | null, tenantId: string) {
  if (!session) return false;
  return session.tenantId === tenantId && (session.role === "ADVERTISER" || session.role === "SUPERADMIN" || session.role === "TENANT_ADMIN");
}
