import { createTenant } from "@/app/actions/admin";
import { currentSession } from "@/lib/auth/guards";
import { bypassDb } from "@/lib/db";
import { redirect } from "next/navigation";

export const metadata = { title: "Tenants" };

const ERRORS: Record<string, string> = {
  "1": "Check the name and the other fields.",
  domain: "Enter a bare domain such as example.com, with no https:// or path.",
  taken: "That domain or name is already in use by another site.",
};

export default async function TenantsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const error = ERRORS[(await searchParams).error ?? ""];
  const session = await currentSession();
  if (!session) redirect("/admin/login");
  const tenants = session.role === "SUPERADMIN" ? await bypassDb.tenant.findMany({ orderBy: { name: "asc" }, include: { markets: true } }) : [];
  return (
    <div>
      <h1 className="font-serif text-4xl">Tenants</h1>
      {error ? <p role="alert" className="mt-3 text-sm text-red-800">{error}</p> : null}
      {session.role !== "SUPERADMIN" ? <p className="mt-2 text-sm">Only a superadmin can add another regional company.</p> : null}
      <ul className="mt-4 grid gap-2">
        {tenants.map((tenant) => <li key={tenant.id}>{tenant.name} · {tenant.hubDomain} · {tenant.markets.length} markets</li>)}
      </ul>
      {session.role === "SUPERADMIN" ? (
        <form action={createTenant} className="mt-6 grid max-w-lg gap-2 rounded-2xl bg-white p-4">
          <h2 className="font-serif text-2xl">New regional company</h2>
          <input name="name" required placeholder="Company name" className="h-10 rounded border px-2" />
          <input name="hubDomain" required placeholder="hubdomain.com" className="h-10 rounded border px-2" />
          <input name="region" placeholder="Region" className="h-10 rounded border px-2" />
          <input name="adminEmail" type="email" required placeholder="Admin email" className="h-10 rounded border px-2" />
          <button className="text-left text-sm font-semibold" type="submit">Create tenant</button>
        </form>
      ) : null}
    </div>
  );
}
