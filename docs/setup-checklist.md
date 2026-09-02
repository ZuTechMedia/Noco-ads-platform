# Setup Checklist — Business Data Enrichment Automation

Source: Make.com automation plan (Dad's doc, 2026-09-01). Reorganized as a checklist,
with corrections noted where the original plan needs a fix before you build it.

## Accounts

- [ ] Make.com (free tier: 1,000 ops/month) — https://www.make.com/en/register
- [ ] Airtable (free tier: unlimited records) — https://airtable.com/signup
- [ ] Google Cloud / Maps Platform — https://console.cloud.google.com/
- [ ] Hunter.io (free tier: 50 searches/month) — https://hunter.io/users/sign_up
- [ ] Clearbit — **verify self-serve signup still exists** before relying on it (see README). If not available, drop Module 7 and rely on Google + Hunter.io only, or find an alternative enrichment API.
- [ ] OpenAI — https://platform.openai.com/ (add ~$10 credit)
- [ ] Apollo.io (optional) — confirm API access is included in whatever plan you pick; free tier is mostly UI, not API

Create these yourself — account creation and payment aren't something I can do on your behalf. Ping me once keys are in hand and I'll help wire them into Make.com or troubleshoot.

## Airtable base: "Larimer County Business Enrichment"

### `Input` table
- [ ] Business Name (single line text)
- [ ] Address (single line text)
- [ ] City (single line text)
- [ ] Status (single select: New / Processing / Enriched / Failed)
- [ ] Created Date (created time)

### `Enriched Data` table
- [ ] Business Name, Full Address, City, State, Zip Code (text)
- [ ] Phone (phone number), Website (URL)
- [ ] Owner Name, Owner Title (text), Email (email)
- [ ] Business Category (single select), Sub-Category (text)
- [ ] Best Zone (single select — see zone assignment note below)
- [ ] Facebook URL, LinkedIn URL, Yelp URL (URL)
- [ ] Rating, Review Count, Employee Count, Years in Business (number)
- [ ] Annual Revenue (text)
- [ ] Data Sources, Notes (long text)
- [ ] Enrichment Date (last modified time)
- [ ] Data Quality Score (number, 1–10)

## API keys to obtain

- [ ] Google Maps API key — enable **Places API** and **Geocoding API**, restrict to those two APIs
- [ ] Hunter.io API key
- [ ] Clearbit API key (`sk_...`) — if still obtainable
- [ ] OpenAI API key (`sk-...`)
- [ ] Apollo.io API key (optional)

Store these in Make.com's connection manager (per-service, encrypted) — not in Airtable
fields or plain text files. `.env.example` in this repo lists the names for reference only.

## Make.com scenario: "Business Data Enrichment — Main Flow"

1. [ ] **Trigger:** Airtable Watch Records — `Input` table, Status = New, limit 10
2. [ ] **Google Places — Find Place:** search by `{{Business Name}} {{Address}} {{City}} Colorado`
3. [ ] **Google Places — Get Details:** by `place_id`, fields include `formatted_phone_number,website,rating,user_ratings_total,address_components`
4. [ ] **Parse address components** into Street/City/State/Zip variables
5. [ ] **Extract domain** from website URL (strip `https://`/`http://`)
6. [ ] **Hunter.io domain-search:** email discovery by domain
7. [ ] **Clearbit company enrichment** (if account obtainable) — employee count, revenue, socials
8. [ ] **OpenAI — categorize business:** category + sub-category from name/types/website
9. [ ] **Zone assignment — deterministic, not AI.** Look up zip code (or lat/lng from step 3)
      against `config/zones.json` in this repo. Fill that file in with real USPS EDDM
      route boundaries first — see below.
10. [ ] **Data quality score:** weighted sum across phone/website/email/address/category present
11. [ ] *(Optional)* LinkedIn — Google `site:linkedin.com` search
12. [ ] **Write to `Enriched Data` table**
13. [ ] **Update `Input` record Status → Enriched**
14. [ ] **Error handler:** on failure, set Status → Failed, log error to Notes

## Before step 9 works: define zones

Pull actual carrier-route boundaries from the [USPS EDDM tool](https://eddm.usps.com/eddm/customer/routeSearch.action)
for Fort Collins, and fill in `config/zones.json` with the zip codes (or route IDs) that
belong to each of:

- Old Town Dispatch
- Ram Roundup (CSU area)
- Foothills Flyer
- Harmony Herald

Once that's filled in, zone assignment in Make.com becomes a simple lookup (Airtable
lookup table or a Make.com `switch`/`ifThen` on zip code) instead of an unreliable AI guess.

## Scheduling & activation

- [ ] Schedule scenario: every 15 min, 6 AM–10 PM
- [ ] Test with 1 record before activating
- [ ] Toggle scenario ON

## Daily use

- [ ] Add business names to `Input` (manually, or bulk CSV import) with Status = New
- [ ] Wait ~15–30 min
- [ ] Check `Enriched Data` table for completed records
