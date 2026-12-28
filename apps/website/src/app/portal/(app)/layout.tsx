import Link from "next/link";
import { redirect } from "next/navigation";
import { canPortal, currentSession } from "@/lib/auth/guards";
import { getSite } from "@/lib/tenancy/get-site";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const [session, site] = await Promise.all([currentSession(), getSite()]);
  if (!session || site.type === "unknown" || !canPortal(session, site.tenant.id)) redirect("/portal/login");
  return (
    <div className="min-h-screen bg-[var(--paper)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <Link className="font-serif text-xl" href="/">{site.type === "market" ? site.market.name : site.tenant.name}</Link>
          <div className="flex items-center gap-4">
            <nav className="flex flex-wrap gap-4 text-sm">
              <Link href="/portal">Your profile</Link>
              <a href="/api/auth/logout">Sign out</a>
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
    </div>
  );
}
