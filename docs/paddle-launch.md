# JazzCoda on Paddle — launch documentation

Last updated: December 17, 2026. Status: **site prepared for Paddle domain
review; checkout not yet integrated; nothing live, nothing charging.**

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

## Guillermo's next steps (only he can do these)

1. **Review and merge this branch**, then deploy as usual (never done without
   his OK). Paddle reviews the *live* site, so pages must be public first.
2. **Create the Paddle seller account** at paddle.com as individual / sole
   trader, country Mexico; turn on 2FA. Identity verification (INE/passport,
   proof of address if asked) happens only on Paddle's pages — never send
   documents or passwords in chat.
3. **Submit jazzcoda.com for domain review** once the pages are live
   (manual review estimated 5–7 business days). The site must show product
   description, pricing matching the catalogue, and Terms/Refund/Privacy
   reachable in navigation with the operator name in Terms — now satisfied.
4. **Payout settings**: Mexican bank via SWIFT (possible $15 fee) or Payoneer;
   $100 threshold, monthly payout by the 15th.
5. **SAT**: change status online (RFC + Contraseña, no e.firma for the aviso):
   keep Sueldos y salarios, add the software activity, RESICO if the contador
   confirms. Paddle removes customer invoicing, **not** Mexican income tax:
   payout income must be declared monthly. Confirm activity clave, RESICO
   obligations and e.firma/buzón deadlines with a contador before first sales.
   Timing: the aviso is due within the month after the activity starts, so do
   it right before first sales to avoid months of zero declarations.

## Checkout integration (next coding step, sandbox first)

1. In Paddle **sandbox**, create products/prices exactly as the table above
   (yearly first). Note the price IDs (`pri_...`) — they go in server config,
   never hard-coded from guesses.
2. Frontend: Paddle.js overlay checkout from `/pricing/` and `/plans/`,
   passing the JazzCoda user ID as custom data so webhooks can map the
   subscription to the account. Enable the disabled buttons only then.
3. Server: webhook endpoint (PHP, alongside `server/api/`) verifying the
   Paddle signature, handling `subscription.created/updated/canceled`,
   `transaction.completed`, `transaction.payment_failed` and adjustments/
   refunds; map price ID → tier (Free/Pro/Unlimited; internal Unlimited ID is
   `premium` today — keep or migrate deliberately) and store customer/
   subscription IDs, status and period end. A browser redirect alone never
   grants access; only verified webhooks/reconciliation do.
4. Customer portal link for cancel/payment-method updates; test in sandbox:
   subscribe, upgrade, cancel, failed payment, refund, entitlement drop.
5. Env/config **names only** (values live in the private server config, never
   in git or chat): `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`,
   `PADDLE_CLIENT_TOKEN`, `PADDLE_ENVIRONMENT` (`sandbox`|`live`),
   `PADDLE_PRICE_PRO_MONTHLY`, `PADDLE_PRICE_PRO_YEARLY`,
   `PADDLE_PRICE_UNLIMITED_MONTHLY`, `PADDLE_PRICE_UNLIMITED_YEARLY`.
6. Go live: recreate products/prices in live mode identical to the pricing
   page, swap sandbox keys for live keys, register the live webhook, then one
   real purchase with Guillermo's own card (unlock → portal cancel → refund →
   entitlement drops) before announcing.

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
