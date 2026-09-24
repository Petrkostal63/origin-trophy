# Origin Trophy — email

**Status (2026-09-24): transactional sending is off.** This document records what
exists, what the code does, and the gates that must all be met before
`MAIL_ENABLED=true`. The working brief is issue #39; the plan is P0.4 in
`TASKS.md`.

## Human mail (exists, not managed by code)

Google Workspace is already provisioned by the founder:

- primary mailbox `petr@origintrophy.com`;
- aliases `hello@`, `support@`, `billing@`, `legal@` (all `@origintrophy.com`).

Nothing in this repository creates, changes or depends on provisioning them.
`lib/email/config.ts` names them (`companyEmail`). Public contact links stay
hidden until `COMPANY_EMAIL_READY=true`, which is set only after an inbound and
reply smoke test against this existing setup has passed and been recorded.

## Transactional mail

- Provider: **Resend**, behind `lib/email/delivery.ts` (the adapter).
- Sending subdomain: `mail.origintrophy.com`.
- Sender: `Origin Trophy <notifications@mail.origintrophy.com>`.
- Reply-to: `support@origintrophy.com`.
- Marketing mail has no transport and cannot share this one.

Pipeline, as built and as planned:

1. A route records the request as an intent on a queue (`AUTH_RESET_QUEUE`,
   `AUTH_VERIFICATION_QUEUE`, `BUSINESS_WORK_EMAIL_QUEUE`). Without a queue
   binding the route answers 503 instead of promising mail.
2. *(slice 3)* A queue consumer prepares the request: token, audit event and a
   sealed outbox row commit together, and a redelivered intent never mints a
   second token.
3. The outbox drain (`deliverPendingAuthMail`) opens each envelope and hands
   it to the sender (`lib/email/auth-mail-sender.ts`, slice 1). The sender renders
   the versioned template (`lib/email/templates.ts`) and calls the adapter with
   the outbox delivery key as the provider **idempotency key**. Only provider
   acceptance counts as sent, and the row then records the provider message id
   and the **template version** it was rendered from (`template_version`,
   migration `0019`). A refusal of the message itself (a provider 4xx other than
   429, or a message our own validation will not send) is permanent: the row is
   parked as `failed` at once and never sent again. Throttling (429), provider
   errors (5xx) and unknown failures leave the row pending, to be retried under
   the same key.
4. *(slice 4)* Resend webhooks, verified on the raw body before parsing, record
   delivered / bounced / complained / suppressed state idempotently.

Links in mail are built only on `APP_BASE_URL`. In production that may be
`https://origintrophy.com`, `https://www.origintrophy.com` or the founder
preview `https://origin-trophy.petrko63.workers.dev`; anything else fails
closed.

Capture mode (`MAIL_PROVIDER=capture`) is for tests. It never touches the
network, accepts only `*.test` recipients, needs an explicit sink, and is
refused in production.

## Gates before `MAIL_ENABLED=true`

All of them, in the founder-only preview first:

1. **Resend account and sending domain.** The founder creates or uses the
   Resend account and adds `mail.origintrophy.com`. Resend then shows the DNS
   records it needs (SPF and DKIM for the subdomain, plus a DMARC policy).
   Adding them is a public DNS change and needs the founder's explicit approval.
   The agent prepares the exact records and records the existing values first.
2. **Secrets in the Worker secret store only:** `RESEND_API_KEY` (the founder
   creates it in Resend and pipes it into `wrangler secret put`), the outbox
   envelope key, and `RESEND_WEBHOOK_SECRET`. None is ever in the repository, a
   chat or a plain variable.
3. **Queues, consumer and dead-letter queue** exist and are bound (slice 3).
4. **The webhook** verifies signatures and handles replays idempotently, with
   tests (slice 4). The preview sits behind Access, so a webhook path would need
   an Access exception; that is a founder decision.
5. **Smoke tests on the preview:** create account → verification mail → verify;
   password reset, including a same-request retry; Business work email →
   verify; a bounce or failed delivery; a safe resend from the outbox; the
   Access gate still stops anonymous visitors.
