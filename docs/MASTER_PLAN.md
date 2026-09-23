# Origin Trophy — Master Product & Execution Plan

Status: **single source of truth**  
Owner: Founder  
Last updated: 2026-09-23

> This file is the authoritative product, architecture, launch, trust/safety and long-range execution specification for `Petrkostal63/origin-trophy`.
>
> If code, an issue, an old commit, a comment, or any other document conflicts with this file, **this file wins** until intentionally updated.
>
> `TASKS.md` is the only live execution queue derived from this plan. Do not create competing product-spec documents.

---

# 1. Product direction

Origin Trophy is one platform with two long-term participant verticals:

1. **Business** — companies, brands and organizations;
2. **People** — individuals, creators, musicians, athletes, public figures and ordinary users.

The two verticals share platform infrastructure but **never share one mixed sponsored ranking**. A Person never competes against a Business in the same sponsored board.

The first production launch remains **Business-first**. The architecture created now must support `business | person`, third-party support and future recipient payouts without requiring a major rewrite, but People UI, live recipient payouts and Origin Games must not delay the Business paid pre-season launch.

Immediate objective:

> Ship a production-capable paid Business pre-season MVP while building the canonical participant, support, ranking, identity, payment and audit layers so People can be added later without replacing the core system.

Do not block Business P0 on People UI, live payouts, Games, native mobile apps, AI video, physical Trophy production, full automated KYC/KYB, final self-hosting or final trademark registration.

---

# 2. Core product model

## 2.1 Participant types

Canonical participant type:

- `business`;
- `person`.

Shared participant properties may include:

- public profile identity;
- country;
- category/sector;
- verification state;
- publication/visibility state;
- sponsored-ranking eligibility state;
- account ownership/control state;
- moderation state;
- public support/rank statistics.

Business-specific legal/profile/membership/application data must remain separate from Person-specific profile/ownership data. Do not force Person records into company tables or vice versa.

Recommended conceptual model:

- `participants` — shared public/ranking identity;
- `business_profiles` — legal/display company data;
- `person_profiles` — display/public identity, categories and permitted public data;
- business role/membership tables;
- person profile ownership/authorized-representative relationships;
- shared verification, support, ranking, payment, audit, moderation and analytics services.

## 2.2 Separate sponsored rankings

There are two independent sponsored-ranking universes:

- **Business Sponsored Ranking**;
- **People Sponsored Ranking**.

Each may expose filtered views such as:

- Global;
- Country;
- Category/sector;
- Verified;
- Rising;
- New;
- historical/podium views.

A single eligible support event may affect multiple filtered views for the **same participant type**, but never the other participant type.

Public copy must say clearly that sponsored position represents **commercial/promotional support and visibility**, not an independent quality score, fame score, talent score, human-worth score or official competitive result.

## 2.3 Canonical sponsored-ranking rule

For each sponsored-ranking universe:

> **Higher total confirmed eligible promotional support = higher sponsored position.**

Eligible support normally equals:

- confirmed eligible entry/support payments;
- plus confirmed eligible top-ups or third-party support;
- minus refunds, chargebacks or audited ineligible adjustments.

There is:

- no quality score;
- no editorial score;
- no hidden normalization;
- no Games-performance weighting;
- no advertising spend silently added to rank credit.

Default deterministic tie-break:

1. higher confirmed eligible support total;
2. if equal, earlier timestamp at which the currently tied total first became confirmed;
3. then stable deterministic fallback such as participant ID.

The ranking rule must be reproducible, configurable and publicly explainable.

## 2.4 Business launch pricing

Initial Business EUR minimum-entry tiers:

- **Founding Ten:** first 10 accepted/confirmed paid businesses — minimum **EUR 25**;
- **Early Founders:** businesses 11–50 — minimum **EUR 50**;
- **Standard:** business 51 onward — minimum **EUR 100**.

These are minimum entry prices, **not guaranteed rank positions**.

Requirements:

- pricing tier, thresholds, currency, campaign dates and top-up/support rules are admin-configurable;
- every payment stores the pricing tier/version used;
- first ten confirmed paid businesses receive a permanent non-ranking **Founding Ten** badge;
- badge creates no extra rank credit and no future Games advantage;
- launch UI may truthfully show remaining Founding Ten spots;
- no ranking/discount benefit may be exchanged for votes or unrelated engagement.

People pricing/onboarding is a later decision and must not be hard-coded into Business P0.

## 2.5 Support from other users

Long-term, both People and Business participants may receive support from third parties.

Examples:

- a fan supports a musician;
- a customer supports a brand;
- a partner supports a company;
- a user supports another person they want to see rise in the sponsored ranking.

The supporter must always see before payment:

- exactly who receives support;
- gross amount;
- sponsored-ranking effect/rule;
- whether a portion may become a recipient reward/payout;
- platform fee/revenue disclosure where legally required;
- refund/cancellation terms;
- any eligibility/settlement limitations.

Self-support/top-ups and third-party support may use the same canonical support ledger, but source/relationship must be stored explicitly for audit and abuse controls.

## 2.6 Recipient rewards / payouts

Origin Trophy may later share part of eligible support revenue with the supported participant.

Example product hypothesis:

- gross supporter payment: EUR 100;
- sponsored rank credit: based on EUR 100 confirmed eligible support;
- configurable recipient reward: e.g. 50%;
- configurable platform gross share: e.g. 50% before processor fees, taxes, reserves, refunds and chargebacks.

**The 50/50 split is only a hypothesis and must never be hard-coded.** Reward rates must be configurable by participant type, campaign, jurisdiction or program.

Canonical accounting layers must remain distinct:

1. gross supporter payment;
2. eligible sponsored-rank credit;
3. recipient reward/payout liability;
4. platform revenue/fee;
5. processor fees;
6. reserves;
7. refunds/chargebacks/reversals;
8. advertising revenue;
9. Games/production revenue;
10. Games results/ratings.

Never expose one ambiguous balance that merges these concepts.

### Payout guardrails

Live payouts must not launch until required provider, legal, tax, identity and fraud controls are ready.

Preferred architecture: marketplace/platform payout provider such as **Stripe Connect** behind an internal adapter.

Before a recipient can withdraw where required:

- KYC for People / KYB for Business;
- payout-account onboarding;
- jurisdiction eligibility;
- tax/reporting information where required;
- fraud/risk review;
- configurable settlement/hold period;
- configurable minimum payout threshold;
- reserve handling;
- refund/chargeback clawback rules;
- sanctions/prohibited-country controls where required.

Never build a bespoke unregulated stored-value wallet or manually relay customer funds as a shortcut.

Refunds/chargebacks must reduce affected ranking credit and recipient reward liability consistently and idempotently.

## 2.7 Podium, rivalry and status mechanics

Top 3 is the primary public promotional surface for each sponsored-ranking universe.

Business top 3: approved logo, name, country, sector, rank, verification and approved support display metric.

People top 3 later: approved portrait/avatar/identity fields for which the platform has permission, country, category, rank, verification and approved support metric.

Useful rivalry/status mechanics:

- current rank;
- highest rank achieved;
- amount of confirmed support required to overtake the next current position;
- entered/left top 3;
- overtaken notifications;
- new #1 event;
- podium history;
- duration at #1;
- longest #1 reign;
- country/category milestones;
- share cards;
- supporter counts where appropriate.

These mechanics must never misrepresent sponsored rank as objective human worth, talent, popularity or business quality.

## 2.8 Non-paid achievements and retention

People should not become only a pay-more leaderboard. Later People releases should add clearly separate **non-paid achievements/statuses** that do not alter sponsored rank, for example:

- Verified;
- Rising;
- Most Supporters;
- Longest #1 Reign;
- Highest Rank Achieved;
- Country/Category milestone;
- Founding/early-participant badge where applicable;
- Games achievements earned through actual Games results.

Achievement rules must be deterministic or clearly editorially disclosed and must never secretly add paid rank credit.

## 2.9 Public figures and identity integrity

People is open to ordinary users as well as public figures.

Paid/active participation by a named public figure must be controlled by the person or an authorized representative after appropriate verification.

Do not impersonate a celebrity, imply endorsement, or accept paid boosting on behalf of an unclaimed public figure without a legally reviewed model and clear disclosure.

If lawful public-information directory pages are ever added, they must be clearly labeled as unclaimed/public-data profiles and remain distinct from verified active participants.

There must be a documented claim/dispute path for duplicate names, impersonation, management representation and ownership transfer.

## 2.10 Advertising

Advertising is a separate commercial system.

Examples:

- homepage premium sponsor;
- map/region spotlight;
- country/category sponsor;
- featured participant/profile;
- sponsored story/video;
- newsletter/social sponsor;
- later Games sponsor.

An ad purchase does **not** affect sponsored rank unless a commercial offer explicitly creates a distinct, disclosed eligible-support transaction under sponsored-ranking rules.

Keep advertising ledger and rank-support ledger separate.

## 2.11 Daily visibility and automated social distribution

> **FOUNDER DECISION, 2026-09-23 — two scheduled brand publications per day.**
> Origin Trophy should turn real participant and ranking events into automatic
> marketing rather than inventing activity. The initial launch cadence is one
> daily newcomers publication and one daily #1 Spotlight publication. Schedule,
> timezone and enabled channels are configuration, not hard-coded product rules.

### Daily Newcomers

- Initial launch time: **18:00 Europe/Prague**.
- The source is the set of participants whose public profile became eligible and
  published since the previous newcomers cutoff. A mere account registration is
  not enough.
- Show as many real public names as practical. The website keeps the complete
  cohort for the day; a social publication may use a carousel, reel/video or
  paged visual so one scheduled publication can contain many names.
- Business uses only the approved public company name/logo/profile data.
- People uses only the approved public display name/pseudonym and public media.
  A person's private/legal identity, e-mail or other non-public data is never
  copied into marketing content.
- If nobody qualifies, publish nothing. Never fill an empty day with sample or
  invented participants.

### Daily #1 / Origin Spotlight

- Initial launch time: **20:00 Europe/Prague**.
- At the configured instant, capture an immutable snapshot of the current #1 in
  each enabled sponsored-ranking universe. The ranking continues immediately;
  there is no hour-long lock and no frozen board.
- Someone who overtakes at 20:00:01 becomes the live #1 but does not rewrite the
  already captured 20:00 Spotlight. The public wording must make the time basis
  explicit, e.g. **"Daily #1 · captured at 20:00"** or **"Tonight's Spotlight"**.
- If both Business and People are live, one scheduled Spotlight publication may
  contain one panel/card for each universe so the brand still keeps the two-post
  daily cadence.
- A short on-site countdown may begin before the capture (initial concept:
  19:50–20:00). It is atmosphere around a real scheduled event, not a claim of
  hidden activity.
- A real intraday new-#1 event may power on-site motion, history and
  notifications, but must not create unlimited automatic social-feed posts.

### Publication engine

The implementation must be event-driven, deterministic and idempotent:

1. canonical participant/ranking state produces a durable event or snapshot;
2. a content job renders channel-neutral copy + media from that snapshot;
3. provider adapters publish to enabled channels such as Instagram/Facebook
   (Meta) and TikTok;
4. provider post ids, attempts, outcomes and analytics references are stored for
   audit and retry;
5. retrying a failed job must never create a duplicate publication.

Provider credentials live only in the production secret store. Social providers
must sit behind adapters; product/ranking code must not call Meta or TikTok APIs
directly. Start with dry-run/preview or founder-approval mode while templates and
provider permissions are being verified; fully automatic publishing is enabled
only by explicit production configuration after successful end-to-end tests.

### AI video layer

Daily Newcomers and Origin Spotlight may also render short AI-assisted vertical
videos (initial target: 9:16 social video) from the same immutable snapshots.
The video layer is a renderer, never a source of facts: names, logos/photos,
rank, country, support facts and timestamps must come from the persisted event.
AI may create transitions, motion, backgrounds, voiceover/music and cinematic
treatment, but must not invent participants, endorsements, achievements or
ranking facts.

Keep video generation behind a provider-neutral adapter. A service such as
Runway is a suitable first candidate, but the product must be able to swap
providers or fall back to deterministic motion graphics/static cards. Store the
generation prompt/config version, source snapshot id, asset ids, output metadata
and moderation/review outcome so every published video is reproducible and
auditable. Start with founder approval of generated videos; enable unattended
generation/publication only after visual templates and safety checks are stable.

Every generated publication must preserve the sponsored/commercial disclosure,
use only actually public/approved participant assets, respect publicity/marketing
consent where required, and have an auditable link back to the exact participant
and ranking snapshot that generated it.

---

# 3. Origin Games — include, but do not complicate launch

Origin Games remains part of the long-term vision, but is **not a P0 launch dependency**.

Games are a separate competitive layer that can later serve both People and Business.

Possible formats:

### People

- chess;
- quizzes/knowledge battles;
- original tactical games;
- creator/public-figure challenges;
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
- Games ratings/results are separate from sponsored rankings;
- Games sponsorship/production payments are separate commercial records;
- no fake Play/Challenge/Live controls before those flows exist;
- no betting/wager/stake framing;
- do not create prize mechanics that turn support payments into gambling-like participation.

Games should be designed after the paid sponsored-ranking/support foundations work. Reserve clean boundaries now; do not build many games before one discipline proves the model.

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
14. use the product on desktop, mobile web and installed PWA;
15. contact support and receive a real confirmation;
16. complete the entire journey without dead buttons, fake controls or manual DB intervention.

People onboarding, third-party support and payouts remain feature-flagged/deferred until Business P0 is production-ready and payout/legal/fraud controls are approved.

> **FOUNDER DECISION, 2026-09-23 — People joins the launch.** This supersedes
> the paragraph above for People onboarding only. Third-party support and
> payouts stay deferred. After the intro, a visitor chooses whether they are a
> company or an individual. Both worlds are open, and anyone who pays can be
> listed on their own world's board. People and Business boards stay separate
> as §2.2 requires. Minimums: companies keep the §2.4 tiers (the Founding
> promotions of EUR 25 and EUR 50, then EUR 100 standard); individuals pay from
> EUR 10. Individuals must be adults (18+). They appear under a public display
> name of their choice; a pseudonym is fine, the real identity is never public,
> impersonation is not allowed, and famous names need verification. People
> keeps every §2.9, §14.2 and §14.3 safeguard; only its timing moved.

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
      -> moderation/reporting service
      -> payment/support service
      -> payout/reward service (future-enabled, live-off initially)
      -> sponsored ranking service
      -> discovery/search service
      -> games service boundary (future)
      -> ad inventory service
      -> marketing content/snapshot/publishing service
      -> email/notification/outbox service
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
- social publishing — provider-neutral adapters for Meta/Instagram/Facebook and TikTok;
- object storage — provider-neutral;
- future KYC/KYB — provider-neutral;
- future moderation/anti-fraud signals — provider-neutral where external tools are used.

No arbitrary UI component should call provider APIs directly.

## 5.3 Auditability

Money, eligibility, support source, payout liability, verification, moderation, rank changes, privileged changes and manual overrides must be traceable.

No secret tokens/API keys/raw sensitive evidence in logs.

---

# 6. Canonical data model

Exact table names may vary, but behavior may not.

## Identity and access

- users;
- user_emails;
- email_verification_tokens;
- password_reset_tokens;
- auth_sessions;
- security/audit events;
- user notification preferences;
- account lifecycle/deletion state.

Requirements:

- short-lived/single-use tokens where appropriate;
- token hashes rather than reusable cleartext secrets where practical;
- secure session invalidation/recovery;
- server-side authorization on every protected mutation.

## Participants

- participants (`business | person`);
- participant publication state;
- participant verification state;
- country/category/sector associations;
- sponsored-ranking eligibility;
- moderation state;
- participant audit history;
- participant lifecycle state (active, hidden, suspended, deleted/retained-as-required).

## Business

- business profiles;
- business memberships;
- company claims/applications;
- domain/work-email verifications;
- representative attestations;
- brand assets;
- review decisions/change requests.

Minimum roles:

- Owner;
- Admin;
- Viewer.

Support ownership transfer/company admin replacement without direct DB edits.

## People — future-ready

- person profiles;
- profile ownership/authorized-representative relationship;
- public identity verification state;
- permitted portrait/avatar assets;
- categories/country;
- public-figure/representative metadata;
- duplicate/impersonation dispute state;
- age/consent/jurisdiction eligibility state.

Do not require People launch UI during Business P0, but do not create a schema that makes People impossible without a rewrite.

## Campaign/config

- campaign/season configuration;
- participant-type rules;
- pricing tiers + versions;
- cohort counters/order;
- ranking/tie-break configuration;
- support/reward-share configuration;
- feature/publication flags;
- supported currencies;
- jurisdiction/payout enablement flags;
- minimum payout/settlement/reserve settings;
- notification-rate settings;
- moderation/prohibited-category configuration where appropriate.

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
- support/rank history;
- historical #1 periods/records where enabled.

Every public board must be reproducible from persisted eligible ledger state.

## Discovery/search

When People is enabled, support:

- text search;
- country filters;
- category/sector filters;
- Global/Country/Category boards;
- Verified;
- Rising;
- New;
- historical/podium records;
- honest empty states.

Discovery algorithms must not silently masquerade as sponsored rank. Sponsored placements must be labeled.

## Moderation/trust

Reserve/implement as phases require:

- reports;
- moderation cases;
- report reason/type;
- evidence/reference metadata;
- moderation actions;
- appeal/review state;
- impersonation/ownership disputes;
- fraud/risk flags;
- admin notes/audit history.

## Games — future boundary

When implemented:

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
- approval state;
- disclosure label;
- dates;
- impressions/clicks;
- commercial/payment reference;
- audit history.

## Email/notifications

- email outbox/events;
- template key/version;
- recipient reference;
- provider/provider message ID;
- delivery state;
- related entity reference;
- idempotency key;
- retry/error category;
- marketing consent/preference state;
- ranking/support notification preferences;
- notification dedupe/rate-limit state.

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
- optional non-public `admin@origintrophy.com` alias.

Actual Workspace tenant creation, billing acceptance, domain verification and provider-issued DNS records are founder/provider deployment tasks.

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

Future People support/reward/payout templates reuse the same stack.

Marketing consent must be separate; unsubscribe must never disable security/payment/service mail.

Production DNS gate:

- SPF;
- DKIM;
- DMARC;
- provider verification;
- secrets only in deployment secret store.

---

# 9. Payments and support ledger

Business P0 flow:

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

Architecture must allow future third-party supporters and recipient rewards without altering the canonical sponsored-rank calculation.

Live recipient payouts remain off until provider/KYC/KYB/tax/legal/fraud gates are complete.

---

# 10. Sponsored boards and discovery

## Business launch board

Replace fixtures with persisted approved businesses + eligible support totals.

Requirements:

- strict deterministic ranking;
- canonical top-three podium from the same data;
- approved logo/name/country/sector/verification/support display;
- unmistakable sponsored disclosure;
- zero/one/tie/large-board states;
- profile navigation;
- committed rank-change/podium-change events;
- refunds/chargebacks never leave stale credit.

## People board — later activation

Use the same ranking engine with a separate participant universe.

People UX may include:

- Global/Country/Category positions;
- search/filter/discovery;
- supporters count;
- highest rank;
- podium history;
- verified public-figure badge where appropriate;
- support CTA;
- Rising/New/Verified views;
- non-paid achievement badges;
- private recipient earnings/payout dashboard.

Do not expose People UI as functional until identity, moderation, support, abuse and payout rules are ready.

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
- public-figure representative/ownership disputes;
- moderation/report queue;
- suspensions/reinstatements/appeals;
- payout/KYC/KYB state;
- reward-share configuration;
- supporter abuse/fraud review;
- payout holds/reserves/reversals;
- account/business ownership transfer;
- profile deletion/deactivation lifecycle.

Ordinary workflows must not require direct DB editing.

---

# 12. Website completeness — real product, not visual prototype

Every visible control must work or be clearly non-interactive/future-labeled.

Before P0 is launch-ready:

- every button, CTA, menu item, clickable card, icon action, footer link, form submit, share/install control and account action works end-to-end or is visually non-interactive;
- no dead buttons, fake controls, placeholder flows or decorative UI that looks clickable;
- homepage explains the product, pricing/ranking logic, disclosures and sends users into real join/sign-in/ranking/profile/support/contact flows;
- Business onboarding, account, approval, payment, ranking, top-up/support, profile and contact flows work without DB edits;
- important screens have loading, empty, validation, success, failure, unauthorized, forbidden, not-found and retry states where relevant;
- desktop and mobile are intentionally finished and responsive;
- production public pages use persisted real state and never present fixtures as real participants;
- typography, spacing, hierarchy, animation, forms, navigation, accessibility basics and interaction feedback are consistent;
- premium black/ivory/restrained-metal visual system remains coherent;
- functional completeness takes priority over decorative redesign;
- People/Games may appear as future sections only when clearly labeled and without fake Join/Play/Challenge/Live actions;
- launch acceptance includes a manual click-through audit of the entire public site and authenticated Business journey on desktop and mobile.

Future information architecture may expose `/business/...` and `/people/...`, but do not perform route migration purely for aesthetics before core behavior is stable.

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
- install UX only when genuinely available;
- mobile testing of launch-critical flows.

Native apps remain later work unless Games/push/device integration justifies them.

---

# 14. Trust, moderation, legal and safety

## 14.1 Business production gate

Before Business production enablement complete/review:

- Terms;
- Privacy;
- Sponsored/Commercial Disclosure;
- Business pre-season rules;
- refund/cancellation policy;
- verification explanation;
- support/contact;
- analytics/cookie disclosure where required;
- trademark/legal review;
- prohibited company/category policy;
- account/reporting/support escalation path.

## 14.2 People moderation and profile safety

Before People public launch implement/review:

- report profile/content flow;
- impersonation/fake-celebrity handling;
- harassment/hate/threat policy;
- sexual/explicit-content policy;
- scam/fraud policy;
- prohibited goods/services/category policy;
- suspension/restriction/removal states;
- appeal/review workflow;
- repeat-abuse handling;
- public-figure/profile ownership dispute workflow;
- image/publicity-rights handling.

## 14.3 Age and eligibility

Default planning assumption: **recipient payouts are 18+ unless counsel/provider/jurisdiction rules intentionally support another model**.

People may have different browse/profile participation rules from payout eligibility, but age/consent logic must be explicit and configurable by jurisdiction.

Do not launch minors into monetized payout flows without a separately reviewed guardian/consent/compliance model.

## 14.4 Anti-fraud and ranking integrity

Support economy controls must cover:

- duplicate/multi-account abuse;
- self-support through linked accounts where prohibited;
- linked payment instruments;
- stolen-card/fraud signals;
- bot/automation abuse;
- coordinated rank manipulation;
- suspicious rapid top-ups;
- refund/chargeback abuse;
- payout-risk holds;
- reserve/clawback rules;
- operator review and appeal/audit trail.

Rank credit is applied only from confirmed eligible payments and removed when no longer eligible.

## 14.5 No gambling framing

Origin Trophy support is a transparent promotional/status transaction, not a wager.

Do not implement:

- random monetary winnings funded by support;
- bets on who will rank or win;
- stake/wager language;
- prize pools whose entitlement is determined by chance or purchased support;
- Games outcomes affected by paid support.

Final legal classification must still be reviewed per launch jurisdiction.

Never claim final legal/trademark clearance before it exists.

---

# 15. Account and participant lifecycle

The system must support controlled lifecycle operations rather than leaving orphaned records:

- user account deletion/request;
- profile deactivation/hide;
- moderation suspension;
- legal/data-retention exceptions;
- company owner/admin transfer;
- Person profile ownership/representative transfer;
- duplicate-profile merge/rejection policy;
- death/deceased-public-figure handling if public-data pages ever exist;
- payout closure/remaining liability handling;
- consent/version history where required.

Deletion must not erase financial/audit records that law, accounting, fraud prevention or dispute handling requires to be retained.

---

# 16. Notifications and communication controls

Transactional/security/payment mail remains mandatory where operationally required.

Ranking/support notifications may include:

- overtaken;
- entered/left top 3;
- new #1;
- supporter received;
- support confirmed/refunded;
- payout onboarding/status;
- payout sent/failed/reversed;
- verification/moderation/account changes.

Requirements:

- notification preferences;
- marketing consent separate from service notifications;
- dedupe/rate limiting;
- no harassment-style spam loops;
- clear unsubscribe/preferences experience for optional notifications.

---

# 17. Growth, seeding and launch mechanics

A good empty marketplace/leaderboard still fails. Plan intentional seeding.

Business launch:

- first-company outreach/onboarding;
- Founding Ten scarcity only when truthful;
- founder-assisted onboarding with no hidden DB changes;
- share cards after verified/paid publication;
- referral/invite experiments only when economics and abuse controls are defined.

People later:

- waitlist/pre-registration if useful;
- invite/referral model;
- founding People/early profile program if approved;
- first verified creators/public figures through direct outreach;
- category/country seed strategy;
- share loops around rank/podium/achievements;
- never fabricate celebrity participation or fake activity.

Growth incentives must never conceal sponsored ranking mechanics or create pay-for-review/vote abuse.

---

# 18. Visual direction

Origin Trophy remains premium, exclusive, modern and restrained:

- black;
- ivory;
- restrained champagne gold;
- strong typography;
- premium podium/profile presentation;
- no casino/esports visual language;
- no fake live activity;
- no swords/crowns/controllers/laurels as generic gaming clichés.

Preferred logo direction remains a clean recognizable OT system; final master vector is still an external/founder decision.

People can become more portrait/profile-led while remaining recognizably part of the same design system.

---

# 19. Analytics and share assets

Business launch funnel:

`visit -> join -> account -> verified -> draft -> submitted -> approved -> checkout -> paid -> public listing -> top-up/support -> rank change -> podium change -> share`

Future People funnel:

`visit -> create/claim profile -> verify -> publish -> receive support -> rank change -> share -> supporter conversion -> eligible reward -> payout onboarding -> payout`

Track, where privacy-compatible:

- acquisition source;
- funnel conversion;
- payment/support success/failure;
- rank/podium events;
- share generation/click-through;
- notification conversion;
- ad impressions/clicks;
- referral/invite conversion;
- moderation/fraud operational metrics;
- payout success/failure.

Share assets may include:

- new participant;
- podium composition/order change;
- new sponsored #1;
- country/category milestone;
- longest reign/highest-rank milestone;
- non-paid achievement milestone;
- Games result after Games launch.

Do not auto-post externally until credentials and review controls are intentionally enabled.

---

# 20. Security, reliability and operations

Requirements include:

- server-side authorization;
- CSRF protection where applicable;
- rate limiting;
- verified payment/email/payout webhooks;
- idempotency tests;
- safe uploads;
- no secrets in logs/client bundle;
- database backup/restore plan;
- rollback/recovery plan;
- monitoring for payment/email/ranking/application failures;
- payout/fraud monitoring later;
- moderation backlog monitoring later;
- accessibility basics;
- performance basics;
- desktop/mobile/PWA QA;
- incident-response contacts/process;
- provider outage/degraded-mode handling;
- production configuration and secret rotation process.

Support-economy abuse controls include linked-account/payment-risk checks, settlement holds, payout reserves and operator review hooks.

---

# 21. Execution order — complete roadmap

## P0 — Business production-capable pre-season

1. repository/spec guardrails;
2. persistence/config foundation with participant abstraction;
3. authentication/security;
4. Business onboarding/verification;
5. transactional email;
6. Business payments + support ledger;
7. Business Sponsored Founding Board + podium;
8. operator/reviewer/admin;
9. advertising inventory;
10. full public interaction/UX completeness;
11. PWA/mobile;
12. Business legal/trust/support;
13. share assets/analytics;
14. security/reliability/full QA;
15. production cutover and first monitored Business onboarding.

P0 schema/services must support future Person participants and third-party support, but P0 does not require live People routes or recipient payouts.

## P1 — People foundation + trust/discovery

After Business P0 is trustworthy:

- People onboarding/profile ownership;
- age/jurisdiction gates;
- identity/authorized-representative verification;
- profile/publicity-rights handling;
- People Global/Country/Category boards;
- search/discovery (Verified/Rising/New/filtering);
- report/moderation/appeal systems;
- impersonation/ownership disputes;
- non-paid achievements;
- notification preferences;
- People legal/trust surfaces;
- seed/waitlist/invite strategy.

## P2 — Shared support/reward economy

After identity/moderation foundation:

- third-party support for People;
- third-party support for Business where approved;
- configurable recipient reward share;
- Stripe Connect or equivalent;
- KYC/KYB + payout eligibility;
- minimum payout/settlement/hold/reserve rules;
- recipient earnings dashboard;
- payout history;
- refund/chargeback/reversal reconciliation;
- tax/reporting rollout by jurisdiction;
- anti-fraud/self-dealing controls;
- payout/admin monitoring;
- supporter receipts/history and share loops.

## P3 — Origin Games

After sponsored-ranking/support economy foundations are stable:

- choose one first discipline;
- challenge lifecycle;
- People and/or Business participants;
- scheduling/expiry;
- roster/team rules where needed;
- immutable results;
- confirmations/disputes/moderation;
- separate Games rating/standings;
- sponsorship that never determines results;
- no wagering;
- expand disciplines only after the first proves usage and operations.

## P4 — Growth/media/commercial expansion

- richer People/Business share-story system;
- country/category rivalry campaigns;
- referrals/invites after abuse controls;
- premium sponsor packages;
- cinematic visual bible;
- provider-agnostic AI-video pipeline;
- hero film + vertical assets;
- reviewed external social automation;
- deeper analytics/experimentation;
- international/localization rollout where justified.

## P5 — Native/physical ecosystem

Only when justified by real usage:

- native iOS/Android apps;
- push/device integrations;
- physical Origin Trophy;
- NFC/QR verification;
- certificates;
- Hall of Fame;
- live/hybrid events;
- mature Games production tooling.

## P6 — Mature platform operations

Long-term operational completion includes:

- multi-region/provider resilience where scale requires it;
- formal incident response/on-call;
- mature moderation and fraud operations;
- compliance/tax expansion by jurisdiction;
- data retention/deletion automation;
- account/participant ownership-transfer tooling;
- robust BI/unit-economics dashboards;
- controlled experimentation/feature flags;
- provider migration playbooks;
- periodic security reviews/penetration testing as scale warrants;
- governance for ranking-rule/reward-policy changes;
- documented shutdown/export path if a product vertical is ever retired.

---

# 22. Production external gates and founder decisions

External/founder/provider decisions must not block safe implementation, but live features wait for their gates.

Open items include:

- final OT logo/vector;
- payment-provider production approval;
- platform payout/Connect provider approval;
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
- reward-share percentage (50% hypothesis only);
- top-up/support limits;
- minimum payout/settlement/hold/reserve policy;
- eligible/prohibited categories;
- People age/consent rules;
- supported payout countries/currencies;
- KYC/KYB thresholds/provider;
- moderation policy finalization;
- Origin Games launch date/first discipline;
- physical Trophy design.

---

# 23. Definition of complete

A phase is not complete because pages render or designs look polished.

A feature is complete only when:

- the real user journey works end-to-end;
- required state persists;
- authorization is server-enforced;
- normal error/empty/permission states exist;
- audit/financial state is correct where relevant;
- tests/check/lint/build pass;
- the UI is usable on desktop/mobile where applicable;
- analytics/monitoring exist where operationally important;
- legal/provider gates are explicitly tracked;
- no fixture/fake activity is presented as real;
- documentation/TASKS resume state is current.

---

# 24. Codex operating rules

Codex must:

- read this file first;
- use `TASKS.md` as the only live execution queue;
- work top-to-bottom unless explicitly blocked;
- implement end-to-end slices rather than UI-only placeholders;
- persist state where required;
- keep business logic out of arbitrary components;
- keep Business and People sponsored rankings separate;
- keep sponsored rank, recipient earnings, advertising and Games results separate in data and logic;
- run check/lint/build after completed slices;
- update `TASKS.md` with the exact resume point before stopping;
- never revive superseded specs from Git history;
- never let People/Games scope delay Business P0 unless avoiding a known architectural rewrite;
- continue independent work when blocked by credentials/provider/legal tasks;
- never mark work complete only because the visual shell exists.