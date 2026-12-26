import { Shell } from "@/components/shell";
import { currentSession } from "@/lib/auth/guards";
import { devPreview, getDirectory, getSite } from "@/lib/tenancy/get-site";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [site, directory, dev, session] = await Promise.all([getSite(), getDirectory(), devPreview(), currentSession()]);
  const signedIn = Boolean(session && site.type !== "unknown" && session.tenantId === site.tenant.id);
  return (
    <Shell site={site} directory={directory} dev={dev} signedIn={signedIn}>
      {children}
    </Shell>
  );
}
