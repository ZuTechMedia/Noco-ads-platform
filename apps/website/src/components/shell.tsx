import Link from "next/link";
import type { DirectoryMarket, DirectoryTenant, ResolvedSite } from "@/lib/tenancy/hosts";
import { telHref } from "@/lib/format";
import { crossSiteHref } from "@/lib/tenancy/urls";
import { Button } from "@/components/ui/button";
import { MobileNav } from "@/components/mobile-nav";
import { ThemeToggle } from "@/components/theme-toggle";

export function Mark({ theme = "hub" }: { theme?: string }) {
  if (theme === "dispatch") {
    return (
      <svg aria-hidden viewBox="0 0 32 32" className="h-8 w-8">
        <rect x="1" y="1" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M8 22 V10 H16 V22" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (theme === "foothills") {
    return (
      <svg aria-hidden viewBox="0 0 32 32" className="h-8 w-8">
        <path d="M2 26 L12 8 L18 18 L24 12 L30 26 Z" fill="currentColor" />
      </svg>
    );
  }
  if (theme === "harmony") {
    return (
      <svg aria-hidden viewBox="0 0 32 32" className="h-8 w-8">
        <rect x="4" y="6" width="24" height="3" fill="currentColor" />
        <rect x="4" y="14" width="24" height="3" fill="currentColor" />
        <rect x="4" y="22" width="16" height="3" fill="currentColor" />
      </svg>
    );
  }
  if (theme === "ram") {
    return (
      <svg aria-hidden viewBox="0 0 32 32" className="h-8 w-8">
        <circle cx="16" cy="16" r="12" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M10 18c2-6 6-8 10-6" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 32 32" className="h-8 w-8">
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path d="M6 22 L13 12 L18 18 L23 14 L26 22 Z" fill="white" />
    </svg>
  );
}

function linksFor(site: ResolvedSite) {
  if (site.type === "market") {
    return [
      ["/","Home"],
      ["/postcard","Postcard"],
      ["/archive","Archive"],
      ["/advertisers","Advertisers"],
      ["/availability","Availability"],
      ["/pricing","Pricing"],
      ["/contact","Contact"],
    ] as const;
  }
  return [
    ["/", "Home"],
    ["/how-it-works", "How it works"],
    ["/markets", "Markets"],
    ["/archive", "Archive"],
    ["/availability", "Availability"],
    ["/pricing", "Pricing"],
    ["/contact", "Contact"],
  ] as const;
}

export function Shell({
  site,
  dev,
  directory,
  signedIn,
  children,
}: {
  site: ResolvedSite;
  dev: boolean;
  directory: DirectoryTenant[];
  signedIn: boolean;
  children: React.ReactNode;
}) {
  if (site.type === "unknown") {
    return (
      <main className="mx-auto max-w-lg px-6 py-24">
        <h1 className="font-serif text-4xl">This domain is not configured.</h1>
        <p className="mt-4 text-muted">Add the host as a tenant hub or a market domain in the admin.</p>
      </main>
    );
  }
  const name = site.type === "market" ? site.market.name : site.tenant.name;
  const theme = site.type === "market" ? site.market.themeKey : "hub";
  const portalHref = site.type === "market"
    ? crossSiteHref(dev, site.tenant.hubDomain, `/portal/login?next=${encodeURIComponent(crossSiteHref(dev, site.market.domain || site.tenant.hubDomain, "/portal"))}`)
    : "/portal/login";
  const cta = signedIn
    ? site.type === "market"
      ? crossSiteHref(dev, site.tenant.hubDomain, `/book/${site.market.slug}`)
      : "/availability"
    : site.type === "market"
      ? "/pricing"
      : portalHref;
  const ctaLabel = signedIn ? (site.type === "market" ? "For businesses" : "Check availability") : site.type === "market" ? "Pricing" : "Portal login";
  const nav = linksFor(site)
    .filter(([href]) => signedIn || href !== "/availability")
    .map(([href, label]) => ({ href, label }));
  const preview = directory.flatMap((tenant) => [
    { label: tenant.name, domain: tenant.hubDomain },
    ...tenant.markets
      .filter((market): market is DirectoryMarket & { domain: string } => Boolean(market.domain) && market.status === "ACTIVE")
      .map((market) => ({ label: market.name, domain: market.domain })),
  ]);

  return (
    <>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 text-[var(--brand)]">
            <Mark theme={theme} />
            <span className="leading-tight">
              <span className="block font-serif text-lg text-[var(--ink)]">{name}</span>
              {site.type === "hub" ? <span className="block text-[10px] tracking-[0.18em] uppercase text-muted">Company</span> : null}
            </span>
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-5 text-sm md:flex">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-[var(--brand)]">{item.label}</Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" className="hidden sm:inline-flex">
              <Link href={signedIn ? (site.type === "market" ? crossSiteHref(dev, site.tenant.hubDomain, "/portal") : "/portal") : portalHref}>{signedIn ? "Portal" : "Portal login"}</Link>
            </Button>
            {signedIn || site.type === "market" ? (
              <Button asChild className="hidden sm:inline-flex">
                <Link href={cta}>{ctaLabel}</Link>
              </Button>
            ) : null}
            <ThemeToggle />
            <MobileNav links={nav} cta={cta} ctaLabel={ctaLabel} portalHref={signedIn ? "/portal" : portalHref} portalLabel={signedIn ? "Portal" : "Portal login"} />
          </div>
        </div>
      </header>
      <div id="content">{children}</div>
      <footer className="mt-16 border-t border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-4">
          <div>
            <p className="font-serif text-xl">{name}</p>
            <p className="mt-2 text-sm text-muted">A shared EDDM postcard. One category per advertiser.</p>
            <address className="mt-3 space-y-1 text-sm not-italic">
              {site.tenant.contactPhone ? (
                <a className="block hover:text-[var(--brand)]" href={telHref(site.tenant.contactPhone)}>{site.tenant.contactPhone}</a>
              ) : null}
              {site.tenant.contactEmail ? (
                <a className="block hover:text-[var(--brand)]" href={`mailto:${site.tenant.contactEmail}`}>{site.tenant.contactEmail}</a>
              ) : null}
            </address>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Visit</p>
            <ul className="mt-2 space-y-1">
              <li><Link href="/how-it-works">How it works</Link></li>
              <li><Link href="/pricing">Pricing</Link></li>
              <li><Link href="/media-kit">Media kit</Link></li>
              {signedIn ? <li><Link href="/availability">Availability</Link></li> : null}
            </ul>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Account</p>
            <ul className="mt-2 space-y-1">
              <li><Link href="/portal/login">Advertiser portal</Link></li>
              <li><Link href="/admin/login">Admin</Link></li>
              <li><Link href="/contact">Contact</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Legal</p>
            <ul className="mt-2 space-y-1">
              <li><Link href="/terms">Terms of Service</Link></li>
              <li><Link href="/privacy">Privacy Policy</Link></li>
            </ul>
            <p className="mt-3 text-muted">Draft policies are marked for attorney review.</p>
          </div>
        </div>
      </footer>
      {dev ? (
        <div className="no-print sticky bottom-0 z-30 border-t border-[var(--line)] bg-[var(--stat)] text-white">
          <div className="mx-auto flex max-w-6xl gap-3 overflow-x-auto px-4 py-2 text-xs">
            <span className="shrink-0 uppercase tracking-wider text-white/70">Local domains</span>
            {preview.map((item) => (
              <Link key={item.domain} href={crossSiteHref(true, item.domain)} className="shrink-0 underline-offset-2 hover:underline">
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
