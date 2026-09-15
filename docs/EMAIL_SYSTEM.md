# Origin Trophy email system — launch specification

Last updated: 2026-09-15

This document is the implementation contract for all launch-critical Origin Trophy email. The goal is to make account, verification, application, payment and ranking flows operational before real companies are onboarded.

## 1. Separation of email roles

Use three distinct layers so marketing traffic cannot damage delivery of security-critical messages.

### Human/company mailbox

Recommended provider: Google Workspace (Zoho is an acceptable lower-cost substitute if the founder chooses it).

Initial addresses:
- `hello@origintrophy.com` — general/company enquiries
- `support@origintrophy.com` — customer support and reply-to for transactional mail
- `billing@origintrophy.com` — billing/payment enquiries
- `legal@origintrophy.com` — legal/privacy notices

These are human-facing inboxes. Application code must not depend on the Workspace provider.

### Transactional email

Preferred provider for launch: Resend, behind an internal adapter so it can be swapped later.

Recommended sending domain: `mail.origintrophy.com`.

Default sender: `Origin Trophy <notifications@mail.origintrophy.com>`.

Default reply-to: `support@origintrophy.com`.

Transactional traffic includes account verification, password recovery, company/application state, payments, ranking alerts and security notifications. It must never depend on marketing consent.

### Marketing/newsletter

Preferred provider: Brevo or another consent-aware bulk-email provider, behind a separate adapter.

Recommended sending domain: `news.origintrophy.com`.

Default sender: `Origin Trophy <news@news.origintrophy.com>`.

Marketing traffic must be logically and operationally separate from transactional traffic. A user who unsubscribes from marketing must still receive required security, payment and service messages.

## 2. DNS and deliverability requirements

Before production sending:
- verify the transactional sending domain with the selected provider;
- configure SPF;
- configure DKIM;
- configure DMARC for `origintrophy.com` and review alignment for sending subdomains;
- configure a valid return/bounce path as supported by the provider;
- keep marketing and transactional streams on separate sending subdomains;
- never expose provider API keys to browser/client code;
- production secrets belong only in the deployment secret store;
- add provider webhook verification before accepting delivery/bounce/complaint events.

Start with a conservative DMARC policy during setup/observation and move to stricter enforcement after alignment has been verified. Record DNS changes in deployment documentation.

## 3. Required environment/configuration surface

The implementation must support configuration equivalent to:

- `RESEND_API_KEY`
- `EMAIL_TRANSACTIONAL_FROM`
- `EMAIL_REPLY_TO`
- `EMAIL_BASE_URL`
- `EMAIL_ENABLED`
- marketing provider credentials/config kept separately from transactional credentials

Do not hard-code production secrets or provider account IDs. In local/test mode, email sending may be captured/logged instead of delivered, but the same template/event pipeline must execute.

## 4. Required transactional email events

All messages listed here must be implemented as named, versioned templates with HTML and plain-text alternatives.

### Account and security

1. `account.verify_email`
   - Trigger: new account or changed email address.
   - CTA: Verify email.
   - Token: single-use, short-lived, server-validated.

2. `account.email_verified`
   - Trigger: successful email verification.
   - CTA: Continue to Origin Trophy.

3. `account.password_reset_requested`
   - Trigger: password-reset request.
   - CTA: Reset password.
   - Never reveal whether an account exists on the request screen.

4. `account.password_changed`
   - Trigger: successful password change/reset.
   - Include security contact guidance if the user did not make the change.

5. `account.security_notice`
   - Trigger: security-sensitive action where notification is warranted.
   - Examples: email change, privileged role change, suspicious recovery event.

### Company/application lifecycle

6. `company.application_received`
   - Trigger: application submitted.
   - Show company name and application status.
   - CTA: View application.

7. `company.changes_requested`
   - Trigger: reviewer requests changes.
   - Include reviewer-safe structured reason(s), no internal-only notes.
   - CTA: Update application.

8. `company.approved`
   - Trigger: company/application approved for next launch step.
   - Explain what is unlocked next.
   - CTA: Continue setup / complete payment as applicable.

9. `company.rejected`
   - Trigger: reviewer rejects application.
   - Use respectful neutral copy and approved public reason category only.
   - CTA: Contact support if appeal/contact is allowed.

10. `company.domain_verified`
    - Trigger: accepted work/domain verification.
    - CTA: Continue application.

11. `company.brand_asset_approved`
    - Trigger: logo/brand asset approved for public podium/profile use.

### Payment and ranking lifecycle

12. `payment.confirmed`
    - Trigger: confirmed eligible entry payment.
    - Include amount, currency, payment reference, pricing tier/version and next step.
    - Do not call the message an invoice unless a real invoice document is being issued.

13. `payment.failed`
    - Trigger: payment provider confirms failure or recoverable checkout failure.
    - CTA: Retry payment.

14. `payment.top_up_confirmed`
    - Trigger: confirmed eligible ranking-support top-up.
    - Include amount and updated confirmed support/rank only after deterministic recalculation.

15. `payment.refund_confirmed`
    - Trigger: refund/chargeback state becomes effective for the user-facing ledger.
    - Explain that sponsored rank may change because only confirmed eligible support counts.

16. `ranking.overtaken`
    - Trigger: company moves down because another eligible company overtakes it.
    - Rate-limit/dedupe to prevent spam.
    - CTA: View ranking; optional top-up CTA only if legally/product-approved.

17. `ranking.entered_top_three`
    - Trigger: company enters sponsored positions #1/#2/#3.
    - Include exact sponsored/commercial disclosure context.
    - CTA: View podium/share.

18. `ranking.new_number_one`
    - Trigger: company becomes sponsored #1.
    - Strong premium tone, but never imply independent quality leadership or official Games champion status.

19. `ranking.left_top_three`
    - Trigger: company leaves podium.
    - Rate-limit/dedupe; no shaming language.

### Operational/service

20. `support.message_received`
    - Trigger: accepted support/contact form submission.
    - Confirmation only; do not promise response-time SLA unless configured and actually supported.

21. `newsletter.confirm_subscription`
    - Trigger: marketing double-opt-in where required/configured.
    - This is a consent workflow, not a service email.

22. `newsletter.welcome`
    - Trigger: confirmed marketing subscription.
    - Contains unsubscribe/preferences link.

## 5. Marketing consent and unsubscribe model

Marketing consent must be stored separately from account creation and service terms.

Minimum model:
- consent status: pending / subscribed / unsubscribed / suppressed;
- source and consent copy/version;
- timestamp;
- locale;
- confirmation timestamp where double opt-in is used;
- unsubscribe timestamp/reason where available;
- provider contact ID only as an integration reference, never as the source of truth for business identity.

Every marketing email must include a working unsubscribe mechanism and preference-management path. Transactional/service messages must not contain promotional content that would convert them into marketing messages.

## 6. Email event/audit model

Persist an email event record for important launch flows. Suggested fields:
- internal event ID;
- event/template key;
- template version;
- recipient user/company reference;
- normalized recipient email;
- provider;
- provider message ID;
- requested timestamp;
- sent timestamp;
- delivered timestamp if available;
- bounced/complained/suppressed timestamps if available;
- status;
- related entity type/id (application, payment, company, ranking event);
- idempotency key;
- error category/code;
- retry count;
- metadata safe for audit.

Do not store password-reset tokens, verification tokens, API keys or other secrets in email logs.

## 7. Idempotency and anti-spam rules

- Each business event must have an idempotency key so webhook retries cannot send duplicate customer mail.
- Payment emails must be driven by persisted payment state, not only by browser return URLs.
- Ranking notifications must be deduplicated and rate-limited; repeated rank recalculations for the same effective state must not produce repeated emails.
- Never send an email before the underlying transaction/state transition is committed.
- Queue/retry transient provider failures with bounded retries; permanent failures become visible to operators.
- Suppress repeated sends to known hard-bounced/complained recipients where appropriate, while preserving critical operator visibility.

## 8. Brand/design rules

Email should visually match the Origin Trophy product without depending on fragile CSS.

Direction:
- black/dark charcoal field;
- ivory/white body copy;
- restrained champagne-gold accent;
- clean OT mark/logo once final master artwork exists;
- thin rules, generous spacing, premium typography fallback stack;
- no casino/esports/glowing-neon treatment;
- no giant trophy/crown/laurel clichés;
- mobile-first single-column layout;
- accessible contrast;
- clear primary CTA;
- important information must remain understandable with images blocked.

Use inline-safe email styling and a plain-text alternative. Avoid background images as the only carrier of meaning.

## 9. Link and security rules

- All links must use HTTPS and canonical Origin Trophy domains.
- Verification/reset links are signed/random, single-use where appropriate and expire.
- Never put sensitive state directly into human-readable query parameters if avoidable.
- Validate redirect targets server-side to prevent open redirects.
- Do not expose internal reviewer notes, raw provider payloads or sensitive identifiers in email.
- Security/payment messages should include enough context to identify the action without including unnecessary personal data.

## 10. Operator/admin requirements

Admin/reviewer workspace should eventually provide:
- email-event timeline on user/company/application/payment records;
- delivery status and last failure reason;
- safe resend action for approved templates where appropriate;
- no ability to resend expired verification/reset links without issuing a fresh token;
- marketing consent state/preferences;
- suppression/bounce visibility;
- provider message ID for support diagnostics;
- audit event for manual resend/suppression changes.

## 11. Launch acceptance

Email is launch-ready only when all of the following are true:

- verified sending domain and SPF/DKIM/DMARC are configured;
- account verification email works end-to-end;
- password recovery works end-to-end;
- application submitted/changes/approval messages work;
- payment confirmation/failure/refund messages are driven by persisted provider state;
- podium/ranking alerts are idempotent and rate-limited;
- transactional templates have HTML + text versions and mobile rendering checks;
- marketing subscription is explicit and independently revocable;
- unsubscribe works and does not disable service/security mail;
- provider keys are stored only as deployment secrets;
- test/local sending cannot accidentally contact arbitrary real customers;
- email failures are observable to operators;
- all user-facing links resolve to functional routes.

## 12. Provider implementation boundary

Application/business code must emit typed email events and call an internal mail service. It must not call Resend/Brevo directly from arbitrary route components.

Recommended layers:

`business event -> persisted state -> email event/outbox -> template renderer -> provider adapter -> provider webhook -> delivery/audit state`

This gives Origin Trophy reliable retry/idempotency behavior and allows providers to change without rewriting account/payment/ranking logic.
