import { withTenant } from "@/lib/db";
import { replyToAddress, sendEmail } from "@/lib/email/send";

export async function notifyOwner(tenantId: string, subject: string, html: string) {
  const tenant = await withTenant(tenantId, (tx) =>
    tx.tenant.findFirst({
      where: { id: tenantId },
      select: { ownerEmail: true, contactEmail: true },
    }),
  );
  if (!tenant?.ownerEmail) return;
  await sendEmail({
    tenantId,
    to: tenant.ownerEmail,
    subject,
    html,
    kind: "CONTACT",
    replyTo: replyToAddress(tenant.contactEmail, tenant.ownerEmail),
  });
}

export async function tenantReplyTo(tenantId: string) {
  const tenant = await withTenant(tenantId, (tx) =>
    tx.tenant.findFirst({
      where: { id: tenantId },
      select: { ownerEmail: true, contactEmail: true, contactPhone: true, name: true },
    }),
  );
  return {
    replyTo: replyToAddress(tenant?.contactEmail ?? "", tenant?.ownerEmail ?? ""),
    contactEmail: tenant?.contactEmail ?? "",
    contactPhone: tenant?.contactPhone ?? "",
    name: tenant?.name ?? "",
  };
}
