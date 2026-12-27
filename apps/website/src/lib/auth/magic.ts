import { randomBytes } from "crypto";
import { hashToken } from "@/lib/booking/service";
import { withTenant } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { tenantReplyTo } from "@/lib/email/notify";

const RATE_LIMIT_COUNT = 3;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const REUSE_WINDOW_MS = 15 * 60 * 1000;

export type MagicLinkIssue =
  | null
  | { limited: true }
  | { limited?: false; url: string; user: { id: string; email: string }; status: "SENT" | "FAILED" | "PREVIEW" };

export const RATE_LIMIT_MESSAGE = "Too many sign-in emails. Check your inbox or try again in 10 minutes.";

/** Maps an issueMagicLink result to a form response. Production requires a real delivery. */
export function magicLinkResponse(
  issued: Exclude<MagicLinkIssue, null>,
  tenant: { contactPhone?: string; contactEmail?: string },
): { error?: string; ok?: boolean; devLink?: string } {
  if (issued.limited) return { error: RATE_LIMIT_MESSAGE };
  if (process.env.NODE_ENV !== "production") return { ok: true, devLink: issued.url };
  if (issued.status !== "SENT") {
    const desk = [tenant.contactPhone, tenant.contactEmail].filter(Boolean).join(" or ");
    return { error: `We could not send the sign-in email.${desk ? ` Please call or email the desk at ${desk}.` : " Please contact the desk."}` };
  }
  return { ok: true };
}

export async function issueMagicLink(tenantId: string, email: string, origin: string, next = ""): Promise<MagicLinkIssue> {
  const normalized = email.trim().toLowerCase();
  const user = await withTenant(tenantId, (tx) => tx.user.findFirst({ where: { tenantId, email: normalized } }));
  if (!user) return null;
  const recent = await withTenant(tenantId, (tx) =>
    tx.magicLink.count({ where: { tenantId, userId: user.id, createdAt: { gte: new Date(Date.now() - RATE_LIMIT_WINDOW_MS) } } }),
  );
  if (recent >= RATE_LIMIT_COUNT) return { limited: true };
  const token = randomBytes(32).toString("base64url");
  await withTenant(tenantId, (tx) =>
    tx.magicLink.create({
      data: {
        tenantId,
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    }),
  );
  const url = `${origin}/api/auth/callback?token=${encodeURIComponent(token)}${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  const desk = await tenantReplyTo(tenantId);
  const deskLine = [desk.contactPhone, desk.contactEmail].filter(Boolean).join(" · ");
  const status = await sendEmail({
    tenantId,
    to: user.email,
    subject: "Your sign-in link",
    html: `<p>Use this link to open your ${desk.name || "postcard"} portal. It expires in 30 minutes.</p><p><a href="${url}">${url}</a></p>${deskLine ? `<p>Questions: ${deskLine}</p>` : ""}`,
    kind: "MAGIC_LINK",
    replyTo: desk.replyTo,
  });
  return { url, user, status };
}

export async function consumeMagicLink(tenantId: string, token: string) {
  const tokenHash = hashToken(token);
  return withTenant(tenantId, async (tx) => {
    const link = await tx.magicLink.findFirst({ where: { tenantId, tokenHash }, include: { user: true } });
    const now = new Date();
    if (!link || link.expiresAt < now) return null;
    if (link.usedAt) {
      // Mail scanners may open the link first; allow a short re-use window after first use.
      return now.getTime() - link.usedAt.getTime() <= REUSE_WINDOW_MS ? link.user : null;
    }
    const claimed = await tx.magicLink.updateMany({ where: { id: link.id, usedAt: null }, data: { usedAt: now } });
    if (claimed.count === 0) {
      const again = await tx.magicLink.findFirst({ where: { id: link.id } });
      if (!again?.usedAt || now.getTime() - again.usedAt.getTime() > REUSE_WINDOW_MS) return null;
    }
    return link.user;
  });
}
