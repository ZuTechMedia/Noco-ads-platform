"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function MobileNav({
  links,
  cta,
  ctaLabel,
  portalHref,
  portalLabel,
}: {
  links: { href: string; label: string }[];
  cta: string;
  ctaLabel: string;
  portalHref: string;
  portalLabel: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <Button type="button" variant="outline" size="sm" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((value) => !value)}>
        Menu
      </Button>
      {open ? (
        <div id="mobile-nav" className="absolute inset-x-0 top-full border-b border-[var(--line)] bg-[var(--surface)] px-4 py-4 shadow-lg">
          <nav aria-label="Mobile" className="grid gap-3">
            {links.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="min-h-11 py-2">
                {link.label}
              </Link>
            ))}
            <Button asChild variant="outline">
              <Link href={portalHref} onClick={() => setOpen(false)}>{portalLabel}</Link>
            </Button>
            <Button asChild>
              <Link href={cta} onClick={() => setOpen(false)}>{ctaLabel}</Link>
            </Button>
          </nav>
        </div>
      ) : null}
    </div>
  );
}
