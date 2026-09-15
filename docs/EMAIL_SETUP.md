# Email integration checkpoint

Transactional delivery code is implemented and mock-tested in lib/email/delivery.ts.
It is disabled by default and has NO public route. No real email has been sent.

## Two separate services

1. Company mailbox for human correspondence (proposed hello@origintrophy.com).
2. Transactional sender for verification/recovery/workflow messages. A replaceable Resend HTTPS adapter is available; no provider purchase/account selection is implied.

The founder must confirm the mailbox address/provider. Do not add a public mailto link until the mailbox exists. Do not replace existing MX records or create guessed DNS verification values.

## Before activation

- Configure the actual mailbox with the chosen provider.
- Verify the transactional sending domain using exact provider-issued DNS records; preserve website and mailbox DNS.
- Set MAIL_PROVIDER=resend, RESEND_API_KEY, MAIL_FROM (bare verified address), and optional MAIL_REPLY_TO as hosting secrets/runtime configuration. Never commit real values.
- Supported work-email identity/session provider remains a separate unresolved gate. Email delivery acceptance is not mailbox verification or company authority.
- Add trusted, rate-limited transactional outbox calling this adapter. There must be durable event deduplication, immutable payload/idempotency key, bounded retry handling and administrator visibility. Resend idempotency is time-limited (24h); do not blindly replay older ambiguous attempts.
- Identity provider must mint, hash/store and consume expiring single-use verification/recovery tokens, enforce account enumeration protections and secure sessions. Do not invent verification links to nonexistent routes.
- Add verified delivery/bounce/complaint webhook processing before relying on delivery status.
- Verify actual test delivery only to an explicitly authorized recipient, then localize approved templates.

## Adapter behavior

Accepts validated recipient/subject/text/HTML and stable idempotency key from a trusted caller. Uses fixed HTTPS provider endpoint, eight-second timeout and rejects redirects. Returns disabled or accepted plus provider ID, never delivered/verified. Error messages omit recipients, bodies, secrets and authentication URLs. Caller owns safe HTML templating, consent/purpose, authorization and retries.

Source documentation checked 2026-09-15:
- https://resend.com/docs/api-reference/emails/send-email
- https://resend.com/docs/dashboard/emails/idempotency-keys

No signup, payment or general-purpose mail endpoint is enabled by this work.
