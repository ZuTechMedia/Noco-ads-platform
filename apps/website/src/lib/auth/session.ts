import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "noco_session";
export const HOST_COOKIE = "noco_host";

export type SessionRole = "SUPERADMIN" | "TENANT_ADMIN" | "ADVERTISER";

export type Session = {
  sub: string;
  email: string;
  role: SessionRole;
  tenantId: string;
  name: string;
};

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 16) throw new Error("SESSION_SECRET must be set to a long random string.");
  return new TextEncoder().encode(value);
}

export async function signSession(session: Session) {
  return new SignJWT({
    email: session.email,
    role: session.role,
    tenantId: session.tenantId,
    name: session.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.sub)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
}

export async function verifySession(token: string | undefined | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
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
