# JazzCoda on Paddle — launch documentation

Last updated: December 17, 2026. Status: **pricing/legal pages merged to main
(7a9ca85, deploy pending); sandbox checkout integration built on branch
`paddle/checkout-sandbox`; nothing live, nothing charging, no real keys.**

## Decision

Guillermo chose **Paddle** over direct Stripe on Dec 17, 2026 ("configuremos
paddle"), with the option to migrate to Stripe later once he has his e.firma.

Why Paddle first:

- Paddle is the **merchant of record (MoR) / reseller**: it is the legal seller,
  invoices customers, collects and remits IVA/VAT/sales tax, and handles
  refunds, chargebacks and billing support. That means **no customer CFDI and
  no e.firma needed to start charging** (Guillermo does not want an e.firma yet).
- Target customer is the first-world payer (US/EU/Japan), Mexico included.
  For foreign-card USD sales, Paddle nets *more* than Stripe Mexico on yearly
  plans, because Stripe stacks international-card (+0.5%), currency conversion
  (+2%), Billing (+0.7%) and IVA on fees on top of 3.6% + MXN 3.
- The existing Stripe account stays unactivated as the fallback / future route.

## Fees and what Guillermo keeps

Paddle: **5% + $0.50 USD per transaction**, no monthly fee. Before his own
income tax:

| Plan | Price | Paddle fee | Guillermo keeps |
| --- | --- | --- | --- |
| Pro monthly | $6.99 | $0.85 | **$6.14** |
| Pro yearly | $49.00 | $2.95 | **$46.05** |
| Unlimited monthly | $9.99 | $1.00 | **$8.99** |
| Unlimited yearly | $79.00 | $4.45 | **$74.55** |

- Push **yearly** as the default (highlighted on the pricing page); monthly is
  the anchor. The fixed $0.50 hurts most on the $6.99 plan.
- Payouts are **monthly**, sent by the 15th once the balance passes **$100**.
  A USD wire (SWIFT) to a Mexican bank may cost **~$15 per payout**; Payoneer
  is the alternative. Noise at scale, noticeable for the first payouts.
- Paddle may flag sub-$10 products for a custom-pricing conversation during
  seller approval; the yearly-first catalogue is the answer.

## Prices (must match the Paddle catalogue exactly)

| Plan | Insights/day | USD monthly | USD yearly |
| --- | --- | --- | --- |
| Free | 1 | $0 | $0 |
| Pro | 10 | $6.99 | $49 |
| Unlimited | Unlimited | $9.99 | $79 |

Source of truth in code: `src/lib/pricing.js`. If a price changes, change it
there **and** in Paddle before checkout opens — Paddle review compares the
public page against the catalogue.

## What was built (branch `paddle/pricing-legal-pages`, Dec 17, 2026)

- **Public pricing page** `/pricing/` (EN) and `/es/pricing/` (ES), signed-out,
  static: Free/Pro/Unlimited, yearly highlighted as best value, USD prices,
  "taxes may apply", Paddle merchant-of-record note, renewal/cancellation note,
  links to Terms/Refund/Privacy, contact email. Checkout buttons are
  **disabled ("Checkout coming soon")** — no Paddle products exist yet and no
  price IDs were invented. Added to `sitemap.js`.
- **Terms of Service** (in `/legal/#legal-public-terms`, EN+ES): operator
  Guillermo López García, Zapopan, Jalisco, México; plan limits; Paddle as
  merchant of record/reseller; USD pricing, taxes may apply; auto-renewal and
  cancellation keeping access to period end.
- **Refund Policy** (new `/legal/#legal-public-refunds`, EN+ES): **14-day full
  refund on the first paid subscription purchase** (matches Paddle's buyer
  window), renewals cancellable anytime, renewal refunds case by case,
  statutory consumer rights preserved.
- **Privacy Policy** (`/legal/#legal-public-privacy`): draft badge and
  "operator address pending" removed; operator named with city/state/country
  (no home address published); Stripe wording replaced with Paddle (MoR
  collects payment details; JazzCoda stores only customer/subscription IDs,
  plan, amount, dates, status — never full card numbers).
- Public membership copy (`MembershipPage`, `PlanComparison`) now says Paddle
  instead of Stripe and "Checkout coming soon". The legacy Stripe backend
  (`server/api/billing.php`, `docs/billing.md`) is untouched but **must not be
  enabled for live sales**; it is superseded by the Paddle integration below.
- Tests: `tests/paddle-pricing.test.js` guards prices, MoR wording, disabled
  checkout and no invented price IDs; `tests/legal.test.js` updated.

## Checkout integration built (branch `paddle/checkout-sandbox`, Dec 17, 2026)

Ready for sandbox the moment Guillermo creates the catalogue and config:

- **Frontend:** Paddle.js overlay from `/pricing/` (EN+ES) and `/plans/`.
  Buttons stay disabled ("Checkout coming soon") until the server reports a
  complete configuration; then signed-in users get yearly/monthly overlay
  checkout, signed-out visitors are sent to Google sign-in first. Checkout
  passes `customData.jazzcoda_user_id` + email so webhooks map the payment
  to the JazzCoda account. No price IDs or tokens are hard-coded.
- **Server** (`server/api/paddle.php`): `action=paddle-config` (public
  client token + price IDs only, sandbox restricted to master admin /
  `PADDLE_TEST_USER_IDS`), `action=paddle-webhook` (Paddle-Signature
  HMAC-SHA256 over `ts:raw-body`, timestamp tolerance, event idempotency,
  out-of-order guard), `action=paddle-portal` / `billing-portal`
  (authenticated customer-portal session minted per click, customer ID from
  the signed-in account only).
- **Webhooks handled:** `subscription.created`, `subscription.updated`,
  `subscription.canceled`, `transaction.completed` (reconciles the
  subscription through the Paddle API). Price ID → tier mapping:
  Pro prices → `pro`, Unlimited prices → internal `premium`. Scheduled
  cancellation keeps access to period end; canceled/past-due drops to Free.
  A browser redirect alone never grants access.
- **Storage:** migration `server/sql/006_paddle_billing.sql`
  (`jazzbook_paddle_billing` keyed by user + environment, so sandbox can
  never leak into live access; `jazzbook_paddle_events` for idempotency).
  Import it after 005 before enabling checkout.
- **Config names** (private server config / environment only, never git or
  chat): `PADDLE_ENVIRONMENT` (`sandbox`|`live`),
  `PADDLE_CHECKOUT_ENABLED` (1/true), `PADDLE_CLIENT_TOKEN`,
  `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_PRO_MONTHLY`,
  `PADDLE_PRICE_PRO_YEARLY`, `PADDLE_PRICE_UNLIMITED_MONTHLY`,
  `PADDLE_PRICE_UNLIMITED_YEARLY`, optional `PADDLE_TEST_USER_IDS`.
  Sandbox values must match sandbox prefixes (`test_`, `pdl_sdbx_`) and
  live values live prefixes, or checkout refuses to open.
- **Lifetime Core:** USD 149 paid once, configured through
  `PADDLE_PRICE_LIFETIME_CORE` (a non-recurring Paddle price).
  Import `server/sql/007_lifetime_core.sql` after 006. Existing subscriptions
  continue working even if the one-time price is not yet configured.
  Keep the current `PADDLE_CHECKOUT_ENABLED` setting. When the price, schema,
  and current Paddle environment are ready, the one-time checkout appears.
  A verified completed transaction stores an independent lifetime entitlement,
  purchase time and feature snapshot cutoff. A subscription can coexist with
  it; when recurring access expires the lifetime entitlement remains.
  Lifetime Core has 10 distinct Insights songs per day with the existing
  advanced learning levels and playback following. All new premium
  features must specify a UTC release timestamp and use
  `canUseReleasedFeature(account, releasedAt)` in the client and
  `account_feature_allowed(user, releasedAt)` in server-side access checks.
- **Tests:** `tests/paddle-checkout.test.js` with mocked payloads (config
  gating, signatures, activate/update/cancel/dedupe, overlay options, no
  committed credentials).

## Guillermo's steps (only he can do these — approval/identity actions)

Nothing below needs to be sent in chat: passwords, ID documents, API keys
and webhook secrets go only into Paddle's pages and the private server
config.

### 1. Deploy what is already merged
Deploy main (7a9ca85) to HostGator so `/pricing/`, Terms, Refund and
Privacy are live on https://jazzcoda.com — Paddle reviews the live site.
Import `006_paddle_billing.sql` when the checkout branch is merged/deployed.

### 2. Create the Paddle sandbox account (testing, no real money)
- Sign up: https://sandbox-login.paddle.com/signup (separate from live;
  confirm email, turn on 2FA). Guide: https://developer.paddle.com/sdks/sandbox/
- **Catalog > Products:** create exactly two products, tax category **SaaS**:
  - `JazzCoda Pro` — "10 Harmony Insights per day, full chart library and
    backing trio." Prices: **$6.99 USD monthly**, **$49 USD yearly**.
  - `JazzCoda Unlimited` — "Unlimited Harmony Insights, full chart library
    and backing trio." Prices: **$9.99 USD monthly**, **$79 USD yearly**.
  No trial, quantity 1, tax mode: account setting (prices exclude tax;
  Paddle calculates it at checkout). Copy each `pri_...` price ID.
- **My account > Settings > Authentication:** create a client-side token
  (`test_...`) and an API key (`pdl_sdbx_...`) with subscription read +
  customer portal session write permissions.
- **Checkout > Checkout settings:** set the default payment link to
  `https://jazzcoda.com/pricing/` (sandbox needs no domain approval).
- **Developer tools > Notifications:** new destination
  `https://jazzcoda.com/api/index.php?action=paddle-webhook`, subscribe to
  `subscription.created`, `subscription.updated`, `subscription.canceled`,
  `transaction.completed`. Copy the destination secret (`pdl_ntfset_...`).
- Put the sandbox values into the private server config / environment
  (names above), `PADDLE_ENVIRONMENT=sandbox`,
  `PADDLE_CHECKOUT_ENABLED=1`, then tell Muse "sandbox listo" — Muse runs
  the test purchase with a Paddle test card, checks entitlement on/off,
  portal cancel and refund, without asking for any secret.

### 3. Create the live seller account + verification
- Sign up: https://vendors.paddle.com/signup — individual / sole trader,
  country **Mexico**, product: JazzCoda software subscription,
  website https://jazzcoda.com. Turn on 2FA.
  Checklist: https://developer.paddle.com/build/go-live-checklist/
- **Identity verification** (only on Paddle/Sumsub pages): government ID
  (INE or passport) and proof of address if asked. Individuals skip
  business verification.
- **Domain review:** My account > Settings > Website approval > add
  `jazzcoda.com` and submit (needs step 1 deployed; manual review is
  estimated at 5–7 business days). Then set the live default payment link
  to `https://jazzcoda.com/pricing/`.
- **Payouts:** Mexican bank account via SWIFT (possible ~$15 fee) or
  Payoneer; threshold $100, monthly payout by the 15th. Enter bank details
  only in Paddle.
- **Tax settings:** confirm balance currency USD and that Paddle collects
  sales tax/VAT as merchant of record; give Paddle your Mexican tax ID
  (RFC) only in its dashboard if it asks.

### 4. Recreate the catalogue in live + switch config
Same two products/prices as sandbox, live client token (`live_...`), live
API key (`pdl_live_...`), live notification destination with the same
webhook URL/events and its own secret. Replace the server config values,
set `PADDLE_ENVIRONMENT=live`, keep `PADDLE_CHECKOUT_ENABLED` off until
Muse verifies, then one real purchase with Guillermo's own card
(unlock → portal cancel → refund → access drops) before announcing.

### 5. SAT (before first live sales)
Change status online with RFC + Contraseña (no e.firma for the aviso):
keep Sueldos y salarios, add the software activity, RESICO if the contador
confirms. Paddle removes customer invoicing/CFDI, **not** Mexican income
tax: declare payout income monthly. Confirm activity clave, RESICO
obligations and e.firma/buzón deadlines with a contador. Do the aviso
right before first sales to avoid months of zero declarations.

## Migrating to Stripe later (after e.firma)

- No lock-in: Paddle has no permanence contract or exit penalty. Stop selling
  via Paddle, activate Stripe, swap the checkout + webhook code (hours of work).
- **Caveat:** active Paddle subscribers do **not** transfer automatically —
  Paddle is the legal seller and holds the cards. Customers must re-subscribe
  in Stripe; with yearly plans, let Paddle terms expire and renew in Stripe,
  honouring their price. Email them ahead of time.
- With e.firma/CSD, direct Stripe then requires CFDI invoicing and IVA
  handling by Guillermo; compare net fees again at that point (Stripe wins
  mainly on Mexican-card MXN sales).

## Open items

- [ ] Confirm support contact email: pages currently use the existing
  `guillermolopezdev@gmail.com` from `src/lib/legal.js`. Consider a dedicated
  `support@jazzcoda.com` before Paddle review.
- [ ] Operator address: only city/state/country published (Zapopan, Jalisco,
  México). Decide whether Paddle or Mexican privacy law needs a fuller postal
  address; do not publish a home address without Guillermo's explicit OK.
- [ ] Confirm final prices are the ones above before creating Paddle products.
- [ ] Contador check: RESICO activity clave + how Paddle payouts are declared.
- [ ] Decide MXN localized pricing later (earlier idea: Pro 599 / Unlimited
  899 MXN per year) — Paddle can localize; keep USD catalogue as reviewed.
