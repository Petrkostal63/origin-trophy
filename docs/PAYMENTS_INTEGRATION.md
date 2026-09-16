# Payment integration state
Implemented: test-only Stripe Checkout adapter, SDK verification of raw signed bodies (300-second tolerance), bounded webhook body, durable idempotent inbox, internal cumulative ledger and reversal/ranking tests.
Endpoint: POST /api/payments/stripe-test. Missing DB/secret returns 503. Live events are rejected. No checkout initiation route is exposed before trusted identity, order/quote creation and terms are integrated.

Important: a 200 inbox acknowledgement means stored, not paid/ranked. Checkout success redirects never grant credit. The provider inbox does not yet reconcile into the payment ledger. Never mark the entire checkout task done.

## Required next integration
1. Configure STRIPE_TEST_SECRET_KEY and STRIPE_TEST_WEBHOOK_SECRET in ignored local configuration and Sites secrets; no credentials currently exist.
2. Complete company-authenticated immutable quote/order creation.
3. Add a per-order processing lease and fetch canonical payment/refund/dispute state from Stripe after acquiring it. Stripe events are not delivered in order; do not treat event.created as a unique sequence.
4. Under that lease, assign a monotonic internal state revision and append cumulative confirmed/reversed amounts. Reconcile partial refunds, active disputes and reinstatement; exclude test amounts from live board.
5. Atomically allocate one company founding ordinal after accepted initial confirmation; preserve badge. Resolve pending checkout/cohort capacity without over-selling discounted initial slots. Do not silently raise a quoted price.
6. Test actual provider checkout, retries, reordered deliveries, refunds and disputes before activation.
7. Confirm operator, tax/invoice/refund terms and processor acceptance before enabling live credentials (currently rejected by code).

Current sources checked 2026-09-14:
- https://docs.stripe.com/webhooks/signature
- https://docs.stripe.com/webhooks
- https://docs.stripe.com/api/checkout/sessions/create

No provider calls or money collection were performed by unit tests.
