# Origin Trophy — Master Product & Execution Plan

Status: **single source of truth**

Owner: Founder
Last updated: 2026-09-15

> This file is the authoritative product, architecture, launch and acceptance specification for `Petrkostal63/origin-trophy`.
>
> If code, an issue, an old commit, a comment, or any other document conflicts with this file, **this file wins** until it is intentionally updated.
>
> `TASKS.md` is the execution checklist derived from this plan. Do not create competing product-spec documents.

---

# 1. Immediate objective

Ship a **production-capable paid pre-season MVP** of Origin Trophy that can accept the first real company safely and transparently.

The first real company must be able to:

1. understand what Origin Trophy is and what the sponsored pre-season is;
2. create an account and verify its email;
3. create/claim a company and prove a work/company relationship;
4. submit a complete resumable application;
5. be reviewed without direct database edits;
6. provide an approved company logo/profile;
7. see the correct launch price before payment;
8. pay in test/live mode through a proper provider flow;
9. appear on the Sponsored Founding Board only after approval and confirmed eligible payment;
10. add eligible promotional-support top-ups;
11. see deterministic rank changes after confirmed payments/refunds;
12. receive transactional emails for important account/company/payment/ranking events;
13. share its approved public profile/podium position;
14. use the product on desktop, mobile web and installed PWA.

Do **not** block this launch on Origin Games, native mobile apps, AI video, physical Trophy production, full automated KYB/KYC, final self-hosting, or final brand trademark registration.

---

# 2. Product boundaries and non-negotiable rules

## 2.1 Sponsored Founding Board — launch product

The pre-season board is intentionally a **commercial sponsored visibility ranking**.

Canonical ranking rule:

> **Higher total confirmed eligible promotional-support payment = higher Sponsored Founding Board position.**

Eligible support normally equals:

- confirmed base-entry payment; plus
- confirmed eligible promotional-support top-ups; minus
- refunds, chargebacks or amounts made ineligible by an audited operator decision.

There is:

- no quality score;
- no editorial score;
- no hidden normalization;
- no Games-performance weighting;
- no ability for advertising purchases to silently add rank credit.

Public copy must say clearly that sponsored position is commercial visibility based on confirmed eligible promotional support and is **not** an independent company-quality assessment, official competitive result, or Trophy championship result.

## 2.2 Tie-break

Default tie-break:

1. higher eligible support total;
2. if equal, earlier timestamp at which the currently tied total first became confirmed;
3. then deterministic stable fallback such as company ID.

The rule must be disclosed and configurable.

## 2.3 Launch pricing experiment

Initial EUR minimum-entry tiers:

- **Founding Ten:** first 10 paid/accepted companies — minimum **EUR 25**;
- **Early Founders:** companies 11–50 by accepted confirmed initial-payment order — minimum **EUR 50**;
- **Standard:** company 51 onward — minimum **EUR 100**.

These are minimum entry prices, **not rank positions**.

A later company paying EUR 500 must rank above an earlier Founding Ten company with EUR 25 if both amounts are eligible and confirmed.

Requirements:

- pricing tier, thresholds, currency, campaign dates and top-up rules are admin-configurable;
- every payment stores pricing tier/version used;
- first ten paid companies receive a permanent non-ranking **Founding Ten** badge;
- badge creates no extra rank credit and no future Games advantage;
- launch UI may display remaining Founding Ten spots truthfully;
- no ranking/discount benefit may be exchanged for Product Hunt votes or similar engagement.

## 2.4 Podium

Top 3 is the primary public promotional surface.

For #1/#2/#3 show:

- approved company logo;
- rank;
- company name;
- country;
- sector;
- sponsored/commercial disclosure;
- approved support display metric/amount;
- public profile link.

Share/social content primarily triggers when podium composition/order changes, especially a new #1. Do not spam every lower-table movement.

## 2.5 Advertising

Advertising is a separate commercial system.

Examples:

- homepage premium sponsor;
- map/region spotlight;
- country sponsor;
- sector sponsor;
- featured company/profile;
- sponsored story/video;
- newsletter/social sponsor;
- later Games match/challenge sponsor.

An ad purchase does **not** affect Sponsored Founding Board rank unless a commercial offer explicitly creates a distinct eligible support ledger component.

Keep these ledgers distinct:

1. ranking-support payments;
2. advertising purchases;
3. future Games/production payments;
4. future Games results/ratings.

## 2.6 Future Origin Games

Origin Games is a later verified company-vs-company competition layer.

Hard rule: **the official competitive Trophy cannot be bought**.

Future disciplines may include chess, knowledge battles, original tactical games, employee battles, AI-agent battles and hybrid formats. Games results/ratings remain separate from sponsored ranking.

No fake Play/Challenge/Live buttons are allowed before those flows genuinely exist.

---

# 3. Current codebase reality

The repository already contains a premium responsive frontend scaffold and public routes, but launch-critical backend behavior is not complete.

Current known technical state:

- Next-compatible React/Vinext + TypeScript;
- premium black/ivory/metal frontend shell;
- homepage, rankings, promotion ranking, countries, sectors, company profile, join and Games teaser routes;
- implementation branch has a canonical participant boundary, 27 Drizzle tables, five migrations and tested internal company/payment repositories;
- public company/ranking reads use persisted live-mode records with honest empty states; fixtures are not production participants;
- authentication, workflow UI, canonical payment reconciliation and email outbox are not complete end-to-end;
- public domain deployment exists, but the product must not be treated as production-ready just because pages render.

Priority is now **functional implementation**, not additional concept redesign.

---

# 4. Target architecture for the launch MVP

Use a modular monolith. Keep the repository platform-portable.

Suggested shape:

```text
Browser / PWA
  -> Public routes
  -> Account + company workspace
  -> Operator/reviewer workspace
  -> Server actions/API boundaries
      -> auth/session service
      -> company/application service
      -> verification service
      -> payment service
      -> sponsored ranking service
      -> ad inventory service
      -> email/outbox service
      -> analytics/event service
  -> persistence
      -> relational DB via Drizzle
      -> object storage for approved/queued assets
      -> provider adapters (payment/email/storage)
```

## 4.1 Database

Production target should remain compatible with PostgreSQL + Drizzle. If the current hosted runtime requires an HTTP/worker-compatible DB connection, use an adapter rather than coupling business logic to raw TCP.

Do not let the final hosting decision block application-layer work.

## 4.2 Provider abstraction

External providers must be behind internal adapters:

- payment provider — Stripe is the preferred first test-mode candidate, but business logic must not be Stripe-specific;
- transactional email — Resend preferred;
- marketing email — Brevo preferred or equivalent;
- object storage — provider-neutral interface;
- future KYB/KYC — provider-neutral interface.

No arbitrary UI component should call provider APIs directly.

## 4.3 Auditability

Money, eligibility, verification, rank changes, privileged account changes and manual overrides must be traceable.

No secret tokens/API keys/raw sensitive evidence in application logs.

---

# 5. Canonical launch data model

Implement and migrate at least the following logical entities. Exact table names may vary, but business behavior may not.

## Identity and access

- users;
- user_emails;
- email_verification_tokens;
- password_reset_tokens;
- auth_sessions;
- security/audit events.

Requirements:

- tokens single-use where appropriate;
- short expiry for security tokens;
- store token hashes rather than reusable cleartext secrets where practical;
- secure session invalidation/recovery;
- server-side authorization on every protected mutation.

## Company and membership

- companies;
- company_profiles;
- company_memberships;
- company_claims/applications;
- company_domain_verifications;
- representative attestations;
- company_brand_assets;
- review decisions/requests;
- company audit history.

Minimum company roles:

- Owner;
- Admin;
- Viewer.

## Participant and ranking-universe boundary

Business is the only P0 launch vertical. Shared infrastructure must remain compatible with a future People vertical without mixing the two ranking universes.

- every company/person profile maps to one canonical participant identity;
- Business-specific and Person-specific records remain separate;
- lifecycle, publication, verification, moderation and ranking-eligibility state are shared canonical concepts;
- every ranking universe explicitly declares `business` or `person`;
- Business and People Sponsored Rankings never mix;
- People launch functionality must not delay Business P0;
- future public-figure/representative activation requires appropriate ownership or representation verification;
- no fabricated celebrity participation or endorsement.

## Pre-season campaign/config

- campaign/season configuration;
- pricing tiers + versions;
- cohort counters/order;
- ranking/tie-break configuration;
- feature/publication flags;
- supported currency configuration.

## Payments and commercial ledger

- checkout/payment records;
- provider event/webhook records;
- payment ledger entries;
- refunds/chargebacks;
- eligible support ledger;
- invoices/receipt references where applicable;
- idempotency keys;
- pricing version reference;
- audit history.

Store money as integer minor units + currency code.

Keep gross supporter payment, eligible Sponsored Ranking credit, future reward liability, platform revenue, processor fees, reserves, refunds, chargebacks, advertising revenue and Games/production revenue as distinct accounting categories. Support source must distinguish self-support from third-party support and remain extensible. Duplicate provider events must not double-count money or ranking credit.

P0 does not enable live payouts, does not assume a 50/50 reward split and must not create a bespoke stored-value wallet. Any future reward/payout policy requires an explicit configurable version before liability is posted.

## Sponsored ranking

- calculated current support totals;
- rank snapshots/events or another replayable deterministic representation;
- podium-change events;
- support/rank history.

The public board must be reproducible from eligible persisted ledger state.

## Advertising

- placement definitions;
- placement availability/windows;
- campaigns/purchases;
- creatives;
- destination URLs;
- approval status;
- disclosure label;
- start/end dates;
- impressions/clicks;
- commercial/payment reference;
- audit history.

## Email

- email outbox/events;
- template key/version;
- recipient references;
- provider + provider message ID;
- requested/sent/delivered/bounced/complained/suppressed state;
- related entity references;
- idempotency key;
- retry count/error category;
- marketing consent/preference state.

Never store verification/reset tokens in email audit rows.

---

# 6. Exact execution order

Codex must work in this order unless a later step can be safely implemented in parallel without introducing a conflicting architecture.

## Phase 0 — repository cleanup and guardrails

Goal: one unambiguous source of truth.

- Use this file as the only master spec.
- Use `TASKS.md` as the only live execution checklist.
- Remove/replace old contradictory product docs.
- Keep history in Git rather than leaving obsolete active specs in the working tree.
- Do not reintroduce old overall-score logic into the Sponsored Founding Board.

Acceptance:

- README and AGENTS point to this file + TASKS only;
- no active doc tells Codex that payments are excluded from launch;
- no active doc says sponsored rank is normalized by company quality.

## Phase 1 — persistence and configuration foundation

Goal: stop treating fixtures as production state.

Implement:

- Drizzle schema + migration(s);
- repository/service layer;
- campaign configuration with EUR 25/50/100 default tiers;
- audit event framework;
- seed data clearly isolated as dev/demo only;
- config/env validation;
- test DB path.

Acceptance:

- app can create/read/update persisted launch records;
- production routes do not silently treat fixture companies as real;
- migrations are repeatable;
- all money fields use integer minor units;
- `npm run check`, `npm run lint`, `npm run build` pass.

## Phase 2 — authentication and account security

Implement end-to-end:

- sign up;
- sign in;
- sign out;
- verified email;
- invalid/expired verification link state;
- password reset/recovery;
- session persistence + logout/invalidation;
- rate limiting on auth-sensitive routes;
- security events;
- role-aware authorization helper.

Acceptance:

- no account enumeration in password reset UX;
- protected mutations enforce authorization server-side;
- expired/used tokens fail safely;
- account recovery works without database edits.

## Phase 3 — company onboarding and verification

Implement `/join` as a resumable real workflow:

1. authenticated account;
2. verified email;
3. legal/display company data;
4. official domain;
5. work email/domain verification path;
6. country + primary sector;
7. representative attestation;
8. company description + website;
9. logo/brand asset submission;
10. acceptance of current rules/disclosures;
11. save draft/resume;
12. submit;
13. submitted/under-review/changes-requested/approved/rejected states;
14. reviewer-safe change requests;
15. resubmission;
16. approved company unlocks payment step.

Do not require bespoke identity-document uploads at launch unless later explicitly approved. Keep KYB/KYC integration points pluggable.

Acceptance:

- founder/operator can process a normal application through UI;
- customer never needs a manual DB correction to continue;
- company roles/ownership are enforced;
- public logo never appears until approved for use.

## Phase 4 — transactional email and newsletter plumbing

### Human inboxes

Founder decision from master issue #6 (2026-09-15): Google Workspace at production cutover.
One primary user/mailbox: `office@origintrophy.com`. Initially route these aliases to that mailbox:

- `hello@origintrophy.com`;
- `support@origintrophy.com`;
- `billing@origintrophy.com`;
- `legal@origintrophy.com`.

These are aliases, not four additional users or shared passwords. Google Workspace handles human correspondence only; do not add SMTP passwords, app passwords, Google service-account keys or Gmail API access to the web app.
Workspace is not the application's customer identity system: customers do not need a Google account, and no company claim is verified merely because this configuration exists.

### Repository configuration contract (implemented)

`lib/email/config.ts` owns the non-secret company destinations and validates runtime configuration.
`contactDestination(env, purpose)` returns the approved hello/support/billing/legal mailto only after `COMPANY_EMAIL_READY=true`; otherwise null. Future contact/support/policy surfaces must use this helper, not invent addresses. These helpers are not yet connected to a public support form.
`mailAppUrl` accepts app-relative paths against a trusted configured origin, not a request Host header. It does not invent routes or mint security tokens.

| Setting | Safe default / production intent |
| --- | --- |
| APP_ENV | development; production only for reviewed real sending |
| APP_BASE_URL | localhost in .env.example; https://origintrophy.com at cutover |
| COMPANY_EMAIL_READY | false until primary mailbox and all aliases pass inbound/reply tests |
| MAIL_ENABLED | false; explicit true needed even when provider/key exist |
| MAIL_PROVIDER | disabled; capture in development/test; resend in production |
| MAIL_FROM | notifications@mail.origintrophy.com (bare address) |
| MAIL_FROM_NAME | Origin Trophy (adapter creates display-name From header) |
| MAIL_REPLY_TO | support@origintrophy.com; billing/legal/hello are permitted approved alternatives |
| RESEND_API_KEY | empty; scoped production key only in deployment secret store |
| RESEND_WEBHOOK_SECRET | empty reserved placeholder; verified webhook handler not implemented yet |
| MARKETING_ENABLED / MARKETING_PROVIDER | false / disabled; fail closed if enabled before implementation |
| MARKETING_FROM / MARKETING_REPLY_TO | newsletter@news.origintrophy.com / hello@origintrophy.com |

No Workspace password belongs in environment configuration. Local .env is ignored; .env.example contains only non-secret defaults. Hosted values belong in the hosting runtime environment, not hosting.json or client-prefixed variables.
Run `npm run email:check` to validate the local/process configuration without sending mail or printing secrets. This is not DNS verification or proof that the launch workflow works.

Capture mode requires APP_ENV=test/development, MAIL_ENABLED=true, MAIL_PROVIDER=capture, a caller-owned in-memory sink, and recipients ending in the reserved .test domain. It never calls the transport or prints the message. Missing sink and real-domain recipients fail closed. Production rejects capture; development/test rejects enabled Resend even if a real key is accidentally present.
Use only synthetic tokens/addresses in capture. The caller must dispose of captured content; this is not the persisted outbox.

### Google Workspace activation — founder/external checklist

Repository work creates no tenant, subscription, user, alias or DNS record. Founder completes the following in authenticated Google/DNS accounts; do not accept billing/terms or change mail routing silently.

1. Inventory/export current DNS and existing mail routing; verify the authoritative nameservers. Namecheap registration does not prove Namecheap hosts authoritative DNS. Preserve all web A/AAAA/CNAME and certificate-verification records.
2. Sign up for/reuse Google Workspace for origintrophy.com. Founder chooses subscription and accepts billing/terms. Create the primary user office@origintrophy.com, set a unique password privately, configure recovery and two-step verification. Keep recovery access outside this domain to avoid lockout.
3. In Admin console, follow domain verification for origintrophy.com. Copy the issued TXT host/value into authoritative DNS, then complete verification. Never substitute an example ownership token.
4. Under Directory → Users → `office@origintrophy.com` → Add Alternate Emails, add hello, support, billing and legal on origintrophy.com; save. Aliases route to the office mailbox, are not separate login accounts, and do not require four extra mailboxes. [Google alias instructions](https://knowledge.workspace.google.com/admin/users/add-or-delete-an-alternate-email-address-email-alias).
5. Plan inbound cutover after the mailbox exists. Use the exact MX host/value/priority shown by Google's current setup wizard. Replace only the superseded root inbound MX at the agreed cutover; preserve a rollback copy. Activate Gmail under Account → Domains → Manage domains. Wait for provider verification/propagation, not merely a saved DNS form. [Google MX setup](https://knowledge.workspace.google.com/admin/domains/set-up-mx-records-for-google-workspace).
6. Inventory all root-domain senders and publish one SPF TXT policy at that host. Use Google's documented Workspace-only policy only if Google is the sole root-domain sender; merge existing authorized senders when necessary, never add a second SPF policy. Do not add Resend blindly to root SPF. [Google SPF setup](https://knowledge.workspace.google.com/admin/security/set-up-spf).
7. In Apps → Google Workspace → Gmail → Authenticate email, choose origintrophy.com, generate a 2048-bit DKIM key when available, and publish Google's exact selector/TXT value. Return and start authentication. If key generation is not available yet, wait as instructed by Google. Verify a received message's DKIM result; DNS presence alone is not activation. [Google DKIM setup](https://knowledge.workspace.google.com/admin/security/set-up-dkim).
8. After SPF/DKIM validation, review existing DMARC. Start a new policy in monitoring mode only when no stronger working policy exists; do not downgrade an existing policy. Select/confirm a report receiver before setting rua, review alignment reports, then deliberately tighten policy. Root policy may affect subdomains, so check mail/news policies before enforcement. [Google DMARC setup](https://knowledge.workspace.google.com/admin/security/set-up-dmarc).
9. Sign in to Gmail as office@. Set up each alias as a From address using Gmail's Send mail as settings if required; choose the intended reply-from identity and test it. Do not assume adding an alias automatically configures every outbound identity.
10. From an authorized external test mailbox send to petr and each of the four aliases; confirm receipt in Petr's inbox and reply as each intended address. Inspect external received headers for SPF/DKIM/DMARC results. Keep non-secret pass/fail/time evidence in TASKS; no message bodies, passwords or recovery codes.
11. Only after all tests pass set COMPANY_EMAIL_READY=true in deployment configuration. This enables contact destinations, not customer signup or Resend sending.

### DNS worksheet (not an importable zone file)

All unissued values remain blank in the repository. Capture exact provider output privately at cutover; do not fabricate keys/selectors/region-dependent MX targets.

| Purpose | DNS owner / type | Value source and safety rule |
| --- | --- | --- |
| Workspace ownership | issued host / TXT | Google verification wizard; no sample token |
| Human inbound mail | root / MX | Google setup wizard's exact priority and target; replace old inbound routing only at cutover |
| Human sender SPF | root / TXT | one reviewed SPF policy covering actual root senders |
| Human DKIM | issued selector._domainkey / TXT | Google-generated public key and selector |
| Root DMARC | _dmarc / TXT | reviewed policy and confirmed reporting destination |
| Transactional DKIM | provider-issued owner under mail / TXT | exact Resend domain dashboard output |
| Transactional return-path SPF/MX | provider-issued owner under mail / TXT and MX | exact Resend output, not root Google MX |
| Transactional DMARC | _dmarc.mail / TXT if explicit policy needed | review inherited root policy and alignment first |
| Newsletter authentication | provider-issued owners under news | leave unconfigured until separate marketing provider activation |

No copy-paste DNS values are preissued here. Resend domain authentication/return-path records are separate from human inbound Gmail routing. Never enable Resend receiving on the root domain as a substitute for Workspace.

### Transactional production gate and rollback

1. Create/reuse Resend account and verify mail.origintrophy.com using its actual DNS records; preserve Google root MX. [Resend domain setup](https://resend.com/docs/dashboard/domains/introduction).
2. Provision a least-privilege sending key privately. Set APP_ENV=production, APP_BASE_URL=https://origintrophy.com and the sender/reply-to values above, but keep MAIL_ENABLED=false.
3. Before enabling an automated caller, implement committed-event outbox, versioned templates, suppression, signature-verified delivery webhooks, bounded retries, operator visibility and auth/rate limits. An accepted provider ID is not delivery or verified ownership.
4. Persist immutable message intent/idempotency across retries. Resend keys expire after 24 hours; do not blindly replay older ambiguous requests. Reconcile/provider-review them first. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys).
5. With explicitly authorized test recipients only, enable a controlled send after those gates, verify receipt/reply-to/authentication and webhook states. Never test with arbitrary customers or rely on a browser success redirect.
6. Marketing remains disabled until its separate consent, unsubscribe/preferences and suppression system is operational. No fallback from marketing to this transactional adapter.
7. On failure set MAIL_ENABLED=false first and pause dispatch; retain outbox/event history for reconciliation. Do not erase pending events or generate new keys for uncertain deliveries. Restore previous reviewed DNS only if mail cutover failed, without touching website records.

Google/Resend setup references checked 2026-09-15. Account UI may change; use authenticated provider-issued instructions at actual cutover.

### Transactional sending

Preferred launch provider: Resend through internal adapter.

Recommended:

- sending subdomain: `mail.origintrophy.com`;
- sender: `Origin Trophy <notifications@mail.origintrophy.com>`;
- reply-to: `support@origintrophy.com`.

Pipeline:

`committed business event -> persisted email outbox -> versioned template renderer -> provider adapter -> provider webhook -> delivery/audit state`

### Marketing

Keep marketing/newsletter separate from transactional reputation and consent.

Preferred provider: Brevo or equivalent.

Recommended subdomain: `news.origintrophy.com`.

Marketing consent must be explicit and independently revocable. Unsubscribing from marketing must never disable security/payment/service mail.

### Required v1 templates

Account/security:

- `account.verify_email` — subject `Verify your email for Origin Trophy`;
- `account.email_verified`;
- `account.password_reset_requested` — subject `Reset your Origin Trophy password`;
- `account.password_changed`;
- `account.security_notice`.

Company/application:

- `company.application_received`;
- `company.changes_requested`;
- `company.approved`;
- `company.rejected`;
- `company.domain_verified`;
- `company.brand_asset_approved`.

Payment/ranking:

- `payment.confirmed`;
- `payment.failed`;
- `payment.top_up_confirmed`;
- `payment.refund_confirmed`;
- `ranking.overtaken`;
- `ranking.entered_top_three`;
- `ranking.new_number_one`;
- `ranking.left_top_three`.

Operational/marketing:

- `support.message_received`;
- `newsletter.confirm_subscription`;
- `newsletter.welcome`.

All templates need:

- English launch copy;
- HTML + plain text;
- premium restrained visual system;
- functional HTTPS links;
- mobile rendering;
- no casino/esports hype;
- sponsored-position disclosure where relevant.

Guardrails:

- sponsored #1 is never called world champion/official champion;
- payment is never called bet/wager/stake;
- ranking alerts send only after committed deterministic rank update;
- payment emails are driven by persisted provider/payment state, not browser return URL;
- ranking notifications are rate-limited/deduplicated;
- local/test mode cannot accidentally mail arbitrary real users;
- provider webhook signatures must be verified.

Production DNS gate:

- SPF;
- DKIM;
- DMARC;
- provider domain verification;
- secrets in deployment secret store only.

## Phase 5 — payments and support ledger

Implement provider adapter + test-mode checkout first.

Required flow:

1. server calculates applicable configured entry tier;
2. user sees exact price and what it buys;
3. checkout created server-side;
4. success/cancel/return routes work;
5. provider webhook is source of truth for confirmation;
6. webhook processing idempotent;
7. eligible confirmed payment posts to support ledger;
8. board recalculates;
9. subsequent top-up flow shows current support + selected top-up + provisional rank effect;
10. only confirmed top-up changes rank;
11. refund/chargeback removes eligible credit and recalculates;
12. duplicate provider event cannot double-count;
13. operator can inspect provider/payment/audit state.

Keep provider IDs, amount, currency, tier/version, status, refund/chargeback and idempotency metadata.

Do not enable live mode until payment account, tax/accounting, legal copy and refund policy are ready.

## Phase 6 — Sponsored Founding Board and podium

Replace fixture ranking with canonical persisted records.

Public board requirements:

- sort by descending total confirmed eligible support;
- apply deterministic tie-break;
- top-three podium uses same canonical data;
- full table below/elsewhere;
- approved logo only;
- company/country/sector;
- verification state;
- support amount or founder/legal-approved transparent equivalent;
- clear sponsored/commercial disclosure;
- public rule explanation;
- profile links;
- sensible empty/one-company/tie states.

Company workspace:

- current support;
- current rank;
- top-up action;
- provisional target/gap information if enabled;
- payment history;
- ranking history where appropriate.

Event rules:

- emit rank-change event after committed recalculation;
- emit podium composition/order event;
- new #1 event;
- no noisy social generation for every minor movement.

## Phase 7 — operator/reviewer/admin workspace

Normal launch operations must not require direct DB edits.

Minimum admin capabilities:

- application queue/detail;
- approve/reject/request changes;
- verification state;
- brand/logo approval;
- company public visibility;
- user/company role inspection;
- payment ledger/provider state;
- eligible support/ranking eligibility;
- refund/chargeback visibility;
- pricing/cohort configuration;
- tie-break/campaign config;
- Founding Ten status;
- email event/delivery failures + safe resend where valid;
- marketing consent state;
- ad inventory/campaign management;
- audit log;
- reason-required manual overrides.

Privileged actions need server-side authorization and audit events.

## Phase 8 — paid advertising inventory

Implement configurable placement catalog rather than hard-coded final packages.

Operators can:

- create/edit/deactivate placement;
- set availability/date window;
- set price/config;
- assign company/campaign;
- approve creative;
- validate destination URL;
- schedule start/end;
- apply disclosure label;
- inspect impressions/clicks;
- associate commercial/payment reference.

Public rendering rules:

- only approved active campaigns render;
- expired campaigns disappear;
- ad links work;
- sponsored disclosure visible;
- ad spend never silently changes board rank.

## Phase 9 — route depth and complete interaction audit

A page is not finished because it renders.

Audit every:

- button;
- CTA;
- link;
- clickable card;
- icon action;
- form submit;
- dropdown/menu action;
- footer link;
- share action;
- install action;
- external/social link.

Classify each as:

1. implemented + tested;
2. intentionally non-interactive and styled accordingly;
3. future feature, clearly labelled/disabled and not pretending to work.

No dead controls on launch-critical surfaces.

### Route requirements

`/`

- real join CTA;
- podium/profile links;
- full ranking link;
- country/sector links;
- honest ambient map;
- sponsor/ad destinations;
- legal/help/contact links;
- install affordance only when available.

`/rankings/promotion`

- canonical sponsored ranking;
- podium;
- full table;
- rule/disclosure;
- profile links;
- authorized top-up path.

`/rankings`

Until official Games scoring exists, use as a clear ranking hub. Do not display a fake overall competitive champion.

`/companies/[slug]`

Public:

- approved logo/name;
- verification explanation;
- website;
- country/sector;
- sponsored rank/support;
- Founding Ten badge when applicable;
- approved description/social links;
- share;
- future Games area clearly marked future.

Owner/admin protected area:

- edit allowed profile fields;
- submit brand asset;
- see verification/application/payment/ranking state;
- top-up action.

`/countries` and `/sectors`

- browse/search;
- participant counts;
- leader where real data exists;
- useful click-through/filter/detail context;
- honest empty states;
- no fabricated activity.

`/join`

- full Phase 3 workflow.

`/games`

- premium future-product explanation;
- no fake gameplay/challenge/live state;
- optional waitlist only if a real stored workflow exists.

Every data-driven surface must handle where applicable:

- loading;
- empty;
- success;
- validation error;
- provider/server error;
- unauthorized;
- forbidden;
- not found;
- retry/stale state;
- mobile layout;
- reduced motion.

## Phase 10 — PWA/mobile

PWA first; no native app before there is a clear product reason.

Requirements:

- manifest;
- standalone display mode;
- branded theme/background;
- OT icon family from the final/approved current mark;
- 192x192;
- 512x512;
- maskable variants;
- Apple touch icon;
- favicon family;
- safe-zone testing for Android round/squircle masks;
- intentional branded splash/loading;
- install UX only when supported;
- navigation/layout tested as installed PWA.

PWA work must not block money/auth/ranking launch-critical functionality.

## Phase 11 — legal/trust surfaces

Create complete, editable launch pages/placeholders for counsel/accountant review:

- Terms;
- Privacy;
- Sponsored/Commercial Disclosure;
- Pre-season Rules;
- Refund/Cancellation;
- Verification explanation;
- Contact/support;
- cookie/analytics disclosure where required by the chosen implementation.

Do not claim legal/trademark clearance that has not happened.

Commercial disclosure must make the paid ranking mechanism obvious.

## Phase 12 — share cards, analytics and growth instrumentation

Share assets:

- new founding company;
- podium change;
- new #1;
- country/sector milestone.

Do not auto-post to third-party networks until credentials, moderation and review controls are deliberately enabled.

Track at minimum:

`visit -> join started -> account created -> email verified -> application draft -> submitted -> approved -> checkout -> paid -> public listing -> top-up -> rank change -> podium change -> share`

Ad system additionally tracks impressions/clicks.

Keep analytics privacy-compatible and configurable.

## Phase 13 — security, reliability and pre-launch QA

Before a real paying company is onboarded:

- run full route/control audit;
- run auth/authorization review;
- CSRF protections where applicable;
- rate limits on sensitive writes;
- idempotency tests;
- webhook signature verification;
- payment duplicate/refund tests;
- email retry/bounce/suppression tests;
- object upload type/size controls;
- no secrets in logs/client bundle;
- database backup plan;
- rollback/recovery plan;
- monitoring for payment webhook failures, email failures, stale ranking and application backlog;
- accessibility basics;
- performance basics;
- desktop + mobile + installed PWA manual QA.

Test roles/states:

- anonymous visitor;
- unverified account;
- applicant;
- approved company Owner/Admin/Viewer;
- operator/reviewer;
- zero companies;
- one company;
- top 3;
- tied support totals;
- larger board;
- payment success;
- payment cancel/failure;
- duplicate webhook;
- refund/chargeback;
- missing/rejected logo;
- expired session/token;
- permission denial.

After each coherent implementation slice run:

```bash
npm run check
npm run lint
npm run build
```

Fix failures before marking the slice done.

## Phase 14 — production launch cutover

Only after all previous gates:

1. choose/finalize production DB runtime;
2. choose final hosting (current managed deployment or later VPS); hosting migration is not required before product logic is ready;
3. create production secrets;
4. create/verify Resend sending domain and DNS;
5. create human mailboxes;
6. configure marketing provider only when newsletter goes live;
7. complete payment-provider onboarding;
8. confirm tax/invoice/refund handling with accountant/legal review;
9. migrate DB;
10. run smoke tests in production;
11. enable real company application;
12. enable live payments only when explicitly approved;
13. onboard first real company carefully;
14. monitor payment/email/ranking/audit signals.

---

# 7. Brand and design requirements

Origin Trophy should feel:

- exclusive;
- modern;
- globally relevant;
- premium;
- serious enough for real companies;
- competitive without esports/casino clichés.

Core palette:

- deep black;
- ivory/white;
- restrained metallic/champagne gold accent.

Avoid as core identity:

- literal trophy/cup;
- crowns;
- laurels;
- swords;
- controllers;
- gaming HUD;
- neon esports effects;
- cheap startup gradients.

## Logo direction

Current preferred direction:

- minimal OT monogram;
- thin, precise geometry;
- `O`/circle as world/origin/wholeness;
- one memorable **origin point** inside/related to the O, conceptually representing the point where everything begins / Big Bang;
- T should suggest structure/ascent/competition without an obvious arrow cliché;
- mark must work flat in one color first;
- premium champagne-gold treatment is secondary presentation, not structural dependency;
- must work at favicon/PWA/engraving size.

Final master vector is **not yet approved**. Do not let this block backend launch work. Use a replaceable brand-asset slot.

## Homepage/map

- dramatic logo intro, short and skippable/reduced-motion aware;
- calm world map with thin geometric lines;
- restrained ambient country pulses only when truthful/decorative;
- no fake network battles;
- future real match can highlight exactly two locations and one connection line.

---

# 8. Email visual/copy standard

Launch language: English.

Tone:

- concise;
- premium;
- factual;
- no hype that turns sponsored visibility into merit/award claims.

Shared transactional footer concept:

`Origin Trophy — Verified companies. Visible competition. One global stage.`

Support contact: `support@origintrophy.com`.

Marketing mail contains unsubscribe/preferences. Transactional mail does not require marketing unsubscribe and must remain service-focused.

Important ranking wording:

- `Sponsored Founding Board`;
- `sponsored rank`;
- `confirmed eligible promotional support`;
- never `world champion` for paid #1;
- never `best company` because of payment.

---

# 9. Launch acceptance / definition of done

A feature is **not done because it renders**.

A feature is done only when a real user can:

1. discover the action;
2. understand what it does;
3. complete it;
4. have the result persisted correctly;
5. see that result reflected everywhere it should be;
6. recover from normal validation/provider/network failures;
7. receive appropriate transactional feedback;
8. pass authorization/security rules;
9. use it on desktop and mobile;
10. pass check/lint/build and relevant tests.

Launch is blocked by:

- dead launch-critical buttons;
- fixture data presented as real;
- missing persistence for account/company/payment/rank state;
- direct DB edits required for normal customer lifecycle;
- unaudited money/ranking overrides;
- unverified payment webhook logic;
- broken verification/password recovery;
- missing sponsored disclosure;
- public unapproved logos;
- live payment before external legal/tax/payment-account readiness.

---

# 10. Founder/external decisions still open

These are intentionally not hard-coded and must not block safe groundwork:

- final master OT logo/vector;
- final payment provider approval (Stripe preferred first candidate);
- final production hosting / possible friend-operated VPS;
- final production DB provider/runtime;
- final standard minimum price after launch experiment;
- whether exact EUR support total is public or another legally reviewed transparent metric;
- whether top-ups remain uncapped;
- final advertising catalog/prices;
- currencies beyond EUR;
- VAT/tax/invoicing treatment;
- final refund/cancellation policy;
- exact eligible/prohibited company categories;
- final KYB/KYC provider and thresholds;
- final legal copy/counsel approval;
- trademark filing/clearance;
- exact Games launch date and first discipline;
- physical Trophy design/NFC/QR/Hall of Fame.

When a decision is open, implement configuration/interfaces rather than hard-coding an assumption that would require a rewrite.

---

# 11. Explicitly out of P0 launch scope

Do not divert P0 effort into:

- playable Origin Games;
- native iOS/Android apps;
- cinematic AI-video production pipeline beyond harmless scaffolding;
- automated social posting;
- physical Trophy production;
- full automatic KYB/KYC;
- complex official championship scoring;
- public comments/social network;
- open public API;
- speculative infrastructure migration.

These can begin only after the paid pre-season core is trustworthy.

---

# 12. Codex operating rule

For every run:

1. read this file;
2. read `TASKS.md`;
3. start with the first unchecked item in the highest-priority phase;
4. implement the smallest complete vertical slice, not a visual stub;
5. test it;
6. run check/lint/build;
7. update `TASKS.md` truthfully;
8. commit completed work;
9. continue autonomously while safe work exists.

If blocked by credentials, provider onboarding, legal/accounting decision or usage limit:

- save all safe completed work;
- record the blocker and exact next action in `TASKS.md`;
- continue on independent tasks where possible;
- never fabricate credentials, payment success, real company participation, legal approval or live activity.

If the run is about to stop because of usage/context limits, leave the repository deployable and write the exact resume point into `TASKS.md` before stopping.
