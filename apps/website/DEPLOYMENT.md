# Deployment

The app is one Next.js project on Vercel. Domains stay registered at GoDaddy. This file is the DNS change list. Read the warning before editing anything.

Website changes are made in this directory, inside `nickzeus/NOCO-Ads-Co-EDDM`. The live Vercel project `noco-ads-platform` (team ZuTech Media) is still connected to Origin `chuck-gvlpv/NOCO-ads-platform`. In the Vercel project Git settings, connect `nickzeus/NOCO-Ads-Co-EDDM` and set Root Directory to `apps/website` in the same change. The Next.js app, the lockfile, and `vercel.json` are in this directory. The repository root is not a Next.js app, so a deploy from the repo root will not build the site and will not register the crons. Do not set the root directory while the project is still connected to Origin.

## Do not touch these records

The domains already receive mail and already have a Resend verification record. Leave all of the following exactly as they are:

- MX records (Microsoft 365, and Proofpoint if it sits in front of 365)
- TXT records used for SPF
- DKIM CNAMEs or TXT records for Microsoft 365 (`selector1._domainkey`, `selector2._domainkey`)
- Microsoft 365 verification TXT or CNAME records
- Proofpoint records
- SPF TXT records, and the Resend `send` subdomain MX record
- Any other TXT record you do not recognize, except `resend._domainkey` as described under Email domain verification

Add records. Do not rewrite a TXT or MX to “clean things up.”

The only website records to change are the ones that currently point the site at Manus. Today that is a CNAME on `www` to `cname.manus.space`. The apex may also be parked, forwarded, or pointed at an old A record. Replace only those website records.

## DNS at GoDaddy, per domain

Do this for each domain, one at a time. Wait until the first one answers over HTTPS before starting the next.

- nocoadsco.com
- oldtowndispatch.com
- foothillsflyer.com
- harmonyherald.net
- ramroundup.net

In the Vercel project, add the apex domain and `www`. Vercel shows the exact records it wants. Confirm them on that screen before saving anything at GoDaddy. As of the current Vercel docs, the usual pair is:

| Host | Type | Value |
| --- | --- | --- |
| `@` | A | `76.76.21.21` |
| `www` | CNAME | `cname.vercel-dns.com` |

If Vercel shows a different A record or asks for a new TXT on `_vercel`, use what Vercel shows. Adding that new TXT is fine. Editing an existing TXT is not.

At GoDaddy, for each domain:

1. Open DNS → Manage.
2. Find the `www` CNAME whose value is `cname.manus.space`. Change the value to `cname.vercel-dns.com`. Do not delete other CNAMEs.
3. If `@` has a website A record, parking record, or forwarding record, replace that website target with the A record Vercel shows. Do not change MX.
4. Turn off GoDaddy domain forwarding for the website if it is on. Forwarding can intercept the apex and break the new host. Leave email forwarding and MX alone.
5. Set the TTL to 600 seconds while you watch the cutover. Raise it after the site is stable.
6. In Vercel, set `www` to redirect to the apex. The app also redirects `www` to the apex and `http` to `https`, so a request still lands in one place if the host redirect is missed.

Do not add a CAA record that blocks Let’s Encrypt. Vercel provisions the certificate once the A and CNAME answer.

## Environment variables

Set these on the Vercel project. Do not commit real values.

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | App role, subject to row-level security. Use the pooler URL if the host has one. |
| `MIGRATE_URL` | Direct URL for the migration role that owns the tables. Prisma uses this as `directUrl`. |
| `SESSION_SECRET` | Long random string for magic-link session cookies. |
| `CRON_SECRET` | Bearer token Vercel Cron sends as `Authorization: Bearer …`. |
| `PAYMENTS_MODE` | `stripe` in production. `simulate` only for local demos. |
| `STRIPE_SECRET_KEY` | Stripe test secret, then the live secret when you are ready. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret from the webhook endpoint below. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Publishable key. The Checkout flow uses the hosted page, so this is unused by the current buttons, but keep it for a future embedded form. |
| `RESEND_API_KEY` | Resend API key. Set this in the Vercel project environment. Never commit it. |
| `EMAIL_FROM` | From address for Resend. Set it in Vercel. When empty, the app uses `NOCO Ads <info@mail.nocoadsco.com>`. |
| `EMAIL_REPLY_TO` | Reply-To. When empty, the app uses `info@nocoadsco.com`. |
| `AI_PROVIDER` | Optional. `openai` or `anthropic`. Empty means the three ads are built in preview mode. |
| `AI_API_KEY` | Optional provider key. Set it in Vercel. Never commit it. |
| `AI_MODEL` | Optional model name. Empty uses a small default for the chosen provider. |
| `CONTACT_EMAIL` | Public inbox seeded onto the tenant. `info@nocoadsco.com`. |
| `CONTACT_PHONE` | Public phone seeded onto the tenant. `(970) 803-8500`. |
| `OWNER_EMAIL` | Owner alerts only. `chuck@nocoadsco.com`. Not shown on public pages. |
| `ADMIN_EMAIL` | Seeded admin, only used by `npm run db:seed`. |
| `DEMO_ADVERTISERS` | Must stay `false` in production. |
| `APP_ORIGIN` | `https://nocoadsco.com`. Magic links are built from this. |

Apply the schema on the production database. Run these yourself with the Neon driver. They are safe to run more than once.

```bash
npx prisma migrate deploy
npm run db:rls
npm run db:seed
```

`migrate deploy` applies `20261207010000_category_ltv` (lifetime value, conflicts, category requests) and `20261214010000_issue_cycle` (print approval, comped spots, renewal holds). The SQL uses `IF NOT EXISTS` and ignores duplicate enum values. `db:seed` upserts Chuck's 75 categories, remaps old bookings by the slug map in `src/lib/categories/official.ts`, deactivates categories that are not on that list, and does not delete history. The daily cron `/api/cron/release-holds` (15:15 UTC) also creates the next months, releases renewal holds after the 14th, and emails Chuck on the 20th–22nd if a card is not ready.

Stripe stays in test mode until you switch it. Production needs `PAYMENTS_MODE=stripe`, `STRIPE_SECRET_KEY` (test secret `sk_test_...`), `STRIPE_WEBHOOK_SECRET` from the endpoint `https://nocoadsco.com/api/stripe/webhook`, and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_test_...`). The webhook events are `checkout.session.completed` and `checkout.session.expired`. Do not put a live secret in the project.

`db:rls` connects with `MIGRATE_URL` and installs the policies plus `list_directory()`. Run it again after a migration that adds a tenant-scoped table.

The app role needs `SELECT, INSERT, UPDATE, DELETE` on the tables and `EXECUTE` on `list_directory()`. The SQL file grants those.

## Stripe

Set these three values on the Vercel project:

| Name | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Secret key. Test mode until a real charge is intended. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Publishable key. Checkout currently uses Stripe's hosted page. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret from the endpoint below. |

Create the webhook endpoint:

`https://nocoadsco.com/api/stripe/webhook`

Subscribe to these events and no others:

- `checkout.session.completed` — confirms the deposit, the balance, or the subscription and advances the pipeline
- `checkout.session.expired` — releases an unpaid deposit hold

The handler reads `tenantId` and `paymentId` from the Checkout session metadata. A completed deposit keeps the category and the spot held through the print deadline and emails the onboarding link. A completed balance or subscription marks the placement paid. Social files are sent only after that payment and an approved ad. An expired deposit releases the cells and the category.

Products and prices are not created by hand in the Stripe dashboard. Run this once the secret key is set. It reads each market's ad sizes and creates a one-time price and a monthly price for each:

```bash
npm run stripe:products
```

The seeded prices are half $375, standard $600, and double $1,150. If a market's price was edited in admin, the script uses that amount instead. The $50 deposit is not a catalog product. Checkout sends it as its own one-time amount. Balance and subscription Checkout use the stored price ids when the script has written them, and otherwise send the same amount directly.

A subscription's recurring price is the full size price. The first invoice is reduced by the $50 deposit with a one-time coupon. Later invoices are the full price. No live secret belongs in git.

## Cron

`vercel.json` schedules three jobs, all once a day so they fit a daily cron limit:

- Monday 15:00 UTC: `/api/cron/weekly` emails each advertiser the last seven days of scans, views, calls, website taps, direction taps, and the busiest days.
- The 1st at 15:00 UTC: `/api/cron/monthly` sends the previous month.
- Every day at 15:15 UTC: `/api/cron/release-holds` drops deposits that were never paid.

Holds are also released when someone loads availability or starts a reservation, so a late cron does not leave a category stuck. Set `CRON_SECRET`. Vercel sends it as `Authorization: Bearer <CRON_SECRET>`.

If `RESEND_API_KEY` is missing, the same emails are stored as previews under Admin → Emails. If Resend rejects a send, including while `nocoadsco.com` is unverified, the message stays there with status Failed, the error text, and a Retry button. The request does not crash and the message is not discarded.

## Email domain verification

Outbound mail uses `info@mail.nocoadsco.com`. That subdomain is verified in Resend. The root domain cannot be the From address, so `EMAIL_FROM` stays on `mail.nocoadsco.com` and `EMAIL_REPLY_TO` stays `info@nocoadsco.com`.

The root domain's `resend._domainkey` TXT at GoDaddy still does not match the key Resend shows. Leave it alone unless you later decide to send from the root domain. The SPF record and the `send` subdomain MX are already fine. If you do replace the root selector:

1. In the Resend dashboard, open the `nocoadsco.com` domain.
2. Copy the TXT value Resend shows for `resend._domainkey`.
3. At GoDaddy, open DNS for `nocoadsco.com` and edit only the TXT record whose host is `resend._domainkey`. Replace its value with the one from Resend. Leave the SPF TXT and the `send` MX as they are.
4. Back in Resend, click Verify.

Sending does not wait on that root-domain check. Set `RESEND_API_KEY`, `EMAIL_FROM`, and `EMAIL_REPLY_TO` on Vercel. A rejected send stays in Admin → Emails with the error and a retry button.

## Adding a market

1. Admin → Markets → Add a market. Enter the name, apex domain, city, ZIPs, and household count.
2. The market gets the tenant's categories and the three sizes. Edit prices, category counts, and the cell size on the market page. Half and double dimensions update from the grid. The editor refuses a grid that does not fit the 12×9 card, and it refuses a cell-size change while ads are held or paid.
3. Add the domain in Vercel and at GoDaddy using the same A and `www` CNAME as above. Leave mail records alone.
4. No deploy is required for the new market to resolve, once DNS points at this project.

Carrier routes are an empty planning list until someone confirms them in the USPS EDDM tool. Do not invent route IDs. Two markets may name the same ZIP only when their routes do not overlap.

## Adding a tenant

Admin → Tenants, as a superadmin. Enter the company name, hub domain, region, and the first admin email. That inserts a tenant, the 16 starter categories (they are ordinary rows after that and can be renamed), and a tenant admin. Add markets under that company's hub domain. Brand colors default to the NOCO palette and can be edited in the database or a later admin pass. The new hub domain gets the same DNS treatment.

## Before the first real mailing

- Have a lawyer review the Terms and Privacy pages. They are marked draft.
- Confirm the tenant still has the public desk, `(970) 803-8500` and `info@nocoadsco.com`, and owner alerts at `chuck@nocoadsco.com`.
- Confirm carrier routes and household counts.
- Confirm the 5.7″ × 3.8″ double (or the computed size if the gutter changed) with the printer.
- Switch Stripe from test to live only after a test deposit, balance, and subscription have been walked through.
- Set `RESEND_API_KEY`, `EMAIL_FROM`, and `EMAIL_REPLY_TO` on Vercel. The sender defaults to `NOCO Ads <info@mail.nocoadsco.com>` and replies go to `info@nocoadsco.com`.
