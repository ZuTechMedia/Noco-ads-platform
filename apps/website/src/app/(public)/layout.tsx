import { Shell } from "@/components/shell";
import { devPreview, getDirectory, getSite } from "@/lib/tenancy/get-site";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [site, directory, dev] = await Promise.all([getSite(), getDirectory(), devPreview()]);
  return (
    <Shell site={site} directory={directory} dev={dev}>
      {children}
    </Shell>
  );
}
