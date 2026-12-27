# Launch checklist

Steps that code cannot do for you. Work through them on the Vercel project
`noco-ads-platform` (Root Directory `apps/website`) before the first real
advertiser books. Each item says what breaks if it is skipped.

## 1. Database (Neon)

- [ ] Run the new migration against production: from `apps/website`, with
      `MIGRATE_URL` pointing at the production owner role,
      `npx prisma migrate deploy`. It adds the `StoredFile` table.
      Skipped: logo uploads, ad generation, social zips, and printed-PDF
      uploads fail on Vercel.
- [ ] Re-run `npm run db:rls` (or `psql "$MIGRATE_URL" -f prisma/rls.sql`) so
      the runtime role has grants on every table, including `StoredFile`.
- [ ] `DATABASE_URL` uses Neon's **pooled** connection string (host contains
      `-pooler`). Serverless functions open many connections.
- [ ] `MIGRATE_URL` (owner role) is set on Vercel. Admin → Tenants needs it.

## 2. Payments (Stripe)

- [ ] `PAYMENTS_MODE=stripe` in **Production**. In production the site now
      refuses simulated payments, so if this is missing the pay page tells
      customers to call the desk instead of charging them.
- [ ] `STRIPE_SECRET_KEY` (live `sk_live_…` for launch; test key on Preview).
- [ ] Stripe webhook endpoint `https://nocoadsco.com/api/stripe/webhook`
      listening to `checkout.session.completed` and `checkout.session.expired`.
      Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
      Skipped: customers are charged but the site never records the payment.
- [ ] Do one real $50 deposit end to end with a live card, then refund it in
      the Stripe dashboard.
- [ ] Monthly subscriptions are **not offered** at launch. The webhook does not
      record renewals, failed payments, or cancellations, so the portal only
      offers "Pay the balance". The How it works page still mentions a monthly
      subscription; reword it or leave it until subscriptions are built.

## 3. Email (Resend)

- [ ] `RESEND_API_KEY` set in Production.
- [ ] Sending domain `mail.nocoadsco.com` verified in Resend (SPF and DKIM DNS
      records). Skipped: sign-in links never arrive. Sign-in now shows
      "could not send" instead of a false "check your inbox".
- [ ] Send yourself a sign-in link from each of the five domains.

## 4. Secrets and settings

- [ ] `SESSION_SECRET`: a long random string (32+ characters), Production only.
- [ ] `CRON_SECRET`: a long random string. Without it the weekly and monthly
      reports and the expired-hold sweep never run.
- [ ] `APP_ORIGIN=https://nocoadsco.com`. This is now only a fallback; each
      domain builds its own links.
- [ ] Leave `ALLOW_SIMULATED_PAYMENTS` unset in Production.
- [ ] Optional for previews: `PREVIEW_DEFAULT_HOST=oldtowndispatch.com` on the
      Preview environment. `*.vercel.app` preview URLs then render a market
      (add `?host=ramroundup.net` to switch) so a pull request can be clicked
      through before merge. Preview uses simulated payments.

## 5. Domains

- [ ] All five apex domains plus their `www.` are attached to the project:
      nocoadsco.com, oldtowndispatch.com, foothillsflyer.com,
      harmonyherald.net, ramroundup.net.
- [ ] Each one loads its own brand over https.

## 6. Smoke test on the live site (about 15 minutes)

1. On ramroundup.net, open Availability, click through to login, enter a new
   email, and use **Create account**. The link arrives and lands you on
   availability.
2. Reserve a category, pay the $50 deposit with a real card, and refund it in
   Stripe afterwards.
3. In the portal, finish onboarding with a phone photo and a logo. Three ads
   appear **with readable text** (the fonts are bundled now).
4. Approve one, then check that **Pay the balance** appears on the portal home.
5. In admin, open the issue and download the 12×9 proof.

## Adding a market or franchise later

- Admin → Markets → add a market. Type the bare domain (`example.com`). Pasted
  URLs are cleaned up, and a domain already in use is refused.
- Attach the domain in Vercel and at the registrar. No code change.
- Known gaps before a second **franchise** (another company with its own hub
  domain) goes live: emails still send From the NOCO address (`EMAIL_FROM` is
  global), the hub home page copy says "Fort Collins", and new markets get the
  generic theme. See the pull request notes.
