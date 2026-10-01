# Mail provider replay safety

This branch repairs PR #84's deployment retry and preview findings. It is an
incremental change on fc16c747f8ade77334bdd3de477788bfa4693a21, not acceptance of
the pending stacked mail foundation.

## One key, one wire request

Both auth and application senders require SqlMailRequestStore. The worker
injects the same database and existing SecretProtector into both. Missing
storage, a failed insert, a wrong encryption key or an invalid envelope
prevents network I/O; there is no volatile fallback.

Before the first provider call, the complete JSON request is sealed with
AES-256-GCM and committed in mail_provider_requests. Additional authenticated
data binds it to its original delivery key. A unique key and conditional
insert/update choose one winner under concurrent workers. Every worker rereads
and opens that winner before sending. The database refuses updates to an
already sealed row.

The ciphertext includes sender, recipient, subject, text, HTML, reply-to,
attachment bytes and template version. API credentials are never included.
Raw auth tokens remain encrypted, never in audit/normal errors. Account/token
creation, enabled-account consumption guards, session revocation and existing
outbox lifecycle/suppression checks are unchanged.

A retry loads those original bytes instead of rerendering. It returns the
original template version to the outbox even if current wording, logo, locale,
sender name or reply-to has changed. A key reused for a different recipient or
purpose fails closed.

Resend retains idempotency keys for 24 hours. The request store stops retries
at 23 hours 55 minutes, counting from the first snapshot; preserved legacy
markers conservatively count from outbox creation. It never changes a key to
bypass this limit. Such a row is parked for operator reconciliation, not
silently resent. HTTP 409 invalid_idempotent_request is permanent;
concurrent_idempotent_requests and unknown/malformed 409 responses are
retryable without returning the provider's error body.
See https://resend.com/docs/dashboard/emails/idempotency-keys.

## First rollout and preserved v1 requests

Migration 0027 is additive (0024-0026 are reserved for the independently reviewed admin/session/mutation foundation). It marks every already-pending auth/application
key as v1, including a row with zero recorded attempts (a process may have
crashed before writing the attempt). New keys use the current renderer.
Old keys use the frozen legacy-v1 assets from base
9e24978cdf2a614f949082291e1b9b5df1822b7c, then acquire their encrypted snapshot.

The legacy directory is an immutable compatibility archive, not another
editable design system. Its five files are mechanical copies of that base;
only the i18n import paths relocate internally. Digest tests pin the archive.

First deployment requires a known v1 sending lineage. Do not run this
backfill on a database whose pending keys were already sent by a different,
unrecorded renderer. That earlier wire payload cannot be inferred safely.
The original v1 sender/link-origin/reply-to/locale configuration must be kept
until legacy snapshots have been materialized.

Rollout order (after independent acceptance of the full implementation line):

1. Pause the old mail worker's queue consumer and scheduled drains; allow
   in-flight executions to finish. Verify none remain. The web app may keep
   writing durable queue intents. If quiescence cannot be established, stop
   the old sending credential before proceeding; do not run mixed senders.
2. Apply the migration once through the migration runner, preserving all
   pending outboxes. Verify legacy keys were backfilled. Reconcile migration
   numbering with other pending branches before main integration.
3. Deploy the new worker with both senders wired to the SQL request store.
   Preserve the original configuration for legacy recovery. Do not resume
   an old worker against this schema.
4. Resume the consumer/drains. Verify original version/provider acknowledgements
   and failed/expired rows, including the real preview inbox checks.

Future deployments reuse stored payloads; they do not depend on an empty
outbox. Retain snapshots and decrypting keys while their outboxes can retry.
An encryption-key rotation/retention/deletion policy and operator reconciliation
UI remain separate work. No production deployment, credentials or live sending
are enabled by this PR.

## Browser approval surface

previewMailHtml maps exactly the bundled mark CID to a PNG data URL for the
local browser viewer and standalone HTML export. The original rendered mail
keeps its CID and the sender attaches the PNG normally. Unknown CIDs are
refused. The sandbox, sample-only values and no-network/no-sending boundary
remain intact. Real Outlook/Gmail checks are still required before launch.

## Regression evidence

Tests cover frozen payload recovery after lost acceptance, auth and application
v1-to-v2 migration, v2 worker/locale/config changes, concurrent preparation,
immutable rows, recipient/purpose/AAD binding, wrong key, failed database insert,
disabled mail, provider dedup expiry, 409 categories, large Unicode encryption
and self-contained browser/export images. Every transport is fake; no customer
mail is sent.
