import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import "./globals.css";
import { devPreview, getSite } from "@/lib/tenancy/get-site";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  if (site.type === "unknown") return { title: "Domain not configured" };
  const name = site.type === "hub" ? site.tenant.name : site.market.name;
  const description = site.type === "hub" ? site.tenant.description : site.market.description;
  const domain = site.type === "hub" ? site.tenant.hubDomain : site.market.domain || site.tenant.hubDomain;
  return {
    title: { default: name, template: `%s · ${name}` },
    description,
    metadataBase: new URL(`https://${domain}`),
    openGraph: { title: name, description, type: "website", images: ["/opengraph-image"] },
    alternates: { canonical: "/" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  const dev = await devPreview();
  const brand = site.type === "market" ? site.market : site.type === "hub" ? site.tenant : null;
  const theme = site.type === "market" ? site.market.themeKey : "hub";
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable} h-full`} data-theme={theme} data-dev={dev ? "1" : "0"}>
      <body
        className="min-h-full"
        suppressHydrationWarning
        style={
          brand
            ? ({
                "--brand": brand.primaryColor,
                "--brand-deep": brand.deepColor,
                "--accent": brand.accentColor,
                "--paper": brand.paperColor,
                "--ink": brand.inkColor,
                "--hero": brand.deepColor,
                "--muted": brand.mutedColor,
                "--italic": brand.italicColor,
                "--stat": brand.statColor,
              } as React.CSSProperties)
            : undefined
        }
      >
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var k="noco-color-mode",m=localStorage.getItem(k);if(m!=="light"&&m!=="dark")m=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.mode=m;}catch(e){}})();`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
