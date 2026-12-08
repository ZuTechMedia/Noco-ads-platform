import Link from "next/link";
import { redirect } from "next/navigation";
import { canPortal, currentSession } from "@/lib/auth/guards";
import { getSite } from "@/lib/tenancy/get-site";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const [session, site] = await Promise.all([currentSession(), getSite()]);
  if (!session || site.type === "unknown" || !canPortal(session, site.tenant.id)) redirect("/portal/login");
  return (
    <div className="min-h-screen bg-[var(--paper)]">
      <header className="border-b border-[var(--line)] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <p className="font-serif text-xl">Advertiser portal</p>
          <nav className="flex flex-wrap gap-4 text-sm">
            <Link href="/portal">Stats</Link>
            <Link href="/portal/onboarding">Onboarding</Link>
            <Link href="/portal/creative">Ads</Link>
            <Link href="/portal/social">Social</Link>
            <Link href="/portal/qr">QR</Link>
            <Link href="/api/auth/logout">Sign out</Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
    </div>
  );
}
