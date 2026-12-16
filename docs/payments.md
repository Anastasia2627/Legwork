# Legwork payments — WayForPay integration

Status: code integrated and tested with synthetic callbacks; **real acquiring NOT enabled**, and no real merchant credentials are committed.

## Provider
WayForPay secure hosted checkout (Purchase).
Official docs: https://wiki.wayforpay.com/en/view/852102

WayForPay's Purchase API requires a merchant account, merchant domain, purchase HMAC-MD5 signature, amount in UAH and a signed payment-result notification to the configured serviceUrl. This integration uses a redirect/form POST to WayForPay, so Legwork does not store card details.

## Configuration

Register and verify the merchant account and approved website domain in WayForPay. Deploy Legwork on a public HTTPS site with a persistent database. Configure the following deployment-only environment variables:

- PAYMENT_PROVIDER=wayforpay
- WAYFORPAY_MERCHANT_ACCOUNT=... (merchant's real account)
- WAYFORPAY_SECRET_KEY=... (merchant's real secret; never exposed to browser)
- WAYFORPAY_DOMAIN=... (optional: exact approved merchant domain, no scheme)
- WAYFORPAY_UAH_PER_USD=... (explicit merchant-approved rate for display; decimal with max two places)
- SITE_ORIGIN=https://... (public HTTPS URL, exact web origin)
- SESSION_SECRET=... (separate random 32+ character signing secret)
- ADMIN_PASSWORD=... (server-only, set on first database creation)

Do **not** copy example test keys to production. Do **not** treat the payment provider's test merchant as a real merchant.

## Existing price model and important restriction

The course catalog currently stores prices in integer USD cents (e.g., 16000 = 160.00 USD).
WayForPay Purchase uses a UAH primary amount. Legwork requires an explicitly configured fixed store conversion rate (UAH per USD) and converts to integer UAH kopecks. The rate, USD total, and final UAH amount are saved in the payment attempt and cannot be altered by the browser or by later edits to product prices.

Do not enable checkout until the store owner approves a price policy, UAH conversion rate, and the currency/terms displayed to customers. The rate is a merchant setting, **not a live exchange-rate API quote**.

## Checkout sequence

1. Student requests course, individual lesson(s), or lesson bundle(s). The server creates pending orders with authoritative catalog prices; **no access yet**.
2. Student selects owned pending orders and clicks PAY. Server ensures every ID belongs to the logged-in user, is still pending, is not already in an outstanding payment attempt, and has a valid amount.
3. A payment_attempts record snapshots the order IDs, USD amount, store conversion rate and UAH amount. Each attempt has a unique orderReference.
4. The server constructs signed WayForPay Purchase form fields. The shopper confirms the exact UAH charge and exchange rate, then the browser posts directly to https://secure.wayforpay.com/pay. The merchant SecretKey is NOT included. The invoice remains available for 24 hours. If the browser tab closes, the shopper can continue the same payment attempt from their account without repricing or creating another order.
5. WayForPay calls POST /api/payments/wayforpay/webhook. This endpoint is intentionally exempt from same-origin CSRF checks because it is a provider-to-provider request; it instead checks the merchant ID, known orderReference, provider HMAC-MD5 signature, amount, currency and payment status.
6. Only an **Approved** callback changes orders to approved and grants course/lesson/bundle access in one SQLite transaction. Provider callback retries are recorded once, and repeat callbacks are acknowledged without duplicate access.
7. The browser returns by GET or POST to /api/payments/wayforpay/return/{attempt_id}. The server ignores provider fields and returns HTTP 303 to /#/payment/{attempt_id}. That page checks the authenticated order status; browser redirects DO NOT approve orders. The server-to-server webhook accepts the provider JSON up to 64 KiB (including raw JSON sent with plain-text, octet-stream or missing content type), then validates the signature and recorded price before changing state.
8. Declined/expired attempts do not grant access. A pending payment older than 24 hours cannot be automatically reopened: a staff reconciliation is required so a delayed signed callback is not mistaken for a new charge. Refunded/voided states are flagged for manual review; refunds and entitlement revocation need a separately reviewed accounting policy before public launch.

## Operations & security

- HMAC-MD5 is mandatory for this provider protocol; it is not the password hashing algorithm. User passwords remain scrypt-hashed.
- Never issue access from the WayForPay redirect URL, query parameters, a frontend state, or an unverified webhook.
- A signed callback with an amount or currency mismatch does not grant access.
- Payment and order ownership is checked on every read/write.
- Public repository contains no real credentials or customer payment details.
- Store only transaction references and statuses, not card numbers, tokens or personal billing records from callbacks.
- Monitoring / payment reconciliation, refunds, chargebacks, taxes/invoicing, customer notifications, webhook delivery monitoring and production dispute handling must be configured before commercial rollout.
- Configure a WayForPay test account/sandbox, verify return URL and callback delivery from WayForPay itself, and reconcile a real low-value merchant-authorized payment after legal/billing readiness. The current CI uses **synthetic signed callbacks**, not live PSP processing.
- Keep the application on one persistent SQLite instance. Do not scale to several stateless replicas until migrating payment/order accounting to a transactional managed database.

## Tests

Run npm test for integration coverage of signature verification, forged notifications, amount and currency mismatch, server-side pricing, duplicate callbacks, ownership, manual admin access and automatic provisioning. Run npm run test:e2e to check the disabled-checkout screen and browser interaction.

## Activation gate

The UI remains in manual-request mode when any payment variable is missing, the provider is not explicitly set to wayforpay, the rate is invalid, or SITE_ORIGIN is not HTTPS. HTTP is accepted only for NODE_ENV=test to exercise the isolated integration suite.


## Mentorship package payments (added 24 Nov 2026)

The school can now review and publish its **own** Basic/Deep package
offers in Admin Studio, using an approved **USD-cent price** and
**response time in business days after payment confirmation**.
Neither price nor turnaround is prefilled or published by default.
Publishing does not enable card processing or a merchant account.

- Public endpoint: \`GET /api/mentorship/offers\`. Until explicitly
  published, prices and response times are returned as null.
- Administrative read/write: \`GET /api/admin/mentorship/offers\`
  and \`PATCH /api/admin/mentorship/offers/:package\`.
  The PATCH requires both an exact positive price and a business-day
  deadline when \`published=true\`; unpublished drafts stay private.
- When a student submits a request under a published offer,
  the backend atomically creates a private mentorship request and a
  pending order of kind \`mentorship\`, capturing the exact price and
  stated turnaround. Editing the catalog afterward cannot reprice
  that student's pending order or alter its promised deadline.
- An unpublished package still accepts manual quote requests as
  before, but **no** online-checkout-eligible order is created until
  approved terms exist. No client-supplied price is accepted.
- Existing course/lesson/bundle WayForPay checkout also processes
  mentorship orders with the same merchant signature, frozen
  conversion rate, amount verification and trusted callback.
  Only a signed \`Approved\` notification marks the mentorship request
  as paid. The browser return URL never triggers this transition.
- Course/lesson entitlement approval remains separate: paying for
  mentorship does not unlock unrelated lessons.
- A pending mentorship quote is cancelled **with its linked order**
  in one transaction, only if no payment attempt is pending,
  approved or awaiting reconciliation. Generic order cancellation
  cannot bypass this rule.
- An administrator may manually verify an independently confirmed
  payment only while no active provider attempt is in progress.
  A late signed provider approval after manual verification moves the
  provider attempt to \`review_required\`, preventing a second
  fulfilment. Do not treat the flag as proof of a second charge.
- Refunds/voids leave access untouched pending staff reconciliation;
  **new or updated mentorship feedback is blocked** when the provider
  payment is flagged for review.
- Provider events and refund records remain read-only until a real
  merchant/acquirer has approved and tested the payment process.

**Operational gate:** actual prices, service deadline, customer
contract, refund policy, payment merchant, UAH conversion rate,
real callback URL and real low-value provider testing must all be
approved before setting \`PAYMENT_PROVIDER=wayforpay\`.
The test suite sends only synthetic signed callbacks, never real
card transactions. WayForPay official Purchase documentation:
https://wiki.wayforpay.com/en/view/852102

## Cloudflare activation and emergency pause

Use the existing Worker runtime settings, not build-time variables or Git. Before activating, the owner must have an approved merchant and domain, approved pricing and refund/service terms. Configure SITE_ORIGIN, WAYFORPAY_DOMAIN, WAYFORPAY_MERCHANT_ACCOUNT, WAYFORPAY_SECRET_KEY and WAYFORPAY_UAH_PER_USD with the approved values. Keep PAYMENT_PROVIDER disabled until the release decision. Never share or commit the secret key.

The authenticated admin-only GET /api/admin/payments/readiness endpoint reports individual local configuration checks without disclosing merchant values, secrets, or account details. It does not contact WayForPay or certify merchant approval. Set WAYFORPAY_CHECKOUT_PAUSED=true before switching PAYMENT_PROVIDER to wayforpay; verify local configuration, then unpause only during an explicitly approved controlled merchant test. The public /api/payments/config must remain disabled during pause. Test paid/declined callbacks, amount, access, return page and actual provider ledger; then open sales only after the release checks are complete.

For emergency stop after accepting live payments, set WAYFORPAY_CHECKOUT_PAUSED=true and retain PAYMENT_PROVIDER=wayforpay plus existing merchant credentials, origin and conversion rate. This blocks new/resumed invoices but preserves validation of signed pending payment notifications. Do not disable the provider or remove its credentials until outstanding attempts have been reconciled. Check that subsequent deployments preserve runtime settings. Staging remains provider-disabled; use separate isolated local tests and the provider's authorized test workflow, never live customer charges in staging.

### Late callback reconciliation

A correctly signed late approval for a cancelled or already approved order, or an inconsistent amount/ownership snapshot, is acknowledged and recorded as `review_required` without granting access. Related pending invoices are held to prevent repeated checkout. Staff must reconcile against the provider ledger; no refund or payment is automatically initiated by this rule. Continuing an existing invoice rechecks its immutable amount snapshot. Signed callback fields reject non-scalar values and ambiguous delimiters. Automated tests use synthetic callbacks, not live charges.

## December 7 integration gate

The operator reported a successful signed Purchase request using the official test merchant and a hosted payment link, without entering card details or collecting money. This is not settlement or live merchant validation. Repository tests independently cover signed callback acceptance, decline, replay protection and entitlement changes. The deployed production checkout and callback handler reject the published WayForPay test merchant family and public test secret; production remains disabled until real merchant details and approved conversion rate are supplied. Keep staging payments disabled; run synthetic callback tests in an isolated local test database. Confirm merchant activation and a controlled live transaction only after owner approval. Official test credentials: https://wiki.wayforpay.com/en/view/852472 .

### Additional fail-closed activation rules

Public test merchant identifiers (including `test_merchant`) and the published shared test key fingerprint are rejected in every runtime except isolated NODE_ENV=test. Real checkout requires explicit `WAYFORPAY_CHECKOUT_PAUSED=false`; a missing setting pauses new/resumed checkout without disabling legitimate signed callbacks. Keep `PAYMENT_PROVIDER=disabled` until approved launch. The production read-only monitoring workflow uses `--require-payments-disabled`; remove that pre-launch flag only in the owner-approved payment activation change. No live transactions are performed by monitoring.

## Stripe adapter (USD, disabled by default)

Stripe Checkout implementation uses hosted card checkout and the existing server-side
order snapshot. A browser return is not payment authorization. The signed Stripe
webhook checks its raw bytes, timestamp, environment, known reference, session,
USD amount and the current PaymentIntent/Charge (paid, not refunded or disputed)
before granting access. Stripe API calls use a stable idempotency key per attempt.
Expired sessions do not grant access; refund/dispute events flag reconciliation,
not automatic entitlement removal or refunds. The dashboard distinguishes USD
Stripe and historical UAH WayForPay charges. No PAN or merchant secret reaches the
browser. The implementation currently supports card payments, not arbitrary delayed
payment methods or subscriptions.

### Setup and release gate

- Confirm the Stripe account belongs to the actual legal seller of LEGWORK, its
  verified business details, website, payout ownership and card payment capability.
  Confirm the published purchase/refund terms, taxes and receipt process with the seller.
  Do not mix payments into an unrelated Shopify merchant account without owner/accountant approval.
- Use a dedicated Stripe sandbox for provider tests, never a real card. Locally set
  `PAYMENT_PROVIDER=stripe`, `STRIPE_MODE=test`, `STRIPE_CHECKOUT_PAUSED=false`,
  `STRIPE_SECRET_KEY` (restricted test API key where permitted), `STRIPE_WEBHOOK_SECRET`
  and `SITE_ORIGIN` in a secure local environment. Test keys are rejected by production.
  The staging Worker remains payment-disabled. Use an isolated Node DB/test environment.
- Test the actual hosted Checkout session, signed events, paid/declined/expired
  cases, return navigation and access; verify the payment ledger and email behavior.
  The repository's automated tests use a mock provider, not Stripe itself.
- For future live configuration, store `STRIPE_SECRET_KEY` (restricted live server key)
  and `STRIPE_WEBHOOK_SECRET` only as Cloudflare Worker secrets, never Git or chat.
  Configure a Stripe snapshot event destination at
  `https://legwork-school.vlasiuk-anastasiia15.workers.dev/api/payments/stripe/webhook`
  for `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`,
  and `charge.dispute.created`. Configure `STRIPE_MODE=live`,
  `STRIPE_CHECKOUT_PAUSED=true` and select `PAYMENT_PROVIDER=stripe` only after
  the verified provider setup. Keep the existing deployment disabled until ready.
  Check that runtime settings survive Git deployments. Never overwrite a different
  provider's live configuration or remove credentials with unresolved invoices.
- In the approved live release, explicitly set `STRIPE_CHECKOUT_PAUSED=false`;
  pause without removing credentials or disabling signed callbacks if a problem occurs.
  Monitor provider event retries, charges, refunds/disputes and reconciliation.
  The local readiness endpoint lists booleans, not evidence of live merchant approval.

Official references: https://docs.stripe.com/checkout/fulfillment.md?ui=full-page
and https://docs.stripe.com/webhooks and https://docs.stripe.com/get-started/account/set-up.
