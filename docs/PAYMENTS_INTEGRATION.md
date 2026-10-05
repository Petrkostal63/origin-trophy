# Payment integration state
Implemented: test-only Stripe Checkout adapter, SDK verification of raw signed bodies (300-second tolerance), bounded webhook body, durable idempotent inbox, internal cumulative ledger and reversal/ranking tests.
Endpoint: POST /api/payments/stripe-test. Missing DB/secret returns 503. Live events are rejected.

Checkout (test mode, lib/business/checkout.ts, POST /api/business/checkout): an Owner or Admin of an approved company is quoted its entry tier's minimum from the active pricing version (while none is active, MASTER_PLAN 2.4's launch pricing, stored by the first order's batch with a pricing.launch_stored audit row; another version can be activated only after it is deactivated), chooses an amount, accepts the payment terms (a DRAFT for legal review, lib/business/payment-terms.ts, recorded per order) and is sent to a Stripe test Checkout session (card, with Apple Pay and Google Pay where Stripe offers them). One guarded batch writes the order, the terms acceptance and an audit row; COMPANY_MAY_START_PAYMENT and the tier's capacity (confirmed entries plus unexpired unpaid holds) are evaluated inside it. An unpaid order holds its tier's place for 35 minutes and is resumed, not repeated; a double submit resumes the order the first one created. A Checkout Session must stay open at least 30 minutes, so a first session asked for late in the hold extends the hold first, and the idempotency key names the order and its hold. Once a checkout with a session has stopped holding its place, its company starts no other entry for an hour unless a payment state arrives (a payment completed just before the session closed may still be confirmed); a payment confirmed after its hold ended keeps its quoted price and tier, and the Founding Ten badge follows the confirmation order. A company may start three entry checkouts a day. It creates no payment event, support record, ledger entry, Founding Ten entry or rank credit.

Important: a 200 inbox acknowledgement means stored, not paid/ranked. Checkout success redirects never grant credit. The provider inbox does not yet reconcile into the payment ledger. Never mark the entire checkout task done.

## Required next integration
1. Configure STRIPE_TEST_SECRET_KEY and STRIPE_TEST_WEBHOOK_SECRET in ignored local configuration and Sites secrets; no credentials currently exist.
2. ~~Complete company-authenticated immutable quote/order creation.~~ Done in test mode (above); awaiting independent review.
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
