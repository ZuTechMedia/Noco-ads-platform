import Link from "next/link";
import { Postcard } from "@/components/postcard-view";
import { loadBoard } from "@/lib/booking/service";
import { monthName } from "@/lib/format";
import { currentPublication } from "@/lib/issues/calendar";
import { devPreview, getSite } from "@/lib/tenancy/get-site";
import { crossSiteHref } from "@/lib/tenancy/urls";
import { facesFor } from "@/lib/view/selectors";

export const metadata = { title: "Postcard archive" };

export default async function ArchivePage() {
  const site = await getSite();
  if (site.type === "unknown") return null;
  const [board, dev] = await Promise.all([loadBoard(site.tenant.id), devPreview()]);
  const current = currentPublication();
  const markets = site.type === "market" ? board.markets.filter((market) => market.id === site.market.id) : board.markets.filter((market) => market.status === "ACTIVE");
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-serif text-5xl">Postcard archive</h1>
      <p className="mt-3 max-w-2xl text-muted">Every past issue stays here: the digital card, and the printed mailer when Chuck has uploaded that PDF.</p>
      <div className="mt-8 grid gap-10">
        {markets.map((market) => {
          const past = board.issues.filter((issue) => issue.marketId === market.id && (issue.year < current.year || (issue.year === current.year && issue.month < current.month) || issue.status === "MAILED" || issue.status === "SENT_TO_PRINT"));
          if (!past.length) return <section key={market.id}><h2 className="font-serif text-3xl">{market.name}</h2><p className="mt-2 text-sm text-muted">No past issue yet.</p></section>;
          return (
            <section key={market.id}>
              <h2 className="font-serif text-3xl">{market.name}</h2>
              {past.map((issue) => {
                const face = facesFor(board, market.id, issue.id, { consumer: true });
                return (
                  <article key={issue.id} className="mt-6">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <h3 className="font-serif text-2xl">{monthName(issue.year, issue.month)} · {issue.status}</h3>
                      <div className="flex gap-4 text-sm">
                        {site.type === "hub" && market.domain ? <Link href={crossSiteHref(dev, market.domain, "/")}>Live market</Link> : null}
                        {issue.printPdfKey ? <a href={`/api/issue-file/${issue.id}`}>Printed mailer PDF</a> : <span>No printed PDF uploaded</span>}
                      </div>
                    </div>
                    {face ? <div className="mt-4"><Postcard config={face.config} title={market.name} monthLabel={monthName(issue.year, issue.month)} front={face.front} back={face.back} /></div> : null}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
