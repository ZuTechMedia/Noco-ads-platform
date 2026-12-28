import { SignJWT, jwtVerify } from "jose";
import type { Session } from "@/lib/auth/session";

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 16) throw new Error("SESSION_SECRET must be set to a long random string.");
  return new TextEncoder().encode(value);
}

export async function signHandoff(session: Session, host: string) {
  return new SignJWT({
    email: session.email,
    role: session.role,
    tenantId: session.tenantId,
    name: session.name,
    host,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.sub)
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(secret());
}

export async function verifyHandoff(token: string, host: string): Promise<Session | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.host !== host) return null;
    const role = payload.role;
    if (role !== "SUPERADMIN" && role !== "TENANT_ADMIN" && role !== "ADVERTISER") return null;
    if (typeof payload.email !== "string" || typeof payload.tenantId !== "string" || !payload.sub) return null;
    return {
      sub: payload.sub,
      email: payload.email,
      role,
      tenantId: payload.tenantId,
      name: typeof payload.name === "string" ? payload.name : "",
    };
  } catch {
    return null;
  }
}

export function tenantHosts(tenant: { hubDomain: string; markets: { domain: string | null }[] }) {
  return [tenant.hubDomain, ...tenant.markets.map((market) => market.domain).filter((domain): domain is string => Boolean(domain))];
}

function hasUnsafeChars(value: string) {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f || code === 0x5c) return true;
  }
  return false;
}

export function safeNext(value: string | null, hosts: string[]) {
  if (!value) return "";
  if (hasUnsafeChars(value)) return "";
  if (value.startsWith("/")) return value.startsWith("//") ? "" : value;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && process.env.NODE_ENV !== "production")) return "";
    if (!hosts.includes(url.hostname)) return "";
    return url.toString();
  } catch {
    return "";
  }
}
