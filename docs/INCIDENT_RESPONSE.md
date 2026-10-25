# Incident response (production)

What to do when something goes wrong on origintrophy.com. Written for the
founder as the only operator. Every destructive step here is a founder
decision; nothing in this file runs automatically.

Contact for everything: **office@origintrophy.com** (Google Workspace).

## 1. First five minutes

1. Write down the time, what you saw and where (URL, screenshot).
2. Decide which kind of incident it is (sections 2 to 6). If unsure, treat it as
   the more serious one.
3. Do not delete rows or edit the database by hand. Every fix below is either a
   deploy, a rollback, a documented CLI or a Time Travel restore.

## 0. Before any command here

The commands use `dist/server/wrangler.production.json`, which exists only
after `npm run cf:config` (or `npm run ship -- --check`). Run one of those first.

## 2. The site is broken after a deploy

`npm run ship` prints the new version ID. To go back:

```
npx wrangler deployments list --name origin-trophy
npx wrangler rollback <PREVIOUS_VERSION_ID> --name origin-trophy
```

A code rollback does **not** undo migrations. Before rolling back across a
migration, check that the older code works with the newer schema (migrations
here only add tables and columns, so it normally does). Then fix forward in a
pull request and ship again.

## 3. Bad data after a migration

`npm run ship -- --migrate` and the deploy workflow both print a **restore
point** (a D1 Time Travel bookmark) before migrating. Restoring:

```
npx wrangler d1 time-travel restore DB --config dist/server/wrangler.production.json --bookmark <BOOKMARK>
```

This discards **every write after that moment**: sign-ups, applications,
payments recorded by webhooks, audit events. After a restore, replay payment
state from Stripe (the reconciler reads the provider, so re-delivering the
webhook events from the Stripe dashboard brings payments back; this needs
`STRIPE_LIVE_SECRET_KEY` to be set) and tell the
affected people. Time Travel reaches back 30 days.

## 4. Payments misbehave

- **Webhook failures:** the operating overview (`/review/overview`) shows
  unpaid orders and disputed money; Stripe's dashboard shows failed webhook
  deliveries. Fix the cause, then resend the events from Stripe. Reconciliation
  is idempotent, so a resend never counts money twice.
- **Wrong amounts on the board:** never edit `support_records` or the ledger.
  A refund in Stripe flows back through the webhook and removes the credit.
- **Stop taking money:** there is no separate pause switch yet. The only
  lever is `npx wrangler secret delete STRIPE_LIVE_SECRET_KEY --name origin-trophy`,
  and it stops **both** directions: new live checkouts fail, and the live
  webhook answers 503 (`lib/preseason/stripe-webhook.ts`), so refunds and
  disputes stop removing ranking credit until the key is back. Stripe retries a
  failed webhook for about three days, so put the key back
  (`npx wrangler secret put STRIPE_LIVE_SECRET_KEY --name origin-trophy`) within
  that window and nothing is lost. Use this only when taking money is the
  bigger danger.

## 5. Mail misbehaves

- Failed application mail can be resent from `/review/overview` with a reason.
- Mass failure or wrong content: switch mail off as described in
  [Deployment](DEPLOYMENT.md) (application first, then the mail Worker).
  Verification and reset links expire on their own; people request new ones.

## 6. Personal data breach

If personal data was exposed, lost or changed without authorisation:

1. Contain it first (rollback, rotate the affected secret with
   `npx wrangler secret put`, disable the affected account).
2. Within **72 hours** of becoming aware, notify the Czech Office for Personal
   Data Protection (Úřad pro ochranu osobních údajů, www.uoou.gov.cz) unless the
   breach is unlikely to put anyone at risk (GDPR art. 33). A later
   notification must say why it was late.
3. If the risk to people is high, tell them directly without undue delay
   (art. 34). The privacy policy promises this.
4. Record what happened, the data and people affected, and what was done, even
   when no notification was needed (art. 33(5)). Keep it with the audit trail.

## 7. Afterwards

Write a short note in `TASKS.md` under the resume point: what happened, the
cause, what changed so it does not happen again.
