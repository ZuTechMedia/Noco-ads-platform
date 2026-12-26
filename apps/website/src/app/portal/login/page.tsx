import { redirect } from "next/navigation";
import { PortalLoginForm } from "@/components/portal-login-form";
import { currentSession } from "@/lib/auth/guards";
import { safeNext, signHandoff, tenantHosts } from "@/lib/auth/handoff";
import { devPreview, getSite } from "@/lib/tenancy/get-site";
import { crossSiteHref } from "@/lib/tenancy/urls";

export default async function PortalLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const dev = await devPreview();
  const next = safeNext((await searchParams).next || "", tenantHosts(site.tenant));
  if (site.type === "market") {
    const marketPortal = crossSiteHref(dev, site.market.domain || site.tenant.hubDomain, "/portal");
    redirect(crossSiteHref(dev, site.tenant.hubDomain, `/portal/login?next=${encodeURIComponent(next || marketPortal)}`));
  }
  const session = await currentSession();
  if (session && session.tenantId === site.tenant.id) {
    if (next.startsWith("http")) {
      const target = new URL(next);
      if (target.hostname !== site.tenant.hubDomain) {
        const token = await signHandoff(session, target.hostname);
        redirect(`${target.origin}/api/auth/handoff?token=${encodeURIComponent(token)}&next=${encodeURIComponent(target.pathname || "/portal")}`);
      }
    }
    redirect(next.startsWith("/") ? next : "/portal");
  }
  return <PortalLoginForm next={next} />;
}
