# Preview recovery and release evidence

Scope: founder-only https://origin-trophy.petrko63.workers.dev. This runbook does
not authorize a restore, deployment, production operation or credential change.
It supplements docs/DEPLOYMENT.md; historical deployment paragraphs there are
dated history, not evidence of the currently running version.

## Record the target before a change

Use the repository's pinned Wrangler 4.92.0, existing authenticated credentials
and generated preview configs. Check the actual deployed application and mail
bindings as well as the files. Both must have the preview origin and D1
`31a06960-5847-4097-a395-7c60b7c76f9a` (origin-trophy-preview).
The production database `c15f5004-18a3-4c14-a93e-66c2dde446a4` is excluded.

The descriptors currently share application/mail Worker and queue names.
A preview filename alone does not establish isolation. Stop if either Worker
serves production routes, another deployment is in progress, or the shared mail
consumer is bound to a different database. Never change DNS or use a production
deployment as a way to take the preview down.

Record in issue #6: exact source SHA, independent acceptance, actual CI run and
executed gate results; application AND mail Worker version IDs, effective
origin/D1/queue bindings, applied migration names, and a fresh recovery bookmark.
Do not attach customer exports, credentials, token links or raw mail payloads.

Read-only commands, run separately from the verified repository root:

```powershell
npx wrangler --version
npx wrangler deployments list --name origin-trophy
npx wrangler deployments list --name origin-trophy-mail
npx wrangler d1 info DB --config dist/server/wrangler.preview.json
npx wrangler d1 execute DB --remote --config dist/server/wrangler.preview.json --command "SELECT name FROM d1_migrations ORDER BY id"
npx wrangler d1 time-travel info DB --config dist/server/wrangler.preview.json
```

The SELECT records the applied set; compare names with the accepted drizzle/
chain locally. Do not use migrations list as a read-only diagnostic: Wrangler
4.92.0 can create its bookkeeping table before listing. If d1_migrations is
absent, record that fact and stop; do not create it during diagnosis.
Confirm the reported database ID before retaining its bookmark. Take another
bookmark immediately before a migration or approved data write, not just at the
start of the day. Record UTC time and the complete database ID together.

## Backup scope and retention

D1 Time Travel covers database state, including schema, migrations and audit
rows, within its retention window (30 days on Workers Paid, 7 on Free). Verify
the actual plan/storage backend before relying on that window.
See [Cloudflare Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).

A bookmark is a recovery reference, not a downloadable backup. It does not back
up R2 brand objects, Worker code/config, encryption keys, Access policy, queues
or external payment/email provider state. Recover those separately using an
inventory of accepted versions and object references. Do not rotate envelope
keys as part of rollback: pending encrypted outbox data still needs its key.

A longer-lived encrypted export needs an approved private storage destination,
retention/access policy and an actual restore exercise. No scheduled export,
off-account backup, RPO, RTO or customer availability guarantee is implemented
or promised by this PR. These remain launch checks.

## Code rollback versus database recovery

A code rollback leaves D1 data and schema as they are. Identify a specific
previously accepted application/mail version pair and inspect its origin, D1,
queue bindings, secrets requirements and schema compatibility before selection.
Do not use an unqualified "previous version": that version could be a different
phase or an incompatible migration generation.
[Cloudflare rollback constraints](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)
also apply when a bound resource no longer exists.

If a migration fails, earlier successfully applied migration files remain.
Inspect the applied set and running-code compatibility; fix forward through a
reviewed PR rather than repeatedly applying scripts or restoring automatically.
A code fix and a data restore are different decisions.

Only after concrete approval of the exact preview version pair, these are the
command shapes; replace placeholders with recorded, verified version IDs:

```powershell
npx wrangler rollback <ACCEPTED_PREVIEW_APP_VERSION_ID> --name origin-trophy --config dist/server/wrangler.preview.json
npx wrangler rollback <ACCEPTED_PREVIEW_MAIL_VERSION_ID> --name origin-trophy-mail --config dist/mail/wrangler.preview.json
```

No command above is run by the offline rehearsal.

## Destructive restore procedure — approval required

Restoring rewinds ALL later writes. Before proposing it, compare the chosen
point with current provider events, audit history, account moderation, password
changes, revoked sessions/tokens, queued messages and provider delivery
acceptance. Protect the post-bookmark evidence outside the database in approved
private storage; no raw evidence in issue #6.

1. Keep the preview behind Access. Quiesce ALL application writes, incoming
   provider webhooks and every queue/cron consumer, including in-flight work.
   Mail off in one config is insufficient: an already-running consumer can still
   send, and Access does not stop cron or queue jobs. There is no automatic
   maintenance/freeze tool in this slice; prove the freeze and drain before
   proceeding. An inability to freeze is a blocker.
2. Capture the current bookmark as an undo reference. Obtain founder approval
   of the exact preview database and target bookmark, with the loss interval.
3. After that approval only, use the command shape below with the recorded
   bookmark. Inspect the result; on a timeout or uncertain outcome, inspect
   actual state before retrying. Retain the returned undo bookmark.

   ```powershell
   npx wrangler d1 time-travel restore DB --config dist/server/wrangler.preview.json --bookmark <APPROVED_PREVIEW_BOOKMARK>
   ```

4. Keep writers/consumers stopped. Read applied migrations, integrity and
   foreign-key checks, account/profile/Business-People linkage, integer ledger
   totals/currency and audit history. Confirm code/schema compatibility.
5. Reconcile post-bookmark SECURITY decisions before reopening. A snapshot can
   resurrect a disabled account, revoked session, old password or consumed
   token. Re-apply retained moderation/lifecycle decisions; invalidate restored
   sessions and outstanding bearer tokens through independently reviewed,
   audited recovery tooling. Reset affected credentials through the accepted
   recovery flow when needed. That tooling is not implemented by this PR;
   do not hand-edit arbitrary rows or claim an unsafe restore is usable.
6. Reconcile canonical test payment/refund/dispute evidence with the provider.
   Reuse accepted verified/idempotent processing; never credit caller-supplied
   amounts or regenerate provider IDs to bypass replay guards. D1 recovery does
   not reverse a provider payment. If history cannot be reconciled, stay closed.
7. Reconcile queue and outbox state against provider acceptance. A restored
   pending row may already have been sent; provider dedupe windows are finite.
   Keep the same immutable payload/delivery key. Do not blindly drain old
   messages or treat "pending" as proof that sending is safe. Expired token mail
   must not be resent. Resolve uncertain acceptance before resuming.
8. Verify private Access, fresh sign-in/verification/reset, separate reviewer
   authorization, Business profile/ranking and actual test payment/mail flows.
   Reopen writes then consumers only after the selected versions and reconciled
   data are approved. Record evidence and remaining limitations in issue #6.

Remote restore and recovery tooling remain separate reviewed operations.
This is not permission to repeat the completed preview registry reset.

## Reproducible offline rehearsal

```powershell
node --experimental-strip-types --test tests/database-recovery.test.ts
```

The test creates a fresh temporary SQLite database, applies the actual migration
chain with foreign keys and one transaction per migration, records a simulated
migration ledger and seeds only example.invalid fixtures. It snapshots into a
new file, restores to another new file, and compares every table and SQL schema.
It verifies Business/People ownership, refund credit/debit minor units,
immutable historical gross, audit and outbox preservation, failed-migration
rollback, and the loss of post-snapshot lifecycle/delivery decisions.

It uses no Wrangler, network, real database, email, payment provider or secrets.
Files are cleaned only inside the directory allocated by the test. Passing is
local SQLite evidence, NOT a D1 Time Travel or object-storage recovery drill.
Before launch a separately authorized native-preview drill must also prove the
write freeze, security/provider reconciliation and reopen procedure above.
