# NOCO Ads Company

One repository for the shared Every Door Direct Mail business in Northern Colorado.
Each part of the business is its own section under `apps/`. Sections do not share
a package manager, a lockfile, or environment variables.

Website changes belong in `apps/website` in this repository. The live Vercel
project is `noco-ads-platform` on the ZuTech Media team. It is still connected
to Origin `chuck-gvlpv/NOCO-ads-platform`. Switch that project's Git connection
to `nickzeus/NOCO-Ads-Co-EDDM` and set Root Directory to `apps/website` before
pushes here replace the Origin deploys.

## apps/enrichment-pipeline

Business-data enrichment for outreach, plus an unfinished application scaffold.
The scaffold is not the live website.

The pipeline runs in Make.com. The scenario `Adds-Flyer-EDDM` watches new rows
in an Airtable `Input` table, looks the business up with Google Places, finds an
email with Hunter.io, categorizes it with OpenAI, assigns one of four Fort
Collins EDDM zones from the zip (`config/zones.json`, the same map as the
Make.com `zone-lookup` data store), and writes an `Enriched Data` row. Carrier
routes are in `config/fort-collins-eddm-routes.json`. The build checklist is
`docs/setup-checklist.md`. Nothing in this section calls those APIs from Node;
the scenario and the API keys live in Make.com.

`server/`, `web/`, and `shared/` are a pnpm workspace that was scaffolded for a
future product and then paused. `server` is an Express app with a `/health`
route on port 3001. `web` is a placeholder Next.js page on port 3000. There is
no auth, no database schema, and no campaign flow in this scaffold.

From `apps/enrichment-pipeline`:

```bash
pnpm install
pnpm dev
```

`pnpm type-check` and `pnpm build` check the scaffold. `pnpm dev` serves the
placeholder site on port 3000 and the API on port 3001. Copy `.env.example` to
`.env.local` before using real keys. Never commit those keys.

## apps/website

The production booking site. One Next.js app serves the company hub and four
market sites:

- nocoadsco.com
- oldtowndispatch.com
- foothillsflyer.com
- harmonyherald.net
- ramroundup.net

Advertisers reserve an exclusive category on a monthly postcard, pay a deposit
through Stripe Checkout (or a local simulated checkout), and finish creative,
placement, and a social pack in a portal. Postgres is the system of record
through Prisma. Production uses Neon. Auth is a magic link. Resend sends mail.
Vercel Cron hits `/api/cron/weekly`, `/api/cron/monthly`, and
`/api/cron/release-holds`.

This section matches Origin commit `f612871` on `main` of
`chuck-gvlpv/NOCO-ads-platform`
(`f6128712a6ff2cbb472699af724991355ba87f98`), plus the extended homepage film
already on this repo. Further website edits go here, not in the Origin repo.

The Vercel project must use Root Directory `apps/website`. That directory
holds `package.json`, the npm lockfile, and `vercel.json` (the weekly, monthly,
and hold-release crons). The repository root is not a Next.js app. A deploy
that leaves the root directory at the repo root will not build the site and
will not register those crons. Do not set that root directory while the
project is still connected to the Origin repo, which has the app at its root.

From `apps/website`, with Postgres 16 and the two roles in that section's
README:

```bash
cp .env.example .env
npm ci
npx prisma migrate deploy
npm run db:rls
npm run db:seed
npm run dev
```

The app listens on http://127.0.0.1:43123. Open `/?host=oldtowndispatch.com` to
preview a market. `.env.example` has variable names and local placeholders
only. `.env`, `.env.local`, `.env.development`, `.env.production`, and
`.env.test` are gitignored. Do not commit an API key or a token.

`npm ci` runs `prisma generate`. Generate completed here with no environment
variables set. `next build` also exits successfully, and every route is
dynamic, but while it collects page data Prisma logs that `DATABASE_URL` is
missing. Set `DATABASE_URL` and `MIGRATE_URL` (the local values in
`.env.example` are enough) before treating a build as clean. Do not invent
production keys to silence that log. The booking integration test in
`src/lib/booking/service.test.ts` needs a migrated database; the other tests
pass without one. Stripe, Resend, and the AI provider can stay empty: payments
then use the simulated checkout, and ad creatives render in preview mode.

## Adding a section

1. Create `apps/<name>/` with its own manifest, lockfile, and README.
2. Add a `.env.example` that lists variable names only. Keep real values out of git.
3. Leave the new section out of `apps/enrichment-pipeline/pnpm-workspace.yaml`
   unless the code is genuinely shared. The website uses npm. The pipeline
   scaffold uses pnpm. Mixing them in one workspace install is not required.
4. Say in this README what the section does and how to run it.

No code is shared between the sections today. Both know the same four Fort
Collins markets, but the zone file in the pipeline and the market rows in the
website are separate.
