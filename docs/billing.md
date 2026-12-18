> **Superseded Dec 17, 2026:** Guillermo chose Paddle as merchant of record. See `docs/paddle-launch.md`. This Stripe flow stays as fallback/future route; do not enable it for live sales.

# Jazzbook subscriptions

In Master Admin → Subscriptions, select **Load launch prices**, review the plans and save to publish. Saving changes the public catalog for everyone, including when Stripe is in test mode. The internal tier ID for Unlimited is `premium`.

| Plan | Insights per day | USD monthly / yearly | MXN monthly / yearly |
| --- | --- | --- | --- |
| Free | 1 | 0 | 0 |
| Pro | 10 | 6.99 / 49 | 119 / 849 |
| Unlimited | Unlimited | 9.99 / 79 | 179 / 1,399 |

Stripe Checkout hosts card entry. Jazzbook creates recurring prices on demand for the selected plan, currency and interval. Existing subscriptions retain their contracted rates. The Billing page links to the Stripe portal for payment details, invoices and cancellation. A subscriber can choose a different tier after the current subscription ends.

## Private test checkout

Use a Stripe sandbox and its matching test key and webhook signing secret. Only the master administrator and explicitly configured members can start a test checkout. Sign in normally and exit role preview. Open `/billing/` and check for the test warning before entering a Stripe test card. The owner keeps all administrative privileges during a test. For a quota test, add a separate Free member’s numeric Jazzbook ID to `stripe_test_user_ids` in the private PHP config or `JAZZBOOK_STRIPE_TEST_USER_IDS` in shared runtime.php, for example `[23]`. Remove the ID to withdraw test access.

Public `plans.checkoutEnabled` stays false during testing. The signed-in `billing-status.testCheckoutEnabled` flag controls the sandbox buttons. A true `plans.testMode` alone can also mean credentials are missing. Deploy the PHP and frontend files together. The server rejects checkout from an outdated page if the Stripe mode changes. This deployment uses one environment at a time. Keep a separate staging installation for testing after live sales begin.

For a HostGator installation directly under `public_html/jazzbook`, you can also use `~/jazzbook-stripe-test.json` outside the web root with owner-only permissions (0600). The JSON object takes a Stripe test `key`, the corresponding `webhook` signing secret and a boolean `enabled`. Set `enabled` to false to stop new test checkouts. Existing payment credentials in the normal configuration take precedence. Live keys are rejected in this file. Keep this file out of archives and source control.

## HostGator setup

1. Back up the database and import `005_billing.sql` after migrations 001–004. Upload the web release, including the updated PHP files. PHP needs cURL, PDO MySQL and outbound HTTPS to `api.stripe.com`.
2. Start on a staging installation with a separate database. In Stripe test mode, configure the Customer Portal to show invoices, update payment methods, and cancel at the end of the billing period. Keep Stripe’s plan switching disabled so Jazzbook’s tier selection controls the offered prices.
3. Register the webhook endpoint `https://YOUR-JAZZBOOK-HOST/api/index.php?action=stripe-webhook` (include the app’s subdirectory if applicable). Select `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, and `invoice.payment_failed`.
4. In the private PHP config set `stripe_secret_key` and `stripe_webhook_secret`. Set `stripe_checkout_enabled` to `true` to open checkout for published prices. On shared config use `JAZZBOOK_STRIPE_SECRET_KEY`, `JAZZBOOK_STRIPE_WEBHOOK_SECRET` and `JAZZBOOK_STRIPE_CHECKOUT_ENABLED` (boolean true in the private runtime config, or 1 as an environment variable).
5. Use the launch preset on staging. With a separate member account, test Checkout for each paid tier, repeat checkout, cancellation from the portal, failed renewal, and a price change while a customer remains subscribed.
6. Before production, configure the live Stripe account, portal and webhook. Set actual prices and finalize tax, invoice and customer terms for your business before enabling live checkout. A new installation starts with sales closed and paid prices blank. No real credentials are included in the release.

Payment confirmation comes from verified Stripe events or a server reconciliation against Stripe. A browser redirect by itself does not grant access. Test and live billing records are separate. Disabling new checkout leaves existing Stripe subscriptions and billing management active.
