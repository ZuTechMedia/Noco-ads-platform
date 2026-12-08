# NOCO Ads

Multi-tenant site for a shared Every Door Direct Mail postcard company. One Next.js app serves the regional hub and every market domain. NOCO Ads Company is the launch tenant, with four Fort Collins markets.

## Why this stack

Postgres is the system of record, and Prisma is the way the app talks to it. Any Postgres host works: local Postgres, Neon, RDS, or Supabase. The schema, migrations, and row-level security policies live in this repo. Auth is a first-party magic link, so the app is not tied to Supabase Auth. Point `DATABASE_URL` at the database and run the migration plus `prisma/rls.sql`.

The runtime role (`noco_app`) cannot read another tenant's rows. Every request sets `app.tenant_id` inside a transaction. The migration role bypasses row-level security and is used for migrations, seed, and creating a new tenant. Public host lookup goes through a `SECURITY DEFINER` function that returns only brand and routing fields.

## How a request finds its site

`src/proxy.ts` reads the host header.

- `www` redirects to the apex.
- Plain `http` redirects to `https` (localhost is left alone).
- `nocoadsco.com` is the hub. `oldtowndispatch.com`, `foothillsflyer.com`, `harmonyherald.net`, and `ramroundup.net` are markets.
- On localhost, open `/?host=oldtowndispatch.com`. That sets a cookie and the rest of the session uses that domain. A bar at the bottom lists the five domains.

Each response sets its own title, description, Open Graph image, `sitemap.xml`, and `robots.txt`.

## Postcard geometry

The card is 12″ × 9″ landscape. The default cell is **2.8″ wide × 3.8″ tall**, in a 4 × 2 grid, with a 0.10″ gutter and a 1.00″ header band.

That orientation is the one that lets two half ads stack into a single cell. A half is 2.8″ × 1.9″. Two of them, with no gutter between them, are exactly 2.8″ × 3.8″. A 3.8″ × 2.8″ landscape cell cannot be filled by those halves, and four columns of 3.8″ cells do not fit a 12″ card. Cell size, gutter, columns, and rows are stored on the market. Half and double print sizes are computed from that grid:

- Half width = cell width. Half height = cell height / 2.
- Double width = 2 × cell width + gutter. Double height = cell height.

With the default gutter of 0.10″, a double is **5.7″ × 3.8″**. That matches the 3.8″ tall × 5.7″ wide size. If a market changes the gutter, the media kit shows the new number.

Sizes, prices, and how many categories a size holds are rows in `AdProduct`, per market:

| Size | Default price | Categories | Cells |
| --- | --- | --- | --- |
| Standard | $600 | 1 | one full cell |
| Half | $375 | 1 | top or bottom of one cell |
| Double | $1,150 | 2 | two side-by-side empty cells, including the gutter |

The deposit is $50. The balance is the size price minus the deposit. A category can be held by only one placement in an issue. A double holds two categories. Doubles are offered only when two adjacent cells on the same side and same row are completely free.

Go / no-go uses revenue, not a raw slot count. Break-even is 9 × that market's standard price ($5,400 at the launch price). A paid half counts as $375. A paid double counts as $1,150. Deposits alone do not flip the issue to Go.

## Run it locally

Postgres 16 is required. Create two roles and a database:

```sql
CREATE ROLE noco_owner LOGIN PASSWORD 'noco' BYPASSRLS CREATEDB;
CREATE ROLE noco_app LOGIN PASSWORD 'noco' NOSUPERUSER NOBYPASSRLS;
CREATE DATABASE nocoads OWNER noco_owner;
GRANT CONNECT ON DATABASE nocoads TO noco_app;
\c nocoads
GRANT USAGE, CREATE ON SCHEMA public TO noco_owner;
```

Then:

```bash
cp .env.example .env
npm install
npx prisma migrate deploy
npm run db:rls
npm run db:seed
npm run dev
```

The app is at [http://127.0.0.1:43123](http://127.0.0.1:43123).

Seed creates the NOCO tenant, 16 categories, four live markets, six planned markets, three ad sizes on each live market, and December 2026 (locked), January 2027, and February 2027 issues. No advertisers are booked. `DEMO_ADVERTISERS` must be the string `true` before a row with `isDemo` is shown, and the seed does not create any.

The dev admin login is `dev-admin@example.com` unless `ADMIN_EMAIL` is set. Request a magic link at `/admin/login` on the hub. In development the link is printed on the sign-in page. The public desk is `(970) 803-8500` and `info@nocoadsco.com`, stored on the tenant. Owner alerts go to `chuck@nocoadsco.com` and stay off the public pages. `EMAIL_FROM` defaults to `NOCO Ads <info@mail.nocoadsco.com>` and replies go to `info@nocoadsco.com`. `RESEND_API_KEY` is a Vercel environment variable and is never committed. A rejected send stays in Admin → Emails with the error and a retry button. After a deposit, the advertiser pipeline runs through onboarding, three print-size ads, placement on the postcard, and a social zip once the size is paid in full. Leave `AI_PROVIDER` and `AI_API_KEY` empty to build those ads in preview mode. `npm run stripe:products` creates Stripe prices from each market's half ($375), standard ($600), and double ($1,150) amounts.

Payments default to `PAYMENTS_MODE=simulate`. The pay page records the same state transition the Stripe webhook uses. Set `PAYMENTS_MODE=stripe` and the Stripe test keys to use Checkout.

## Tests

```bash
npm test
```

Covers host and tenant resolution, the half/double geometry, slot allocation and category exclusivity (including a parallel booking), deposit and balance webhook transitions, and scan / view / call tracking. Integration tests need the migrated database.

## Demo path

1. On Old Town Dispatch, reserve an open category and size.
2. Complete the test deposit.
3. Sign in to the portal with the magic link.
4. Upload a logo and generate three print-size mockups. Approve one.
5. Download the QR, open “Simulate a scan,” then return to the portal stats.
6. Generate the weekly email preview and download the social zip.
7. In admin, open the issue and download the 12×9 proof.

## Adding a market or a tenant

In admin, add a market with a domain, city, and ZIP list. The app copies the tenant's categories and the three sizes. Add the domain in the host's dashboard and at the registrar. No code change.

A superadmin can add another regional company under Admin → Tenants. That creates a hub domain, brand colors, the starter categories, and an admin user. Markets are added after that, the same way.
