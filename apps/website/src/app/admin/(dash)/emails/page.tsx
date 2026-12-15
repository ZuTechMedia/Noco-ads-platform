import { retryEmail } from "@/app/actions/admin";
import { withTenant } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Emails" };

function errorText(meta: unknown) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "";
  const error = (meta as { error?: unknown }).error;
  return typeof error === "string" ? error : "";
}

export default async function EmailsPage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const emails = await withTenant(site.tenant.id, (tx) =>
    tx.emailMessage.findMany({ where: { tenantId: site.tenant.id }, orderBy: { createdAt: "desc" }, take: 30 }),
  );
  return (
    <div>
      <h1 className="font-serif text-4xl">Emails</h1>
      <p className="mt-2 max-w-2xl text-sm text-[#5c564e]">
        A failed send stays here with the Resend error. Retry after the domain is verified. Messages are not dropped.
      </p>
      <div className="mt-4 grid gap-4">
        {emails.map((email) => {
          const error = errorText(email.meta);
          return (
            <article key={email.id} className="rounded-2xl bg-white p-4">
              <p className="text-sm">{email.status} · {email.kind} · {email.to} · {formatDateTime(email.createdAt)}</p>
              <h2 className="font-serif text-xl">{email.subject}</h2>
              {error ? <p className="mt-2 text-sm text-red-800" role="alert">{error}</p> : null}
              {email.status !== "SENT" ? (
                <form action={retryEmail} className="mt-3">
                  <input type="hidden" name="id" value={email.id} />
                  <button className="text-sm font-semibold" type="submit">Retry send</button>
                </form>
              ) : null}
              <iframe title={email.subject} className="mt-3 h-64 w-full rounded border" srcDoc={email.html} />
            </article>
          );
        })}
      </div>
    </div>
  );
}
