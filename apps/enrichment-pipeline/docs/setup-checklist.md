# Setup Checklist — Business Data Enrichment Automation

Source: Make.com automation plan (Dad's doc, 2026-09-01). Reorganized as a checklist,
with corrections noted where the original plan needed a fix.

## Accounts

- [x] Make.com (free tier: 1,000 ops/month)
- [x] Airtable (free tier: unlimited records)
- [x] Google Cloud / Maps Platform
- [x] Hunter.io (free tier: 50 searches/month)
- [x] ~~Clearbit~~ — dropped (2026-09-16): no self-serve signup exists anymore, fully folded into HubSpot. Relying on Google + Hunter.io.
- [x] OpenAI (pay-as-you-go credit)
- [ ] Apollo.io (optional) — skipped for now; API access needs a paid plan

Accounts and payment details are set up by you, not by Claude.

## Airtable base: "Larimer County Business Enrichment"

### `Input` table
- [x] Business Name (single line text)
- [x] Address (single line text)
- [x] City (single line text)
- [x] Status (single select: New / Processing / Enriched / Failed) — default should be `New`
- [x] Created Date (created time)

### `Enriched Data` table
- [x] Business Name, Full Address, City, State, Zip Code (text)
- [x] Phone (phone number), Website (URL)
- [x] Owner Name, Owner Title (text), Email (email)
- [x] Business Category (single select), Sub-Category (text)
- [x] Best Zone (single select: Old Town Dispatch / Ram Roundup / Foothills Flyer / Harmony Herald)
- [x] Facebook URL, LinkedIn URL, Yelp URL (URL) — no data source right now, will stay blank
- [x] Rating, Review Count, Employee Count, Years in Business (number) — Employee Count / Years in Business have no source
- [x] Annual Revenue (text) — no source
- [x] Data Sources, Notes (long text)
- [x] Enrichment Date (last modified time)
- [ ] Data Quality Score — plan: change to an Airtable **Formula** field computed from the row (no Make.com step needed):
      `IF({Phone},2,0)+IF({Website},2,0)+IF({Email},2,0)+IF({Full Address},1,0)+IF({Business Category},1,0)+IF({Best Zone},1,0)+IF({Rating},1,0)`

## API keys

- [x] Google Maps API key (Places + Geocoding, restricted)
- [x] Hunter.io API key
- [x] OpenAI API key
- [ ] Apollo.io API key (optional, skipped)

Keys live in Make.com's connection manager, or in the module URLs/headers for plain
HTTP modules — never in Airtable fields or this repo. `.env.example` lists names only.
Still to do: set a Google Cloud budget alert and an OpenAI monthly usage limit.

## Make.com scenario: "Adds-Flyer-EDDM"

1. [x] **Trigger:** Airtable Watch Records — `Input` table, Status = New
2. [x] **Google Places — Find Place** (search by business name + address + city)
3. [x] **Google Places — Place Details** (HTTP call: phone, website, rating, review count)
4. [x] **Zip/State** — parsed from the Find Place Formatted Address with `substring(...)` (State can just be typed `CO`)
5. [x] **Domain** — Hunter runs against the website domain
6. [x] **Hunter.io Domain Search** (not Email Finder — that one needs a person's name)
7. ~~Clearbit~~ — dropped
8. [x] **OpenAI categorize** — GPT-4.1 mini, returns `{"category","sub_category"}` JSON
9. [x] **Zone assignment** — Data Store `zone-lookup` (zip → zone), runs before the Airtable write
10. [ ] **Data quality score** — Airtable formula field (see above)
11. ~~LinkedIn search~~ — skipped (optional)
12. [x] **Write to `Enriched Data`** (Airtable Create a record) — confirm all fields are mapped on a test run
13. [ ] **Update `Input` record Status → Enriched** (otherwise the same row is re-processed every 15 min)
14. [ ] **Error handling** — Hunter: resume on error (no website = no domain); Find Place / Place Details / zone-lookup: set `Input` Status → Failed. A zip outside the five lookup zips produces no zone-lookup output and stops the run, so it needs a handler too.

Gotchas learned: Make functions typed as plain text don't run — insert them as function
chips from the Functions panel (or wrap in `{{ }}`).

## Zones

Real Fort Collins carrier-route data is in `config/fort-collins-eddm-routes.json`
(162 routes across 80521, 80524, 80525, 80526, 80528; pulled 2026-09-16 from the USPS
EDDM tool).

`config/zones.json` treats zones as marketable areas, not mailing boundaries, so 80521 is
in both Ram Roundup and Old Town Dispatch (decided 2026-12-09). The Make.com `zone-lookup`
Data Store holds one zone per zip and still returns Ram Roundup for 80521:

| Zip | Zone |
|---|---|
| 80521 | Ram Roundup and Old Town Dispatch |
| 80524 | Old Town Dispatch |
| 80525 | Harmony Herald |
| 80526 | Foothills Flyer |
| 80528 | Harmony Herald |

This is zip-level only. Old Town Square sits on the 80521/80524 boundary at College Ave,
which is why 80521 sits in both zones. Refine to route-level (`route_ids`) later if needed.

## Scheduling & activation

- [ ] Test with 3–4 varied rows (normal, no website, outside the five zips) before activating
- [ ] Schedule scenario: every 15 min
- [ ] Toggle scenario ON

## Daily use

- [ ] Add business names to `Input` (manually, or bulk CSV import) with Status = New
- [ ] Wait ~15–30 min
- [ ] Check `Enriched Data` table for completed records
