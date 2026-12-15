# Enrichment pipeline

This directory is the enrichment-pipeline section of the NOCO Ads Company repo.
Run every command below from `apps/enrichment-pipeline`. The live booking
website is a separate section at `apps/website` (see the repo root README). It
is not the `web/` package in this folder.

Two parts live here:

1. **Enrichment pipeline** — Make.com + Airtable automation that builds a
   database of Larimer County businesses (name, address, contact info,
   category, EDDM zone) for outreach.
2. **Platform scaffold (`server`/`web`/`shared`)** — an unfinished Next.js +
   Express/Postgres sketch. No auth, database schema, or real routes yet.
   Building it out is on hold. It is not the site that serves nocoadsco.com.

## Status

Enrichment pipeline: accounts, API keys, Airtable base, and the Make.com scenario
(Airtable trigger → Google Places → Hunter.io → OpenAI categorization → zone lookup →
Airtable write) are built and tested end to end on a few records. Not yet done: set the
`Input` record to Enriched after processing, error handling, data quality score, and
turning the scenario on. Details in [docs/setup-checklist.md](docs/setup-checklist.md).

Platform: monorepo scaffold boots locally (`pnpm dev` serves the web app on :3000 and
the API `/health` on :3001). No auth, database schema, or real routes yet, and
Docker Compose hasn't been tested. Building this out is on hold until the enrichment
pipeline is in regular use; see [docs/SETUP.md](docs/SETUP.md).

## Stack

**Enrichment pipeline**
- **Make.com** — automation/orchestration (no-code)
- **Airtable** — data storage (`Input` and `Enriched Data` tables)
- **Google Maps Places + Geocoding API** — address/phone/website/rating lookup
- **Hunter.io** — email discovery
- **OpenAI** — business categorization (GPT-4.1 mini, returns category + sub-category as JSON)
- **Zone assignment** — deterministic zip lookup via a Make.com Data Store (`zone-lookup`), not AI-guessed (see below)

**Platform**
- **server/** — Express, Drizzle ORM (Postgres), LangChain agents, Stripe, Resend, S3
- **web/** — Next.js 15 (App Router), NextAuth, tRPC
- **shared/** — types/constants shared across `server` and `web`

## Known plan corrections

The original setup doc (from Dad) had a few issues worth knowing before building:

1. **Clearbit is dropped, confirmed.** Checked clearbit.com directly (2026-09-16) —
   it's fully absorbed into HubSpot now, no self-serve signup exists anymore, only
   "customer login." Don't build around it; rely on Google + Hunter.io for now.
2. **Zone assignment must not be LLM-guessed.** Asking GPT to guess which EDDM zone
   an address falls in (Old Town / Ram Roundup / Foothills / Harmony) is unreliable —
   it doesn't know Fort Collins street-level geography. EDDM zones should come from
   actual USPS carrier route boundaries (via the [USPS EDDM tool](https://eddm.usps.com/eddm/customer/routeSearch.action)),
   mapped to zip codes or lat/lng bounds, and looked up deterministically. See
   `config/zones.json` (marketable zones, zip-level; 80521 is in both Ram Roundup and Old Town Dispatch as of 2026-12-09) and
   `config/fort-collins-eddm-routes.json` (real route data pulled 2026-09-16).
   Old Town Square sits on the 80521/80524 boundary, so 80521 is in both zones. Refine to
   route-level later if it matters.
3. **Facebook Graph `pages/search`** requires an approved Facebook App with specific
   permissions — it won't work as a bare HTTP call with just an access token.
4. **Apollo.io people-search API** is generally paid-plan only; free tier is UI-based.
5. **Yelp Fusion API** has attribution/display requirements for commercial use.

## Project layout

Paths below are relative to this directory (`apps/enrichment-pipeline`).

- `server/`, `web/`, `shared/` — the pnpm monorepo (platform scaffold)
- `docs/setup-checklist.md` — enrichment pipeline build checklist (Make.com scenario, Airtable schema, API keys)
- `docs/SETUP.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`, `docs/AGENTS.md`, `docs/API.md` — platform docs
- `config/zones.json` — EDDM zone → zip code mapping (marketable zones; 80521 is in two; the Make.com `zone-lookup` Data Store has one zone per zip)
- `config/fort-collins-eddm-routes.json` — real carrier-route data pulled from USPS (2026-09-16)
- `config/business-categories.json` — Google place type → category table; unused for now (OpenAI does categorization), kept as a possible free pre-filter
- `docker-compose.yml` — local Postgres/Redis/backend/frontend
- `.env.example` — every API key/env var this project needs (never commit real keys)
