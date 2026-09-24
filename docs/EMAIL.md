# Origin Trophy — email

**Status (2026-09-24): transactional sending is off.** This document records what
exists, what the code does, and the gates that must all be met before
`MAIL_ENABLED=true`. The working brief is issue #39; the plan is P0.4 in
`TASKS.md`.

## Human mail (Google Workspace, not managed by code)

State on 2026-09-24 (Admin console, Namecheap panel and public DNS; the full
record is in issue #39):

- **One user:** `office@origintrophy.com` (the founder, administrator). This is
  the primary mailbox. An earlier plan named `petr@origintrophy.com`; it was
  never created.
- **No aliases and no groups yet.** The founder approved `hello@`, `support@`,
  `billing@` and `legal@` as aliases of `office@`. The Admin console asked for
  the account password again, which only the founder enters, so they are not
  created yet.
- **Gmail is active.** With the founder's approval, Namecheap mail settings
  went from Email Forwarding (no forwarders were defined) to Custom MX with a
  single record: `MX @ smtp.google.com`, priority 1. No other record changed.
  Mail from outside reaches `office@`, and mail from `office@` reaches an
  outside inbox (not spam); both were tested that day.
- **Authentication is not finished.** The forwarding SPF record went away with
  the mode switch, so the domain has no SPF yet. The approved record is
  `TXT @ "v=spf1 include:_spf.google.com ~all"`. DKIM (`google._domainkey`,
  generated in the Admin console) and DMARC still need the founder's approval.

Nothing in this repository creates, changes or depends on provisioning
Workspace. `lib/email/config.ts` names the primary mailbox and the planned
aliases (`companyEmail`). Public contact links stay hidden until
`COMPANY_EMAIL_READY=true`. That flag is set only once the aliases exist and an
inbound and reply smoke test has passed and been recorded.

The Workspace MX record lives on the apex (`origintrophy.com`). Resend sends
from the separate subdomain `mail.origintrophy.com`, and its DNS records go on
that subdomain only. They must never replace or shadow the apex MX.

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
   migration `0019`). The message is rendered from the row alone, never from
   the clock, so a retry repeats the first request byte for byte: Resend
   honours a reused idempotency key only for the same body. That is why a
   link's expiry is written as a moment in UTC, not as "in 1 hour".
   A refusal of the message itself (400, 422 and any other 4xx not listed
   below, or a message our own validation will not send) is permanent: the row
   is parked as `failed` at once and never sent again. Throttling (429), a
   request still in flight under the same key (409), provider errors (5xx) and
   unknown failures leave the row pending, to be retried under the same key.
   So do faults in our own setup (401, 403, 404, 405: the API key, an
   unverified sending domain, the endpoint), which the founder fixes rather
   than the member.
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

0. **The reply-to mailbox exists.** Transactional mail sets reply-to
   `support@origintrophy.com`. On 2026-09-24 the founder approved it as an
   alias of `office@`, but it is not created yet. Until it exists, transactional
   mail stays off: `MAIL_REPLY_TO` accepts only the four company aliases, and
   none of them exists yet. Gmail is already active on the apex MX, so replies
   will arrive once the alias exists.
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
