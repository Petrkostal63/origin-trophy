# Origin Trophy — Master Product & Execution Plan

Status: **single source of truth**  
Owner: Founder  
Last updated: 2026-09-16

> This file is the authoritative product, architecture, launch and acceptance specification for `Petrkostal63/origin-trophy`.
>
> If code, an issue, an old commit, a comment, or any other document conflicts with this file, **this file wins** until it is intentionally updated.
>
> `TASKS.md` is the execution checklist derived from this plan. Do not create competing product-spec documents.

---

# 1. Product direction

Origin Trophy is one platform with two long-term participant verticals:

1. **Business** — companies, brands and organizations;
2. **People** — individuals, creators, musicians, athletes, public figures and ordinary users.

The two verticals share platform infrastructure but **never share one mixed ranking**. A person does not compete against a company.

The first production launch remains **Business-first**. People must be supported by the architecture now so the product does not require a major rewrite later, but People must not delay the Business paid pre-season launch.

The immediate objective is therefore:

> Ship a production-capable paid Business pre-season MVP while designing the canonical participant, support, ranking and payments layers so they can later serve People without replacing the core architecture.

Do **not** block the Business launch on People UI, live payouts, Origin Games, native mobile apps, AI video, physical Trophy production, full automated KYB/KYC, final self-hosting or final trademark registration.

---

# 2. Core product model

## 2.1 Participant types

Canonical participant type:

- `business`;
- `person`.

A participant has a public profile, country, category/sector, verification state, visibility state and ranking eligibility state.

Business-specific data remains separate from person-specific data. Do not force person records into company tables or vice versa.

Recommended conceptual model:

- `participants` — shared public/ranking identity;
- `business_profiles` — legal/display company data;
- `person_profiles` — display name, public profile, categories and permitted public identity data;
- role/membership tables for businesses;
- ownership/control relationship for person profiles;
- shared verification, support, ranking, payment, audit and analytics services.

## 2.2 Separate sponsored rankings

There are two independent sponsored ranking universes:

- **Business Sponsored Ranking**;
- **People Sponsored Ranking**.

Each may later expose:

- Global;
- Country;
- Category/sector;
- verified-only or other clearly disclosed views.

A single eligible support event may affect multiple filtered views for the **same participant type**, but never the other participant type.

Public copy must state clearly that sponsored position represents **commercial/promotional support and visibility**, not an independent quality score, talent score, fame score or official competitive result.

## 2.3 Canonical ranking rule

For each sponsored ranking universe:

> **Higher total confirmed eligible promotional support = higher sponsored position.**

Eligible support normally equals:

- confirmed eligible entry/support payments;
- plus confirmed eligible top-ups or third-party support;
- minus refunds, chargebacks or audited ineligible adjustments.

There is:

- no quality score;
- no editorial score;
- no hidden normalization;
- no Origin Games-performance weighting;
- no advertising spend silently added to rank credit.

Default deterministic tie-break:

1. higher confirmed eligible support total;
2. if equal, earlier timestamp at which the currently tied total first became confirmed;
3. then a stable fallback such as participant ID.

The rule must be reproducible, configurable and publicly explainable.

## 2.4 Business launch pricing

Initial Business EUR minimum-entry tiers:

- **Founding Ten:** first 10 accepted/confirmed paid businesses — minimum **EUR 25**;
- **Early Founders:** businesses 11–50 — minimum **EUR 50**;
- **Standard:** business 51 onward — minimum **EUR 100**.

These are minimum entry prices, **not guaranteed rank positions**.

Requirements:

- pricing tier, thresholds, currency, campaign dates and top-up rules are admin-configurable;
- every payment stores pricing tier/version;
- first ten confirmed paid businesses receive a permanent non-ranking **Founding Ten** badge;
- badge creates no rank credit and no future Games advantage;
- no ranking/discount benefit may be exchanged for votes or unrelated engagement.

People pricing/onboarding is a later decision and must not be hard-coded into the Business MVP.

## 2.5 Support from other users

Long-term, both People and Business participants may receive support from third parties.

Examples:

- a fan supports a musician;
- a customer supports a brand;
- a partner supports a company;
- a user supports another person they want to see rise in the sponsored ranking.

The supporter must always see:

- who receives support;
- gross amount;
- sponsored-ranking effect/rule;
- whether part of the payment may become a recipient reward/payout;
- platform fee/revenue disclosure where legally required;
- refund/cancellation terms.

Self-support/top-ups and third-party support may use the same support ledger, but source/relationship must be stored explicitly for audit and abuse controls.

## 2.6 Recipient rewards / payouts

Origin Trophy may later share part of eligible support revenue with the supported participant.

Example target model for exploration:

- gross supporter payment: EUR 100;
- ranking credit: based on EUR 100 confirmed eligible support;
- configurable recipient reward: e.g. 50%;
- configurable platform gross share: e.g. 50% before processor fees, taxes, reserves, refunds and chargebacks.

**The 50/50 split is a product hypothesis, not a hard-coded rule.** Reward rates must be configurable by participant type, campaign, jurisdiction or program.

Canonical accounting layers must remain distinct:

1. gross supporter payment;
2. eligible sponsored-ranking credit;
3. recipient reward/payout liability;
4. platform revenue/fee;
5. payment-processor fees;
6. refunds/chargebacks/reserves;
7. advertising revenue;
8. future Games/production revenue.

Do not expose one ambiguous “balance” that merges these concepts.

### Payout guardrails

Live payouts must not launch until the required provider, legal, tax and identity controls are ready.

Preferred architecture: marketplace/platform payout provider such as **Stripe Connect** behind an internal adapter.

Before a recipient can withdraw where required:

- KYC for people / KYB for businesses;
- payout account onboarding;
- jurisdiction eligibility;
- tax/reporting information where required;
- fraud/risk review;
- settlement/hold period;
- reserve handling;
- refund/chargeback clawback rules.

Never build a bespoke unregulated stored-value wallet or manually relay customer funds as a substitute for a proper platform-payments provider.

Refunds/chargebacks must reduce affected ranking credit and recipient reward liability consistently and idempotently.

## 2.7 Podium and rivalry

Top 3 is the primary public promotional surface for each sponsored ranking universe.

For Business top 3 show approved business identity, logo, country, sector, rank and clearly disclosed support metric.

For People top 3 later show approved portrait/avatar/identity fields for which the platform has permission to display, country, category, rank and clearly disclosed support metric.

Useful rivalry mechanics may include:

- current rank;
- highest rank achieved;
- amount of confirmed support to reach the next current position;
- entered/left top 3;
- overtaken notifications;
- new #1 event;
- podium history;
- duration at #1;
- country/category milestones;
- share cards.

These mechanics must not misrepresent sponsored rank as objective human worth, talent, popularity or business quality.

## 2.8 Public figures and identity integrity

People is open to ordinary users as well as public figures.

Paid/active participation by a named public figure must be controlled by the person or an authorized representative after appropriate verification.

Do not impersonate a celebrity, suggest endorsement, or accept paid boosting on behalf of an unclaimed person without a legally reviewed model and clear disclosure.

If lawful public-information directory pages are ever added, they must be clearly labeled as unclaimed/public-data profiles and kept distinct from verified active participants.

## 2.9 Advertising

Advertising is a separate commercial system.

Examples:

- homepage premium sponsor;
- map/region spotlight;
- country/category sponsor;
- featured participant/profile;
- sponsored story/video;
- newsletter/social sponsor;
- later Games sponsor.

An ad purchase does **not** affect sponsored rank unless a commercial offer explicitly creates a distinct, disclosed eligible-support transaction under the sponsored-ranking rules.

Keep advertising ledger and rank-support ledger separate.

---

# 3. Origin Games — include, but do not complicate launch

Origin Games remains part of the long-term product vision, but it is **not a P0 launch dependency**.

The right approach is to keep Games as a separate competitive layer that can later serve both People and Business.

Possible future formats:

### People

- chess;
- quizzes/knowledge battles;
- original tactical games;
- creator or public-figure challenges;
- reaction/skill formats;
- AI-agent battles linked to verified users;
- hybrid online/live events.

### Business

- employee/team challenges;
- company knowledge battles;
- chess or strategy events;
- original business-v-business tactical games;
- AI-agent competitions;
- hybrid online/live formats.

Hard rules:

- **official Games results cannot be bought**;
- sponsored support does not affect Games score, matchmaking result or Trophy winner;
- Games ratings/results are separate from People/Business sponsored rankings;
- Games sponsorship and production payments are separate commercial records;
- no fake Play/Challenge/Live controls before the actual flow exists;
- no gambling/wager framing.

Games should be designed after the paid pre-season core works. The architecture should reserve clean boundaries now, not implement a large game system prematurely.

---

# 4. Current launch objective — Business first

The first real Business participant must be able to:

1. understand Origin Trophy and the sponsored pre-season;
2. create an account and verify email;
3. create/claim a business and prove a work/company relationship;
4. submit a complete resumable application;
5. be reviewed without direct DB edits;
6. provide an approved logo/profile;
7. see the correct launch price and ranking disclosure;
8. pay through a proper provider flow;
9. appear on the Business Sponsored Founding Board only after approval and confirmed eligible payment;
10. add eligible support/top-ups;
11. see deterministic rank changes after payments/refunds;
12. receive transactional emails;
13. share its approved profile/podium position;
14. use the product on desktop, mobile web and installed PWA.

People-specific public onboarding, third-party support and payouts remain feature-flagged/deferred until the Business core is production-ready and the payout/legal model is approved.

---

# 5. Target architecture

Use a modular monolith and keep the repository platform-portable.

Suggested shape:

```text
Browser / PWA
  -> Public Business routes
  -> Future People routes
  -> Account workspace
  -> Business workspace
  -> Future Person workspace
  -> Operator/reviewer/admin workspace
  -> Server actions/API boundaries
      -> auth/session service
      -> participant service
      -> business/application service
      -> person-profile service (future)
      -> verification service
      -> payment/support service
      -> payout/reward service (future-enabled, live-off initially)
      -> sponsored ranking service
      -> games service boundary (future)
      -> ad inventory service
      -> email/outbox service
      -> analytics/event service
  -> persistence
      -> relational DB via Drizzle
      -> object storage for approved/queued assets
      -> provider adapters (payment/email/storage/payout/KYC)
```

## 5.1 Database

Production target remains compatible with PostgreSQL + Drizzle.

If a hosted runtime requires an HTTP/worker-compatible DB connection, use an adapter rather than coupling business logic to raw TCP.

Do not let final hosting choice block application-layer work.

## 5.2 Provider abstraction

External providers must be behind internal adapters:

- payment provider — Stripe preferred first test-mode candidate;
- platform payouts — Stripe Connect preferred candidate;
- transactional email — Resend preferred;
- marketing email — Brevo or equivalent;
- object storage — provider-neutral;
- future KYC/KYB — provider-neutral.

No arbitrary UI component should call provider APIs directly.

## 5.3 Auditability

Money, eligibility, support source, payout liability, verification, rank changes, privileged changes and manual overrides must be traceable.

No secret tokens/API keys/raw sensitive evidence in logs.

---

# 6. Canonical data model

Exact table names may vary, but business behavior may not.

## Identity and access

- users;
- user_emails;
- email_verification_tokens;
- password_reset_tokens;
- auth_sessions;
- security/audit events.

Requirements:

- short-lived/single-use tokens where appropriate;
- token hashes rather than reusable cleartext secrets where practical;
- secure session invalidation/recovery;
- server-side authorization on every protected mutation.

## Participants

- participants (`business | person`);
- participant_publication_state;
- participant_verification_state;
- participant_categories/countries;
- participant ranking eligibility;
- participant audit history.

## Business

- businesses/business_profiles;
- business_memberships;
- company claims/applications;
- domain/work-email verifications;
- representative attestations;
- brand assets;
- review decisions/change requests.

Minimum business roles:

- Owner;
- Admin;
- Viewer.

## People — future-ready

- person_profiles;
- profile ownership/authorized representative relationship;
- public identity verification state;
- permitted avatar/portrait assets;
- categories/country;
- public-figure/representative verification metadata where applicable.

Do not require People launch UI during Business P0, but do not create a schema that makes People impossible without migration/rewrite.

## Campaign/config

- campaign/season configuration;
- participant-type rules;
- pricing tiers + versions;
- cohort counters/order;
- ranking/tie-break configuration;
- support/reward-share configuration;
- feature/publication flags;
- supported currencies;
- jurisdiction/payout enablement flags.

## Payments/support/rewards

- checkout/payment records;
- provider events/webhooks;
- support transactions;
- support source type (`self`, `third_party`, etc.);
- eligible support ledger;
- rank-credit adjustments;
- recipient reward ledger;
- platform fee/revenue ledger;
- processor fee references;
- refunds/chargebacks/reserves;
- payout account references;
- payout records;
- invoices/receipt references where applicable;
- idempotency keys;
- pricing/reward-config version references;
- audit history.

Store money as integer minor units + currency code.

## Sponsored ranking

- calculated current eligible-support totals;
- ranking universe/participant type;
- rank snapshots/events or replayable deterministic representation;
- podium-change events;
- support/rank history.

Every public board must be reproducible from persisted eligible ledger state.

## Games — future boundary

Reserve a separate model when implemented:

- challenge/match;
- participants/teams;
- discipline;
- scheduling;
- result confirmation;
- immutable result history;
- disputes/moderation;
- separate Games rating/standings.

Never derive Games standings from sponsored support.

## Advertising

- placement definitions;
- availability/windows;
- campaigns/purchases;
- creatives;
- destination URLs;
- approval status;
- disclosure label;
- dates;
- impressions/clicks;
- commercial/payment reference;
- audit history.

## Email

- email outbox/events;
- template key/version;
- recipient reference;
- provider/provider message ID;
- delivery state;
- related entity reference;
- idempotency key;
- retry/error category;
- marketing consent/preference state.

Never store verification/reset tokens in email audit rows.

---

# 7. Business onboarding and verification

`/join` must become a real resumable Business workflow:

1. authenticated account;
2. verified email;
3. legal/display company data;
4. official domain;
5. work-email/domain verification path;
6. country + primary sector;
7. representative attestation;
8. description + website;
9. logo/brand asset submission;
10. acceptance of current rules/disclosures;
11. save draft/resume;
12. submit;
13. submitted/under-review/changes-requested/approved/rejected;
14. reviewer-safe change requests;
15. resubmission;
16. approved business unlocks payment step.

Do not require bespoke ID-document storage at launch unless explicitly approved. Keep KYC/KYB integration points pluggable.

---

# 8. Human mail and email system

## Human inboxes

Production intent:

- primary Google Workspace user: `petr@origintrophy.com`;
- aliases initially routed to that mailbox: `hello@origintrophy.com`, `support@origintrophy.com`, `billing@origintrophy.com`, `legal@origintrophy.com`;
- optional `admin@origintrophy.com` as a non-public technical alias if desired.

Actual Workspace tenant creation, billing acceptance, domain ownership verification and provider-issued DNS records are founder/provider deployment tasks.

## Transactional email

Preferred provider: Resend through an internal adapter.

Recommended:

- sending subdomain: `mail.origintrophy.com`;
- sender: `Origin Trophy <notifications@mail.origintrophy.com>`;
- reply-to: `support@origintrophy.com`.

Pipeline:

`committed business event -> persisted email outbox -> versioned template renderer -> provider adapter -> verified provider webhook -> delivery/audit state`

Required Business-v1 template families:

- email verification;
- verified confirmation;
- password reset/security notice;
- application received/changes requested/approved/rejected;
- domain/brand approval;
- payment confirmed/failed/refund;
- support/top-up confirmation;
- ranking overtaken/top-three/new-#1/left-top-three;
- support/contact confirmation;
- newsletter confirm/welcome.

Future People support/reward templates should reuse the same system rather than create a second mail stack.

Marketing consent must be separate; unsubscribe must never disable security/payment/service mail.

Production DNS gate:

- SPF;
- DKIM;
- DMARC;
- provider verification;
- secrets only in deployment secret store.

---

# 9. Payments and support ledger

Business P0:

1. server calculates configured entry tier;
2. user sees exact price and commercial meaning;
3. checkout created server-side;
4. success/cancel/return routes work;
5. verified webhook is confirmation source of truth;
6. processing is idempotent;
7. confirmed eligible payment posts to support ledger;
8. Business board recalculates;
9. top-up flow shows current support + selected amount + provisional current-board effect;
10. only confirmed support changes rank;
11. refund/chargeback removes affected credit and recalculates;
12. duplicate provider event cannot double-count;
13. operator can inspect payment/support/audit state.

Architecture must allow future third-party supporters and recipient rewards without altering the canonical rank calculation.

Live recipient payouts remain off until provider/KYC/KYB/tax/legal gates are complete.

---

# 10. Sponsored boards

## Business launch board

Replace fixtures with persisted approved businesses + eligible support totals.

Requirements:

- strict deterministic ranking rule;
- canonical top-three podium from the same data;
- approved logo/name/country/sector/verification/support display;
- unmistakable sponsored disclosure;
- zero/one/tie/large-board states;
- profile navigation;
- committed rank-change and podium-change events;
- refunds/chargebacks never leave stale credit.

## People board — later activation

When enabled, use the same ranking engine but a separate participant universe.

People-specific UX may include:

- Global/Country/Category positions;
- supporters count;
- highest rank;
- podium history;
- verified public figure badge where appropriate;
- support CTA;
- private recipient earnings/payout dashboard.

Do not expose People UI as functional until identity, support, abuse and payout rules are ready.

---

# 11. Operator/reviewer/admin requirements

Business P0 admin must support:

- application queue/detail;
- approve/reject/request changes;
- domain/work-email verification;
- profile/brand asset approval;
- public visibility controls;
- role inspection/management;
- payment/support ledger visibility;
- ranking eligibility;
- refund/chargeback visibility;
- pricing/campaign configuration;
- Founding Ten inspection;
- ranking/tie-break configuration;
- email event/failure visibility + safe resend;
- marketing consent/suppression visibility;
- audit log;
- reason + audit event for dangerous overrides.

Future admin must additionally support:

- People identity/profile verification;
- payout/KYC/KYB state;
- reward-share configuration;
- supporter abuse/fraud review;
- payout holds/reserves/reversals.

Ordinary workflows must not require direct DB editing.

---

# 12. Public routes and interaction completeness

Every visible launch control must work or be clearly non-interactive/future-labeled.

Business P0 routes should provide:

- homepage entry point;
- Business ranking/podium;
- Business profiles;
- country/sector views;
- join/application;
- legal/help/contact;
- truthful Games teaser only.

Future information architecture may expose:

- `/business/...`;
- `/people/...`;

but do not migrate route structure purely for aesthetics before P0 behavior is stable.

Add complete loading, empty, success, validation, error, unauthorized, forbidden, not-found and retry states where applicable.

---

# 13. PWA/mobile

P0 must include:

- valid manifest;
- standalone mode;
- brand theme/background;
- favicon/icon family;
- 192x192 and 512x512 icons;
- maskable variants;
- Apple touch icon;
- Android safe zones;
- intentional splash/loading;
- install UX only when available;
- mobile testing of launch-critical flows.

Native apps remain later work unless Games/push/device integration justifies them.

---

# 14. Legal, trust and safety

Before production enablement complete/review:

- Terms;
- Privacy;
- Sponsored/Commercial Disclosure;
- Business pre-season rules;
- refund/cancellation policy;
- verification explanation;
- support/contact;
- analytics/cookie disclosure where required;
- trademark/legal review.

Before People support/payout launch also review:

- participant identity/publicity rights;
- public-figure/representative claims;
- marketplace/platform-payment terms;
- payout/KYC/KYB requirements;
- tax/reporting obligations by jurisdiction;
- creator/business reward treatment;
- fraud/chargeback/reserve policy;
- age eligibility;
- prohibited content/categories.

Never claim final legal/trademark clearance before it exists.

---

# 15. Visual direction

Origin Trophy should remain premium, exclusive, modern and restrained:

- black;
- ivory;
- restrained champagne gold;
- strong typography;
- premium podium/profile presentation;
- no casino/esports visual language;
- no fake live activity;
- no swords/crowns/controllers/laurels as generic gaming clichés.

Preferred logo direction remains a clean recognisable OT system; final master vector is still an external/founder decision.

People can have a more personal/profile-led presentation while remaining part of the same visual system.

---

# 16. Analytics and share assets

Instrument Business launch funnel:

`visit -> join -> account -> verified -> draft -> submitted -> approved -> checkout -> paid -> public listing -> top-up/support -> rank change -> podium change -> share`

Future People funnel:

`visit -> create/claim profile -> verify -> publish -> receive support -> rank change -> share -> supporter conversion -> eligible reward -> payout onboarding -> payout`

Share assets may include:

- new participant;
- podium composition/order change;
- new sponsored #1;
- country/category milestone;
- later longest reign/highest-rank milestone.

Do not auto-post externally until credentials and review controls are intentionally enabled.

---

# 17. Security and reliability

Requirements include:

- server-side authorization;
- CSRF protection where applicable;
- rate limiting;
- verified payment/email/payout webhooks;
- idempotency tests;
- safe uploads;
- no secrets in logs/client bundle;
- backup/restore plan;
- rollback/recovery plan;
- monitoring for payment/email/ranking/application failures;
- future payout/fraud monitoring;
- accessibility basics;
- performance basics;
- desktop/mobile/PWA QA.

Support economy abuse controls should eventually include self-dealing detection, linked-account/payment-risk checks, settlement holds, payout reserves and operator review hooks.

---

# 18. Execution order

## P0 — Business production-capable pre-season

1. repository/spec guardrails;
2. persistence/config foundation with participant abstraction;
3. authentication/security;
4. Business onboarding/verification;
5. transactional email;
6. payments + support ledger;
7. Business Sponsored Founding Board + podium;
8. operator/reviewer/admin;
9. advertising inventory;
10. public interaction completeness;
11. PWA/mobile;
12. legal/trust/support;
13. share assets/analytics;
14. security/reliability/full QA;
15. production cutover.

The schema/services created in P0 must be compatible with future `person` participants and third-party support, but P0 does not require live People routes or recipient payouts.

## P1 — People + support economy

After Business P0 is trustworthy:

- People onboarding/profile ownership;
- identity/representative verification;
- People Global/Country/Category boards;
- third-party support for People;
- third-party support for Business where appropriate;
- configurable recipient reward share;
- Stripe Connect or equivalent onboarding;
- KYC/KYB and payout eligibility;
- settlement/hold/reserve/refund/chargeback logic;
- recipient earnings dashboard;
- payout history;
- supporter notifications/share loops;
- abuse/fraud controls;
- People-specific legal/tax rollout by jurisdiction.

## P2 — Origin Games

After sponsored-ranking/support economy foundations are stable:

- challenge lifecycle;
- People and/or Business participants;
- first real discipline;
- scheduling and expiry;
- roster/team rules where needed;
- immutable results;
- confirmations/disputes/moderation;
- separate Games rating/standings;
- sponsorship that never determines results;
- no wagering.

## P3 — Growth/media

- richer share/story system;
- cinematic brand/media pipeline;
- reviewed social automation;
- premium sponsor packages;
- deeper country/category rivalry.

## P4 — Expansion

- native iOS/Android when justified;
- physical Trophy;
- NFC/QR verification;
- certificates;
- Hall of Fame.

---

# 19. Production external gates

External/founder/provider decisions must not block safe implementation work, but live production features must wait for their gates.

Open items include:

- final OT logo/vector;
- payment provider production approval;
- platform payout provider/Connect approval;
- production DB/hosting;
- Google Workspace creation + DNS;
- Resend account/DNS/API key;
- marketing provider if enabled;
- VAT/tax/invoice/refund handling;
- People payout/tax/reporting model;
- final reviewed legal copy;
- trademark clearance;
- exact public support display metric;
- final Business/People pricing;
- reward-share percentage (50% is hypothesis, not fixed);
- top-up/support limits;
- eligible/prohibited categories;
- People age rules;
- KYC/KYB thresholds/provider;
- Origin Games launch date/first discipline.

---

# 20. Codex operating rules

Codex must:

- read this file first;
- use `TASKS.md` as the only live execution queue;
- work top-to-bottom;
- implement end-to-end slices rather than UI-only placeholders;
- persist state where required;
- keep business logic out of arbitrary components;
- run check/lint/build after completed slices;
- update `TASKS.md` with the exact resume point before stopping;
- never revive superseded specs from Git history;
- never let People/Games scope delay the Business P0 launch unless an architectural decision would otherwise create a known rewrite;
- never mix sponsored rank, recipient earnings, advertising or Games results into one ledger or score.
