import { redirect } from "next/navigation";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Digital postcard" };

export default async function PostcardPage() {
  const site = await getSite();
  if (site.type !== "market") {
    return <div className="mx-auto max-w-3xl px-4 py-16"><h1 className="font-serif text-4xl">Open a market site to see its postcard.</h1></div>;
  }
  redirect("/");
}
