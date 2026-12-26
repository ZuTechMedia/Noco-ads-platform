import { randomBytes } from "crypto";
import { hashToken } from "@/lib/booking/service";
import { withTenant } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { tenantReplyTo } from "@/lib/email/notify";

export async function issueMagicLink(tenantId: string, email: string, origin: string, next = "") {
  const normalized = email.trim().toLowerCase();
  const user = await withTenant(tenantId, (tx) => tx.user.findFirst({ where: { tenantId, email: normalized } }));
  if (!user) return null;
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
  await sendEmail({
    tenantId,
    to: user.email,
    subject: "Your sign-in link",
    html: `<p>Use this link to open your ${desk.name || "postcard"} portal. It expires in 30 minutes.</p><p><a href="${url}">${url}</a></p>${deskLine ? `<p>Questions: ${deskLine}</p>` : ""}`,
    kind: "MAGIC_LINK",
    replyTo: desk.replyTo,
  });
  return { url, user };
}

export async function consumeMagicLink(tenantId: string, token: string) {
  const tokenHash = hashToken(token);
  return withTenant(tenantId, async (tx) => {
    const link = await tx.magicLink.findFirst({ where: { tenantId, tokenHash }, include: { user: true } });
    if (!link || link.usedAt || link.expiresAt < new Date()) return null;
    await tx.magicLink.update({ where: { id: link.id }, data: { usedAt: new Date() } });
    return link.user;
  });
}
