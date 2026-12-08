# Architecture

This document describes the scaffold in `apps/enrichment-pipeline`. The
production website lives in `apps/website` and deploys from the Origin repo
`chuck-gvlpv/NOCO-ads-platform`, not from this scaffold.

## Monorepo layout

- `server/` — Express API, Drizzle ORM (Postgres), LangChain agents
- `web/` — Next.js 15 app (App Router), NextAuth, tRPC client
- `shared/` — types and constants shared between `server` and `web`

## Data flow

1. Business data is collected/enriched via the Make.com pipeline (see
   [../README.md](../README.md) and [../docs/setup-checklist.md](../docs/setup-checklist.md))
   into Airtable.
2. `server` will eventually own the Postgres database of record — Airtable is the
   staging/enrichment layer, not the long-term source of truth.
3. `web` serves admin and consumer-facing views on top of `server`'s API.

## To be filled in as the platform takes shape

- Auth model (NextAuth providers, roles: admin/consumer)
- Billing flow (Stripe products/prices, webhook handling)
- Agent responsibilities (`server/src/agents`)
