# Recipient language for existing transactional mail

Base: 9cb301404958e3377ea8eea8769823940d002336. Branch: codex/mail-recipient-locale.
PR #93 translation-only slice accepted at exact 39b7c74 (actual CI 36952886803),
merged into this base. Recipient-locale slice remains pending independent critical
review and actual CI; no launch checklist item is marked complete.

Migration 0028 adds a constrained accounts.preferred_locale and locale snapshots
on auth_mail_outbox (account verification, password reset, work-email verification)
and application_mail_outbox. All 20 existing site locale codes are supported.
Existing accounts and outbox rows default to English. No address/country inference.
No old PR 76/79 migration is merged; 0024-0027 role, TOTP, mutation and mail-request
migrations retain their original behavior.

New registration uses the existing chooseLocale resolver: ot-language cookie,
then Accept-Language, then English. The locale is part of the new account INSERT,
never an UPDATE/upsert: existing-address and simultaneous losing registrations
cannot change the winner's preference. A submitted locale body field has no effect.

POST /api/account/locale accepts a supported locale for the active authenticated
caller's account only. It preserves guardMutation's request-local database capability,
uses the account rate limit, and is wrapped by mutationHandler. The same database
batch rechecks session expiry/revocation, account lifecycle and platform role.
Shared guests cannot write. Invalid input is 400, missing identity is 401, denied
standing is 403, exhausted rate is 429, and persistence/limiter outage is 503.

The signed-in language picker persists before changing its cookie/reloading;
failure remains visible and retryable. Anonymous and shared guest selection changes
only the local cookie. The sign-in page resolves that visitor's language, and after
successful password/second-factor authentication the actual form uses the authenticated
endpoint to sync it before navigating. Failed sign-in and neutral sign-up never sync
an existing account. Persistence failure says the session is signed in but the language
was not saved; retry sends only the preference request. The shared guest's read-only
refusal permits navigation without claiming any account preference was written.

Auth/work-email fulfilment and application event projection snapshot the account
preference in the outbox INSERT. Password-reset request still schedules one generic
intent without any database lookup; its wire intent is unchanged. Existing account,
claim-generation, token, single-use and enabled-state predicates are unchanged.
Each drain passes the stored locale to the sender. A later preference change affects
future messages; it does not rewrite an existing outbox or reproject a known event.

Sender options.locale is legacy-v1-only original configuration. Current messages
use their per-message locale, defaulting to English when absent.
Current rendering uses the per-message locale INSIDE MailRequestStore.resolve's
build callback. The first encrypted provider request remains canonical, including
its body and template version, across provider-response loss, preference changes,
configuration/deploy changes and concurrent preparations. A v1 lineage row still
uses the original options.locale and archived renderer; its new default-English
snapshot does not replace that historical rendering choice. Sealed requests do not
rerender at all. Original sending configuration and rollout quiescence remain required
as documented in MAIL_PROVIDER_REPLAY.md.

Scope excludes welcome/password-changed triggers, translations/branding, provider
store/configuration, mail worker activation, secret changes, live email and money.
Transport proves selected-language propagation, not independent translation quality
or deployed browser/inbox acceptance. Those remain separate launch checks.

Tests cover cookie/default/header signup and duplicate races; real authenticated
sign-in followed by preference sync; guards/ownership/input/rate/outage and revoked,
expired, disabled and guest races at commit; all 20 locales across the seven existing
message purposes; lookup-free reset scheduling; fresh and upgraded schema constraints;
unchanged archived v1 and sealed requests; lost-response retries and concurrency;
and actual form/picker callbacks with honest failure and retry states.
