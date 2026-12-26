import Link from "next/link";
import { redirect } from "next/navigation";
import { canAdmin, currentSession } from "@/lib/auth/guards";
import { getSite } from "@/lib/tenancy/get-site";

const links = [
  ["/admin", "Dashboard"],
  ["/admin/markets", "Markets"],
  ["/admin/categories", "Categories"],
  ["/admin/pipeline", "Pipeline"],
  ["/admin/payments", "Payments"],
  ["/admin/leads", "Leads"],
  ["/admin/emails", "Emails"],
  ["/admin/tenants", "Tenants"],
];

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const [session, site] = await Promise.all([currentSession(), getSite()]);
  if (!session || site.type === "unknown" || !canAdmin(session, site.tenant.id)) redirect("/admin/login");
  return (
    <div data-keep-light className="min-h-screen bg-[#f4f1ea] text-[#1c1915]">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[12rem_1fr]">
        <aside>
          <p className="font-serif text-xl">{site.tenant.name}</p>
          <nav className="mt-4 grid gap-2 text-sm">
            {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
            <Link href="/api/auth/logout">Sign out</Link>
          </nav>
        </aside>
        <div>{children}</div>
      </div>
    </div>
  );
}
