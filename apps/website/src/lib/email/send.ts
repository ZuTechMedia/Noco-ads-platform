import type { EmailKind, Prisma } from "@prisma/client";
import { withTenant } from "@/lib/db";

const DEFAULT_FROM = "NOCO Ads <info@mail.nocoadsco.com>";
const DEFAULT_REPLY_TO = "info@nocoadsco.com";

export function emailFromAddress() {
  return process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
}

export function defaultReplyTo() {
  return process.env.EMAIL_REPLY_TO?.trim() || DEFAULT_REPLY_TO;
}

export function replyToAddress(contactEmail: string, ownerEmail: string) {
  return contactEmail.trim() || ownerEmail.trim() || emailFromAddress();
}

export function describeSendFailure(error: unknown) {
  if (!error) return "Resend rejected the message.";
  if (typeof error === "string" && error.trim()) return error.trim();
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && "message" in error && typeof error.message === "string" && error.message.trim()) {
    return error.message.trim();
  }
  try {
    return JSON.stringify(error);
  } catch {
    return "Resend rejected the message.";
  }
}

export function interpretResendResult(input: { configured: boolean; error?: unknown; threw?: unknown }) {
  if (!input.configured) return { status: "PREVIEW" as const, error: "" };
  const failure = input.threw ?? input.error;
  if (failure) return { status: "FAILED" as const, error: describeSendFailure(failure) };
  return { status: "SENT" as const, error: "" };
}

type StoredMeta = { error?: string; replyTo?: string; resendId?: string };

function storedMeta(value: unknown): StoredMeta {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  return {
    error: typeof record.error === "string" ? record.error : undefined,
    replyTo: typeof record.replyTo === "string" ? record.replyTo : undefined,
    resendId: typeof record.resendId === "string" ? record.resendId : undefined,
  };
}

async function deliver(input: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  attachments?: { filename: string; content: string }[];
}): Promise<{ status: "PREVIEW" | "SENT" | "FAILED"; error: string; resendId?: string }> {
  if (!process.env.RESEND_API_KEY) return { ...interpretResendResult({ configured: false }) };
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const result = await resend.emails.send({
      from: emailFromAddress(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      replyTo: input.replyTo || defaultReplyTo(),
      attachments: input.attachments,
    });
    const outcome = interpretResendResult({ configured: true, error: result.error });
    return { ...outcome, resendId: result.data?.id };
  } catch (error) {
    return { ...interpretResendResult({ configured: true, threw: error }), resendId: undefined };
  }
}

export async function sendEmail(input: {
  tenantId: string;
  to: string;
  subject: string;
  html: string;
  kind: EmailKind;
  replyTo?: string;
  attachments?: { filename: string; content: string }[];
  meta?: unknown;
}) {
  const outcome = await deliver(input);
  const meta = {
    ...storedMeta(input.meta),
    replyTo: input.replyTo,
    error: outcome.error || undefined,
    resendId: outcome.resendId,
  };
  await withTenant(input.tenantId, (tx) =>
    tx.emailMessage.create({
      data: {
        tenantId: input.tenantId,
        to: input.to,
        subject: input.subject,
        html: input.html,
        kind: input.kind,
        status: outcome.status,
        meta: meta as Prisma.InputJsonValue,
      },
    }),
  );
  return outcome.status;
}

export async function retryStoredEmail(tenantId: string, emailId: string) {
  const message = await withTenant(tenantId, (tx) =>
    tx.emailMessage.findFirst({ where: { id: emailId, tenantId } }),
  );
  if (!message) return { ok: false as const, error: "That email is not on this account." };
  const previous = storedMeta(message.meta);
  const outcome = await deliver({
    to: message.to,
    subject: message.subject,
    html: message.html,
    replyTo: previous.replyTo,
  });
  await withTenant(tenantId, (tx) =>
    tx.emailMessage.update({
      where: { id: message.id },
      data: {
        status: outcome.status,
        meta: {
          ...previous,
          error: outcome.error || undefined,
          resendId: outcome.resendId ?? previous.resendId,
        } as Prisma.InputJsonValue,
      },
    }),
  );
  return { ok: outcome.status === "SENT", error: outcome.error };
}

export function devMagicLinksVisible() {
  return process.env.NODE_ENV !== "production";
}
