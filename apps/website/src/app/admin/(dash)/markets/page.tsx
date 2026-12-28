import Link from "next/link";
import { createMarket } from "@/app/actions/admin";
import { loadBoard } from "@/lib/booking/service";
import { getSite } from "@/lib/tenancy/get-site";

export const metadata = { title: "Markets" };

const ERRORS: Record<string, string> = {
  "1": "Check the name and the other fields.",
  domain: "Enter a bare domain such as example.com, with no https:// or path.",
  taken: "That domain or name is already in use by another site.",
};

export default async function MarketsAdmin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const error = ERRORS[(await searchParams).error ?? ""];
  const site = await getSite();
  if (site.type === "unknown") return null;
  const board = await loadBoard(site.tenant.id);
  return (
    <div>
      <h1 className="font-serif text-4xl">Markets</h1>
      {error ? <p role="alert" className="mt-3 text-sm text-red-800">{error}</p> : null}
      <ul className="mt-4 grid gap-2">
        {board.markets.map((market) => (
          <li key={market.id}><Link href={`/admin/markets/${market.id}`}>{market.name}</Link> <span className="text-sm text-[#5c564e]">{market.status} {market.domain ? `· ${market.domain}` : ""}</span></li>
        ))}
      </ul>
      <form action={createMarket} className="mt-8 grid max-w-lg gap-2 rounded-2xl bg-white p-4">
        <h2 className="font-serif text-2xl">Add a market</h2>
        <input name="name" required placeholder="Market name" className="h-10 rounded border px-2" />
        <input name="domain" required placeholder="domain.com" className="h-10 rounded border px-2" />
        <input name="city" required placeholder="City" className="h-10 rounded border px-2" />
        <input name="zips" placeholder="80521, 80524" className="h-10 rounded border px-2" />
        <input name="households" type="number" defaultValue={10000} className="h-10 rounded border px-2" />
        <button className="text-left text-sm font-semibold" type="submit">Create market</button>
      </form>
    </div>
  );
}
