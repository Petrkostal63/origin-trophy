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
- **Aliases exist (2026-09-25).** `hello@`, `support@`, `billing@` and
  `legal@` are alternate addresses of `office@`, created in the Admin console
  after the founder confirmed the account password there, and listed on the
  user's page. No groups. Inbound and reply test, 2026-09-25, with the
  founder's approval: one message from an outside Gmail address to all four
  aliases arrived in `office@` at 12:08 UTC with no bounce, and the reply from
  `office@` reached that outside inbox (not spam) at 12:11 UTC. This meets the
  condition for `COMPANY_EMAIL_READY=true`, which is set in the reviewed change
  that switches mail on.
- **Gmail is active.** With the founder's approval, Namecheap mail settings
  went from Email Forwarding (no forwarders were defined) to Custom MX with a
  single record: `MX @ smtp.google.com`, priority 1. No other record changed.
  Mail from outside reaches `office@`, and mail from `office@` reaches an
  outside inbox (not spam); both were tested that day.
- **SPF is live (2026-09-25).** `TXT @ "v=spf1 include:_spf.google.com ~all"`
  was added in Namecheap after a full record audit, exactly as approved, and is
  the only SPF record on the apex. Nothing else changed: the MX, the two A
  records, `www` and the four verification TXT records are as they were.
- **DKIM and DMARC are live (2026-09-25).** The founder approved both. The DKIM
  key was generated in the Admin console (2048-bit, selector `google`); the
  TXT record `google._domainkey` was written in Namecheap with the session
  switched to ask-permission mode, and read back from
  `dns1.registrar-servers.com` with the same SHA-256 as the value Google shows
  (`266d55f6…09e0edac`, 410 characters). *Start authentication* was then
  pressed; the console reports "authenticating email with DKIM". DMARC is
  `TXT _dmarc "v=DMARC1; p=none; rua=mailto:office@origintrophy.com; fo=1"`,
  read back the same way. The MX and the apex TXT records are unchanged. How
  they were prepared:
  - **DKIM**: Admin console → Apps → Google Workspace → Gmail → *Authenticate
    email* → generate a 2048-bit key for `origintrophy.com`. Google then shows
    the host (`google._domainkey`) and the value; the record goes to Namecheap,
    and only then is *Start authentication* pressed. The key can only be
    generated from the console, which asks for the founder's password.
  - **DMARC**: once SPF and DKIM both pass, start at
    `TXT _dmarc "v=DMARC1; p=none; rua=mailto:office@origintrophy.com; fo=1"`.
    `p=none` only reports; tightening to `quarantine` and then `reject` comes
    after the reports look clean. Without an `sp=` tag it also covers
    `mail.origintrophy.com`, where Resend's DKIM (`d=mail.origintrophy.com`)
    and return path (`send.mail.origintrophy.com`) align under relaxed
    alignment. Neither record is written without explicit
    approval.

Nothing in this repository creates, changes or depends on provisioning
Workspace. `lib/email/config.ts` names the primary mailbox and the planned
aliases (`companyEmail`). Public contact links stay hidden until
`COMPANY_EMAIL_READY=true`. That flag is set only once the aliases exist and an
inbound and reply smoke test has passed and been recorded.

The Workspace MX record lives on the apex (`origintrophy.com`). Resend sends
from the separate subdomain `mail.origintrophy.com`, and its DNS records go on
that subdomain only. They must never replace or shadow the apex MX.

## Transactional mail

## Template catalogue and language policy

`lib/email/template-catalog.ts` is the canonical list of every Business-v1 mail
Origin Trophy may emit. A template can exist before its business event is wired;
only a committed event/outbox path can actually send it.

The catalogue currently covers 23 templates across:

- account/security;
- Business verification and review;
- brand approval/rejection;
- payment/refund;
- support/top-ups;
- sponsored-ranking movement;
- support/contact acknowledgement;
- newsletter confirmation/welcome.

English is canonical. Locale coverage is **per template**, never assumed for the
whole mail system. A requested language is used only when that exact template is
marked reviewed in the catalogue. Otherwise the entire message renders in
English and its HTML is labelled `lang="en"`; partial mixed-language mail is
not allowed.

Launch-localization priority is explicit in metadata:

- **launch-critical** — account/security actions, Business verification/review,
  brand decisions and money movement. These templates are available in all 20
  supported product locales. English and the existing Czech copy remain on
  their reviewed paths; the other 18 locales use the same versioned renderer,
  locale-aware UTC date formatting and the same escaping/link rules.
- **fallback-ok** — ranking notifications, contact acknowledgement and
  newsletter mail intentionally remain canonical-English fallback for now.

Arabic launch-critical mail renders with `lang="ar" dir="rtl"`. If an Arabic
visitor requests a fallback-ok template, the complete message falls back to
English and is labelled `lang="en"`; mixed-language mail is not emitted.

Marketing remains structurally separate. Newsletter templates are marked
`delivery:"marketing"`, use a marketing footer, and must not be routed through
mandatory service/security preferences. All other catalogue entries are
transactional.

- Provider: **Resend**, behind `lib/email/delivery.ts` (the adapter).
- Sending subdomain: `mail.origintrophy.com`.
- Sender: `Origin Trophy <notifications@mail.origintrophy.com>`.
- Reply-to: `support@origintrophy.com`.
- Marketing mail has no transport and cannot share this one.

Pipeline, as built and as planned:

1. A route records the request as an intent on the mail queue: its bindings
   `AUTH_RESET_QUEUE`, `AUTH_VERIFICATION_QUEUE` and `BUSINESS_WORK_EMAIL_QUEUE`
   all name the one queue, `origin-trophy-mail`. Without a queue binding the
   route answers 503 instead of promising mail. The deploy overlay writes these
   bindings only while the descriptor's `mail.vars.MAIL_ENABLED` is `"true"`,
   so that variable is the one switch for the whole path.
2. The mail Worker (`workers/mail`, slice 3) consumes the queue and prepares
   each intent with the reviewed method for its kind: token, audit event and a
   sealed outbox row commit together, and a redelivered intent never mints a
   second token. Settled intents are acknowledged. A failed preparation is
   retried after 30, 60, 120 and 240 s, then goes to the dead-letter queue
   `origin-trophy-mail-dlq`. The Worker refuses to prepare anything while mail
   is off, misconfigured or missing its envelope key, and hands the batch back
   to the queue instead. `lib/email/mail-consumer.ts` holds the logic; the
   Worker only wires it to Cloudflare. The runbook is in `docs/DEPLOYMENT.md`.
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
   The mail Worker runs the drain after every batch and once a minute. A row
   that failed waits 30 s, then 1, 2, 4, 8 and 15 minutes before its next
   attempt, so a burst of throttling cannot use up its attempts. After 8
   attempts it is parked as `failed`, about three quarters of an hour after the
   first try and inside the one-hour life of a reset link.
4. Resend webhooks (slice 4) arrive at `POST /api/webhooks/resend` on the
   application (`lib/email/resend-webhook.ts`). The Svix signature is checked
   on the raw body before anything is parsed: HMAC-SHA256 over
   `<svix-id>.<svix-timestamp>.<body>` with the `whsec_` secret
   `RESEND_WEBHOOK_SECRET`, compared in constant time, with a timestamp within
   five minutes. Each authentic event is kept once under its `svix-id`
   (`mail_webhook_events`, migration `0020`), so Resend's retries (for about a
   day) and dashboard replays change nothing. Events keep no address and no
   subject, only the bounce classification.
   The event moves its outbox row's `delivery_status` forward and never back:
   sent → delay → delivered → failed → bounced / suppressed → complained.

   A bounce is read by Resend's three documented classifications, and only one
   of them suppresses an address:

   | `bounce.type` | Meaning | Row becomes | Suppressed? |
   |---|---|---|---|
   | `Permanent` | hard bounce; it will never arrive | `bounced` | **yes** |
   | `Transient` | soft bounce (mailbox full, message too large, a temporary refusal) | `delivery_delayed` | no |
   | `Undetermined` | bounced, but the reason was not stated | `failed` | no |
   | missing or unrecognised | read as undetermined | `failed` | no |

   The comparison ignores case and surrounding space, because the provider
   writes the classification capitalised in webhook payloads and lower case in
   its API. Suppressing on anything but `Permanent` would cut a real member off
   from their own password reset, so the code fails towards still sending.

   A permanent bounce or a provider suppression puts the address on
   `mail_suppressions`, and the next drain cancels pending account mail to it
   (`cancelSuppressedAuthMail`, status `suppressed`). A complaint is recorded
   for the future marketing path, but it does not stop account or security
   mail. Lifting a suppression is operator work (P0.7).
   The answers are chosen for Resend: 200 for anything authentic (even an event
   this code does not read), 401 for a bad signature or timestamp, 503 while
   unconfigured or when storing fails, so Resend retries.

**Application mail** (slice 5, `lib/email/application-mail.ts`): received,
changes requested, approved, rejected. These follow the master plan's
"committed business event → persisted outbox". Every application transition
already writes an `application.transition` audit row in the same transaction
as the state change, and `projectApplicationMail` turns those rows into
`application_mail_outbox` rows (migration `0021`). The services that own the
transitions are not touched.
- The audit id is unique in the outbox, so projecting again never mails twice.
- A transition that did not commit has no row and gets no mail.
- A transition older than a day is not mailed, so the first deployment does
  not mail history.
- The mail goes to the applicant's account address and links to
  `/join/business`.
- A change request carries the reviewer's notes, quoted. An acceptance or a
  rejection does not carry the reviewer's own notes.
- Picking an application up for review sends nothing.

`deliverPendingApplicationMail` sends with the same rules as account mail:
one idempotency key per row, a byte-identical retry, the backoff, the 8-attempt
cap, and a permanent refusal parked at once. A disabled account or a
suppressed address is cancelled first. The webhook applies delivery reports
to either outbox.

**Payment mail** (`lib/email/payment-mail.ts`, migration `0038`): projected
from committed `payment_events` rows (written by reconciliation in the same
batch as support, ledger and participant events) into `payment_mail_outbox`.
An order's first state mails `payment_confirmed` (entry) or
`support_topup_confirmed` (top-up); a state whose reversed amount grew (refund,
dispute opened or lost) mails `payment_refunded` for the amount taken back. A
won dispute sends nothing; `payment_failed` is not sent (no committed failure
signal). (event id, purpose) is unique, so projecting twice never mails twice.
The recipient is the member who accepted the order's payment terms, else the
company owner, in their `preferred_locale`; the row stores only company name
and the formatted amount. Only live orders mail; test-mode orders are
projected only when `MAIL_PROVIDER=capture` (which itself only delivers to
`.test` addresses). Delivery rules (suppression, disabled accounts, backoff,
8-attempt cap) match application mail; `drainPaymentMail` runs with the others.

**Ranking movement mail** (`lib/email/ranking-mail.ts`, migration `0039`):
projected from rank events in `participant_events` (`new_number_one`,
`entered_top_3`, `left_top_3`, `participant_overtaken`) into
`ranking_mail_outbox`, one row per (event, current company member with a
verified address); that pair is unique, so projecting twice never mails twice.
Dedupe/rate limit: at most one ranking mail per member and company per 12 hours
(`RANKING_MAIL_WINDOW_MS`, measured on event times); within one payment the most
important movement wins (new #1, then top three entered, left, overtaken). The
rest stay as `skipped` with `rate_limited`, `preference_off` (the optional
`ranking` notification category is off) or `no_position` (left the board), so
the outbox records why nothing was sent. Only live boards mail; test boards
only under `MAIL_PROVIDER=capture`. Mail states company name and position,
never an amount. Delivery also cancels rows whose member left, was disabled or
switched ranking mail off since projection; `drainRankingMail` runs with the others.

**One drain, both outboxes.** The mail Worker runs both passes after every
queue batch and once a minute (`drainAuthMail`, `drainApplicationMail`). Account
mail is parked, then cancelled where the address is suppressed, and only then
sent, so a hard-bounced address is never written to again. Application mail is
projected and sent in the same pass; it needs no queue, because the transitions
it reads are already durable. The two passes are independent: one failing
leaves the other's work done, and every queue message stays acknowledged
either way.

Links in mail are built only on `APP_BASE_URL`. In production that may be
`https://origintrophy.com`, `https://www.origintrophy.com` or the founder
preview `https://origin-trophy.petrko63.workers.dev`; anything else fails
closed.

Capture mode (`MAIL_PROVIDER=capture`) is for tests. It never touches the
network, accepts only `*.test` recipients, needs an explicit sink, and is
refused in production.

## The look: the site, in a mail

Every mail is set in one layout, `lib/email/layout.ts`, so all 23 templates in
all 20 locales share one look. On 1 October 2026 the founder asked for the OT
direction and the feel of a company instead of plain mails, with no space
programme. A first draft set each mail as a paper letter. The founder found it
lacked the logo and did not feel like OT, and asked for livelier words. The
look is now the site itself:

- The site's night (`#0a0a0c`), with the orbit mark and the wordmark
  `ORIGIN TROPHY` above one card (`#121216`, the site's card).
- In English and Czech, a gold kicker above the heading names the kind of
  mail: "Your account / Tvůj účet", "Payment / Platba", "Sponsored ranking /
  Sponzorovaný žebříček". Other locales have no kicker until one is written
  for them. English is never borrowed for it.
- The heading is set like the homepage's: a large serif, tightly tracked. The
  body uses the system sans the site falls back to (SF, Segoe UI, Roboto).
- The action is the site's gold button: a gradient where clients support it,
  solid gold elsewhere. The same link is written out beneath it for clients
  that strip buttons.
- Reviewer notes appear as a quoted block, with a gold rule on the side where
  reading starts. The footer sits quietly on the night.

The mark is the only image. `lib/email/mark.svg` (the approved orbit mark) is
rendered by `node scripts/generate-mail-mark.mjs` into `lib/email/mark.ts`, a
128 px PNG of about 3.6 kB. The delivery adapter attaches it inline under
Content-ID `ot-mark` to every message whose HTML shows it. Nothing is fetched to
display it, so it shows with remote content blocked, and opening a mail tells
nobody anything.

The layout keeps these rules:

- No remote images, fonts, stylesheets, scripts or tracking.
- It is built from tables with inline styles, plus `bgcolor` for Outlook. The
  one `<style>` block only tightens the card on narrow screens.
- The inbox preview line is the first paragraph.
- Arabic mirrors through `dir="rtl"`.
- The output depends only on the words, so a retry repeats the same bytes,
  attachment included.

The English and Czech wording was rewritten in the same pass, in the site's
voice. It is short and sure of itself, with no "!", and Czech uses "ty" and
stays gender-neutral. Account and security mail stays calm. Money and ranking
mail keeps its exact meaning: only confirmed eligible support counts, and a
sponsored position is paid visibility, never a verdict on quality. Every
template moved to `.v2`. The other 18 locales keep their existing translations
until they are rewritten in the same voice.

Both outbox senders now persist the complete provider request, encrypted, before
network I/O. A retry reuses those original bytes and the same key across layout,
wording, attachment and configuration changes. Existing pending v1 requests
retain an immutable compatibility renderer; new requests use the current one.
The first rollout must pause old senders before the additive backfill and keep
their original configuration. See [Mail provider replay safety](MAIL_PROVIDER_REPLAY.md)
for the exact migration/rollout sequence, provider dedup deadline and regressions.

HTTP 409 distinguishes an in-flight duplicate (retryable) from a mismatched
payload under the same key (permanent). The provider's error text is never
returned or logged. The browser approval viewer/export maps the bundled mark
to a self-contained data URL; actual emails still use the inline CID attachment.

## Gates before `MAIL_ENABLED=true`

All of them, in the founder-only preview first:

0. **The reply-to mailbox exists.** Transactional mail sets reply-to
   `support@origintrophy.com`. On 2026-09-24 the founder approved it as an
   alias of `office@`, but it is not created yet. Until it exists, transactional
   mail stays off: `MAIL_REPLY_TO` accepts only the four company aliases, and
   none of them exists yet. Gmail is already active on the apex MX, so replies
   will arrive once the alias exists.
1. **Resend account and sending domain. DONE 2026-09-25 (verification
   running).** `mail.origintrophy.com` is a domain of the Resend workspace
   `origintrophy`, region Ireland (eu-west-1), domain id
   `9e775295-18cc-4e5b-ae7f-505503a0bc50`. After a full record audit (the apex
   MX, SPF, A, `www` and verification records unchanged; nothing existed under
   `mail`), exactly the three records Resend needs for sending were added in
   Namecheap, TTL Automatic, and read back from `dns1.registrar-servers.com`:
   - `TXT resend._domainkey.mail`: the DKIM key Resend shows
     (`p=MIGfMA0GCSq…IDAQAB`), copied character for character;
   - `CNAME send.mail` → `send.forge.rmta.net`;
   - `CNAME rsend.mail` → `rsend-euw1.forge.rmta.net`.

   Two optional records Resend offers were **not** added: `MX mail` →
   `inbound-smtp.eu-west-1.amazonaws.com` (receiving; nothing receives at
   `mail`), and its `_dmarc` suggestion, which sits on the apex and waits for
   the founder's DMARC decision above. Click and open tracking stay off: Resend
   tracks only through a custom tracking subdomain, none is configured, so links
   reach members exactly as the templates build them on `APP_BASE_URL`.
2. **Secrets in a Worker secret store only. DONE 2026-09-29.**
   `AUTH_MAIL_ENVELOPE_KEY` was generated and piped into the mail Worker's
   secret store on 2026-09-25; its value was never displayed or stored
   anywhere else. `RESEND_API_KEY` is on the mail Worker and
   `RESEND_WEBHOOK_SECRET` on the application, both entered by the founder in
   the dashboard on 2026-09-29; the API key was created in Resend with
   *Sending access* for `mail.origintrophy.com` only. No value passed through
   the agent, the repository or a plain variable, and the agent only ever reads
   the secret *names*. An unused secret named `Origintrophyresend` also sits
   on the application from an earlier attempt; nothing reads it, and it should
   be deleted. The sending credentials go to the
   mail Worker only, and the web application never holds them; the webhook
   secret can only verify, so it belongs to the application, which receives the
   deliveries. None of them is ever in the repository, a chat or a plain
   variable.
3. **Queues, consumer and dead-letter queue exist. DONE 2026-09-25.**
   `origin-trophy-mail` and `origin-trophy-mail-dlq` are created, and
   `origin-trophy-mail` is deployed as their consumer with `MAIL_ENABLED`
   `"false"`, as in `docs/DEPLOYMENT.md` ("The mail Worker"). The application
   still gets no queue bindings: they arrive in the same reviewed change that
   switches mail on.
4. **The webhook is reachable and registered. DONE 2026-09-29.**
   - Registered in Resend (webhook `8f96a883-1b5b-4da7-98e0-46f45b86ee4b`,
     enabled) at `https://origin-trophy.petrko63.workers.dev/api/webhooks/resend`
     for exactly the seven events the code reads: `email.sent`,
     `email.delivered`, `email.delivery_delayed`, `email.bounced`,
     `email.complained`, `email.failed`, `email.suppressed`.
   - Access: a separate self-hosted application "Resend webhook (bypass, exact
     path)" with the single destination
     `origin-trophy.petrko63.workers.dev/api/webhooks/resend` and one policy,
     *Bypass* for Everyone. "All Workers" and its "Founder only" policy are
     unchanged. Checked anonymously the same day: `POST /api/webhooks/resend`
     reaches the application (503 `webhook_unavailable` until the secret is
     set; GET is 405); `/`, `/login`, `/api/webhooks` and
     `/api/webhooks/resendx` still stop at the Access login, and
     `npm run cf:verify-gate` passes on all four paths.

     The exact shape of the exception, probed anonymously on 2026-09-29:

     | request | answer | Access |
     |---|---|---|
     | `POST /api/webhooks/resend` | 401 (unsigned), 413 (over 256 KiB), 405 for GET | bypassed |
     | `POST /api/webhooks/resend/` | 401 | bypassed |
     | `POST /api/webhooks/resend/x` | 404 | bypassed |
     | `POST /api/webhooks/RESEND`, `/Api/Webhooks/Resend` | 404 | bypassed |
     | `POST /api/webhooks/resendx`, `/api/webhooks`, `/api/auth/csrf`, `/account` | 302 to the Access login | protected |

     So the exception is matched **case-insensitively and together with
     everything below the path**, which is wider than the one route. It is
     still safe: the application serves nothing else under that prefix and
     answers 404, and the one live handler refuses anything without a valid
     signature. It is recorded here because "exactly this path" is how the
     policy reads, not how it matches.
   - The signing secret is set (gate 2). Once it existed, an anonymous
     `POST /api/webhooks/resend` answered **401** instead of 503: the bypass
     reaches the application and the signature check refuses an unsigned body.
     The application only verifies with it, and sends nothing.
5. **Smoke tests on the preview. STILL OPEN.** Mail is switched on in the
   founder-only preview since 2026-09-29 (PR #48): the preview descriptor
   carries `MAIL_ENABLED=true` and `COMPANY_EMAIL_READY=true`, the mail Worker
   was deployed first (version `78c201cd-855c-411b-a6c3-94f506288f71`) and the
   application second with its three queue producers (version
   `2bfa5a83-bf6c-44c5-8607-88b1fc7a99a2`). The Access gate check passes, and
   over a cron tick the Worker logs `outcome: ok` with both drains running, so
   the enabled configuration, the envelope key and the API key are all good.
   **The queue path is proven end to end (2026-09-29).** With a
   founder-authenticated session, `POST /api/auth/password-reset/request`
   answered **202** `{"status":"reset_requested"}`, and `wrangler tail` on the
   mail Worker showed the batch arrive and settle: `batchSize 1`, `outcome ok`,
   no exceptions, twice. The address belonged to no account, so nothing was
   minted and the drain counters stayed at zero - which is the neutral answer
   the route promises. Route → queue → consumer → prepare is therefore live;
   what is still unproven is delivery through Resend, which needs a real
   account.

   **Running these tests found a P0 blocker that had nothing to do with mail**:
   PBKDF2 above 100k iterations is refused on Workers, so every sign-up and
   sign-in in the deployed application threw. Fixed in PR #49; until it is
   reviewed and merged, no account can be created, so the journeys below are
   blocked behind it. The preview currently runs a local integration of PR #48
   and PR #49 together, which is the only way to exercise them.

   **Gate 5, run on 2026-09-29 once both blockers were fixed.** The whole path
   works end to end on the founder-only preview:

   | journey | result |
   |---|---|
   | sign-up | `202 verification_pending`; the account exists |
   | password reset requested | `202 reset_requested`; the queue batch is consumed and the row `prepared` |
   | the mail itself | `Reset your password` from `notifications@mail.origintrophy.com` reached the inbox, not spam; Resend reports **Delivered** |
   | the link | on `https://origin-trophy.petrko63.workers.dev/reset-password?token=…`, **not** rewritten through any tracking domain, with the expiry written as a fixed UTC moment |
   | reset completed | the new password signs in (`200`) |
   | the token is single-use | replaying it answers `400` |
   | the old password | `401`: the old credential is dead and every session was signed out |
   | **Permanent bounce** | sending to `bounced@resend.dev` bounced; the webhook delivered `email.bounced` with `"type": "Permanent"`, `subType: "General"`, and the application answered **200 `{"status":"recorded"}`** on the first attempt |
   | **suppression before send** | the next reset for that address was `prepared: 1` and then `cancelled: 1`, `delivered: 0`, `failed: 0` - and Resend's log still shows exactly one message to it, so the provider was never called a second time |

   Not covered live: a **Transient** bounce, because the provider offers no test
   address that produces one, and the Business work-email journey. Transient
   handling stays covered by the unit tests, which walk all three
   classifications. Both remain open for gate 5.

   **Re-run on the separated preview database, same day.** The preview no
   longer shares production's database (`origin-trophy-preview`, all migrations
   0000-0022 applied), so these runs wrote nothing to production data:

   - sign-up 202, sign-in 200, wrong password 401, unknown address 401,
     duplicate sign-up 202 (neutral), short password 400 - each round trip
     around 400 ms, and the two rejections within 30 ms of each other, so the
     derivation cost does not tell an attacker whether the address exists.
   - reset mail delivered, the link completed the reset (200), replaying the
     token answered 400, the new password signed in (200) and the old one 401.
   - the hard-bounce address bounced, and the next mail to it was
     `prepared: 1`, `cancelled: 1`, `delivered: 0`.
   - a credential left in the superseded `pbkdf2-sha256` format answers **401**
     in 381 ms against an unknown address's 404 ms: it fails closed rather than
     erroring, and the timing does not distinguish the two.
   - the provider's log shows exactly one message per prepared row, so retries
     under the same idempotency key never duplicate a send.

   Test data on the **preview** database (not production): `petrko63+ot-s1@gmail.com`
   and `bounced@resend.dev`. The three accounts from the earlier runs
   (`petrko63+ot-e2e-1@`, `petrko63+ot-e2e-2@`, `bounced@resend.dev`) are in
   the **production** database, from before the split, and still want removing.

   Each journey still needs a disposable address and a recorded cleanup. Not
   because the data would reach production - the preview has its own database
   now - but because a real address receives real mail, and a reused one makes
   the next run's evidence ambiguous: create account → verification mail → verify;
   password reset, including a same-request retry; Business work email →
   verify; a bounce or failed delivery; a safe resend from the outbox; the
   Access gate still stops anonymous visitors.

**Operations alert** (`lib/email/ops-alert.ts`, migration `0040`): once per UTC day, only when something needs
attention, the mail Worker sends a plain-text mail to `office@`. It covers payment events that failed (24 h) or are
stuck (15 min), rank changes the live board owes, failed mail (24 h), and applications waiting for review for over
48 h. Each day has one `ops_alerts` row. A failed send is retried up to 5 times.

**Listing notice** (`lib/email/listing-notice.ts`, migration `0041`): after an automatic approval on the domain basis,
the company's own domain gets one English notice (`info@`, or `contact@` when the applicant's mailbox is `info@`) that
an application in its name was approved, with `support@` to have the company removed. The rule comes from the
independent review of #158.

**Moderation notice** (`lib/email/moderation-notice.ts`, migration `0042`): EU DSA statement of reasons. When a reviewer
hides a company profile or shows it again, each verified, enabled owner and admin gets one English mail with the
recorded reason and `support@` for reconsideration. Projected from the `company.profile_hidden` and
`company.profile_restored` audit events.

## Weekly recap (lib/email/weekly-recap.ts, migration 0044)

Monday from 05:00 UTC, each verified member of a company on the live board gets one recap per ISO week: the current sponsored position and the one a week earlier (from recorded `rank_changed` events, so refunds count), and visits to its own links in the last 7 days (`outbound_clicks`). Quiet weeks (no move, no visit) are not mailed. Respects the `ranking` preference, suppressions and disabled accounts; rows older than two days are cancelled rather than sent late. English; never states an amount. Unique per (week, company, member).
