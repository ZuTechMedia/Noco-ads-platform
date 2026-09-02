# NOCO Ads Platform

Enterprise EDDM advertising platform for Northern Colorado, plus the business
data enrichment pipeline that feeds it. Two parts living in one repo:

1. **Enrichment pipeline** — Make.com + Airtable automation that builds a
   database of Larimer County businesses (name, address, contact info,
   category, EDDM zone) for outreach.
2. **Platform (`server`/`web`/`shared`)** — the actual product: a Next.js app
   + Express/Postgres API for running EDDM campaigns, billing, etc.

## Status

Enrichment pipeline: no accounts or Make.com scenario built yet — see
[docs/setup-checklist.md](docs/setup-checklist.md).

Platform: monorepo scaffold only (no `pnpm install` run yet — Node.js/pnpm
aren't installed on this machine). Nothing runs yet; see
[docs/SETUP.md](docs/SETUP.md).

## Stack

**Enrichment pipeline**
- **Make.com** — automation/orchestration (no-code)
- **Airtable** — data storage (`Input` and `Enriched Data` tables)
- **Google Maps Places + Geocoding API** — address/phone/website/rating lookup
- **Hunter.io** — email discovery
- **OpenAI** — business categorization
- **Zone assignment** — deterministic, not AI-guessed (see below)

**Platform**
- **server/** — Express, Drizzle ORM (Postgres), LangChain agents, Stripe, Resend, S3
- **web/** — Next.js 15 (App Router), NextAuth, tRPC
- **shared/** — types/constants shared across `server` and `web`

## Known plan corrections

The original setup doc (from Dad) had a few issues worth knowing before building:

1. **Clearbit** was acquired by HubSpot and folded into "Breeze Intelligence" — the
   standalone self-serve API signup this doc assumes may not exist anymore. Confirm
   you can actually get an API key before wiring it in.
2. **Zone assignment must not be LLM-guessed.** Asking GPT to guess which EDDM zone
   an address falls in (Old Town / Ram Roundup / Foothills / Harmony) is unreliable —
   it doesn't know Fort Collins street-level geography. EDDM zones should come from
   actual USPS carrier route boundaries (via the [USPS EDDM tool](https://eddm.usps.com/eddm/customer/routeSearch.action)),
   mapped to zip codes or lat/lng bounds, and looked up deterministically. See
   `config/zones.json`.
3. **Facebook Graph `pages/search`** requires an approved Facebook App with specific
   permissions — it won't work as a bare HTTP call with just an access token.
4. **Apollo.io people-search API** is generally paid-plan only; free tier is UI-based.
5. **Yelp Fusion API** has attribution/display requirements for commercial use.

## Project layout

- `server/`, `web/`, `shared/` — the pnpm monorepo (platform code)
- `docs/setup-checklist.md` — enrichment pipeline build checklist (Make.com scenario, Airtable schema, API keys)
- `docs/SETUP.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`, `docs/AGENTS.md`, `docs/API.md` — platform docs
- `config/zones.json` — EDDM zone → zip code / boundary mapping (fill in with real USPS route data)
- `docker-compose.yml` — local Postgres/Redis/backend/frontend
- `.env.example` — every API key/env var this project needs (never commit real keys)
