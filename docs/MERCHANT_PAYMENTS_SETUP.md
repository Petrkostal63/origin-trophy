# Receiving Origin Trophy customer payments — founder setup

This is a setup checklist, not a replacement for MASTER_PLAN or new economic rules.

## What the founder supplies privately

Origin Trophy's planned customer checkout provider is Stripe. The founder's
bank account for settlement belongs in the Stripe Dashboard, not in our app,
GitHub, chat, browser bundle or ordinary configuration variables.

1. Confirm whether an existing Stripe business account will be used.
2. Sign in to the correct account, or create it if none exists.
3. Complete Stripe's own business verification/activation checklist with
   truthful seller information. The founder performs identity checks and
   accepts provider agreements personally.
4. Add the settlement bank account under Stripe's bank-account/payout settings.
   Stripe documents that the account currency must match the payout settings.
   Bank details and any identity documents are entered directly there.
5. Confirm account readiness without sharing credentials, bank details,
   identity documents or secret API keys in the engineering mailbox.

Official sources:
- [Stripe account setup and activation](https://docs.stripe.com/get-started/account/set-up)
- [Adding a bank account for payouts](https://support.stripe.com/questions/add-a-bank-account-for-payouts)

## What engineering still has to connect

The accepted app has only a Stripe-test adapter. Its webhook uses
`STRIPE_TEST_WEBHOOK_SECRET` and only records pending provider events.
There is no working customer checkout-to-canonical-ledger integration yet.
Adding a bank account in Stripe does not complete this missing P0.5 path.

Before live enablement:
- independently reviewed server-side checkout and canonical participant/order evidence;
- final payment/refund/cancellation disclosures before charging;
- verified idempotent provider reconciliation, support posting and ranking;
- tested cancel/failure/retry/refund/reinstatement behavior;
- correct provider IDs, environment and currency separation;
- production secret-store configuration, never client/repository secrets;
- operator inspection, monitoring and an isolated test journey.

Keep this as a blocked live-activation prerequisite until the provider account
and P0.5 gates are actually ready. Do not infer readiness from an API key name.

Bank settlement of merchant receipts does not enable future participant reward
payouts. Those remain off under MASTER_PLAN. Gross supporter payment, eligible
ranking credit, platform revenue, fees and reversals retain separate accounting.

The founder does not need to send a bank number or payment-card number to Codex.
