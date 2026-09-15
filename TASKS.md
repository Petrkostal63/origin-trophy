# Origin Trophy execution queue

Last updated: 2026-09-15

Codex should work top to bottom within the highest-priority section. Complete one coherent slice, validate it, update this file, and continue while safe work remains.

**Read first:** [docs/CODEX_HANDOFF_PRESEASON.md](docs/CODEX_HANDOFF_PRESEASON.md). It contains the latest founder-approved product pivot and supersedes older ranking-first assumptions where they conflict.

**Mobile/PWA direction:** [docs/PWA_MOBILE.md](docs/PWA_MOBILE.md).

**Launch functional-completeness standard:** [docs/FUNCTIONAL_COMPLETENESS.md](docs/FUNCTIONAL_COMPLETENESS.md). A page is not complete merely because it renders; every visible control and launch-critical flow must work end-to-end.

## NOW (P0) — paid pre-season launch within days

- [ ] Run a repository-wide and runtime interaction audit per `docs/FUNCTIONAL_COMPLETENESS.md`: every button, CTA, link, clickable card, menu action, form submit, icon control, share/install control and footer link must be implemented, intentionally non-interactive, or clearly labelled as future. No dead/placeholder controls may remain on launch-critical routes.
- [ ] Deepen every public route so clicks lead to useful complete destinations rather than visual shells: homepage, sponsored ranking, company profiles, countries, sectors, ranking hub, join, Games teaser, legal/help/trust pages.
- [ ] Implement complete loading, empty, validation, success, error, unauthorized/forbidden, not-found and retry states for all launch-critical data-driven flows.
- [ ] Complete the end-to-end company journey without manual database edits: account -> email verification -> company details/domain/work-email -> representative attestation -> profile/logo -> terms -> resumable application -> review/changes -> eligible payment -> confirmed public listing.
- [ ] Complete the end-to-end payment/top-up/rank loop in test mode: configured minimum -> checkout -> provider return/cancel -> idempotent webhook -> eligible ledger -> deterministic rank update -> provisional top-up rank preview -> confirmed top-up -> refunds/chargebacks -> rank recalculation -> audit trail.
- [ ] Complete admin/reviewer operations so ordinary launch workflows do not require direct database edits: application review, verification, brand asset approval, payments, ranking eligibility, pricing/cohort config, ad inventory/campaigns, audited overrides and public visibility controls.
- [ ] Reconcile PRODUCT.md, PLATFORM_MAP.md, ROADMAP.md, ARCHITECTURE.md and DECISIONS.md with the pre-season launch pivot.
- [ ] Replace fixture-only company/ranking data with persistence for accounts, companies, applications, verification state, payments, sponsored support, ranking eligibility and audit events.
- [ ] Add authentication with email verification, secure sessions, account recovery and audit events.
- [ ] Require verified work email before a user can claim/register a company.
- [ ] Add company claim/domain-verification flow with domain mailbox and manual-review paths; keep DNS/KYB/KYC providers as pluggable later extensions.
- [ ] Add company memberships and at least Owner/Admin/Viewer roles with server-side authorization.
- [ ] Turn `/join` into a resumable pre-season application flow: draft -> submitted -> under review -> accepted/rejected/changes requested.
- [ ] Implement configurable staged minimum entry pricing: Founding Ten = EUR 25 minimum for the first 10 paid companies; Early Founders = EUR 50 minimum for companies 11–50 by accepted initial-payment order; standard pre-season entry = EUR 100 minimum from company 51 onward. Treat all thresholds/amounts/currency/campaign dates as admin-configurable.
- [ ] Add a permanent non-ranking Founding Ten badge/status for the first ten paid companies; it must not create fake spend credit or future Games advantage.
- [ ] Implement the Sponsored Founding Board as a **direct pay-to-rank table**: sort approved companies by **descending total confirmed eligible promotional-support payments** (base entry + eligible top-ups). More confirmed eligible support = higher sponsored position. No normalization, quality weighting or Games-performance weighting on this board.
- [ ] Support subsequent top-ups from approved company accounts. A confirmed eligible top-up must update the company support total and recalculate sponsored rank deterministically.
- [ ] Add a disclosed deterministic tie-break rule; working rule is the earlier timestamp at which the tied support total was first confirmed. Keep this configurable.
- [ ] Implement test-mode checkout + webhook handling + idempotent payment ledger + refunds/chargebacks/audit model. Only confirmed eligible amounts may affect ranking. Store pricing tier/version used for every payment. Refunds/chargebacks must remove ineligible support and recalculate rank.
- [ ] Build the public **Sponsored Founding Board** from real persisted records. Clearly label it commercial/sponsored and explain that position reflects paid promotional support, not company quality or future competitive results.
- [ ] Make the **top-three podium** the primary public ranking surface: prominently show verified company logos and ranks #1/#2/#3; full ranking remains available below/elsewhere.
- [ ] Trigger share/social-card generation primarily on podium composition/order changes (especially new #1), not every minor movement outside the top three.
- [ ] Store approved company brand assets/logo usage state so podium/social placements never pull unverified or unauthorised assets.
- [ ] Add launch-scarcity UI support such as remaining Founding Ten paid spots. Never describe Founding Ten as ranking positions 1–10; a later company that pays more must be able to rank above an earlier Founding Ten company.
- [ ] Add a configurable **paid advertising inventory** boundary separate from ranking support: placement type, availability, price, company, creative asset, destination, campaign dates, approval/disclosure state, impressions/clicks and audit trail. Do not hard-code final packages/prices.
- [ ] Keep ranking-support payments, advertising purchases and future Games payments/results distinguishable in the ledger. Buying an ad must not affect sponsored rank unless the offer explicitly includes an eligible promotional-support component.
- [ ] Add admin/reviewer workspace for application review, verification state, payment/ranking eligibility, ad inventory/campaign management and manual overrides with audit trail.
- [ ] Refine homepage intro and map to the restrained luxury direction in the handoff: dark field, custom OT/signature placeholder system, subtle ambient country pulses, no gaming HUD/network clutter.
- [ ] Make the current site an installable **Origin Trophy PWA** per `docs/PWA_MOBILE.md`: manifest, standalone mode, theme/background colors, favicon/Apple-touch assets, 192/512 icons and maskable variants. The installed phone icon must use the Origin Trophy OT mark/logo and look intentionally branded, not like a browser shortcut or generic letter tile.
- [ ] Add a restrained mobile install experience and verify the OT icon is not clipped on Android launcher shapes or iOS home-screen presentation. Do not let PWA work delay payment/ranking launch-critical functionality.
- [ ] Add basic share-card generation for new founding company / podium change / sponsored #1 / country-sector milestone.
- [ ] Add analytics instrumentation for visit -> join -> submitted -> verified -> checkout -> paid -> top-up -> rank change -> podium change -> share, plus ad impressions/clicks once inventory is live.
- [ ] Add launch legal surfaces/placeholders: Terms, Privacy, Sponsored/Commercial Disclosure, Pre-season Rules, Refund/Cancellation, verification statement. Keep copy easy to revise after counsel review.
- [ ] Before launch, manually test every visible control and launch-critical flow on desktop, mobile and installed PWA in addition to automated checks. Test unauthenticated visitor, applicant, approved company admin and operator roles; zero/one/top-three/tie ranking states; payment success/cancel/duplicate-webhook/refund paths; missing/rejected logo assets; expired sessions and permission boundaries.
- [ ] Run `npm run check`, `npm run lint`, and `npm run build` after every coherent slice and update docs/decisions.

## NEXT (P1) — harden launch and trust

- [ ] Add passkeys/WebAuthn support for privileged company/operator accounts.
- [ ] Add stronger company-domain verification (DNS) and provider interfaces for KYB/KYC/authorised-representative checks.
- [ ] Add safer evidence/document metadata storage if legal review requires supporting documents.
- [ ] Add monitoring for payment webhook failures, stale sponsored ranking, review backlog, suspicious activity and account takeover signals.
- [ ] Complete accessibility, performance, security, backup and production-migration checks.
- [ ] Publish real Founding Board only after every displayed company has a verified/approved state.

## Games (P2) — future verified company challenges

- [ ] Keep Games data/ratings/results strictly separate from sponsored pre-season ranking.
- [ ] Implement challenge lifecycle, eligibility checks, expiry, scheduling and roster lock.
- [ ] Support a sponsored challenge commercial model where the challenger may offer to cover the production/entry fee if the opponent accepts. Never treat the fee as a wager or prize stake.
- [ ] Add challenge inbox, public match page and company challenge preferences.
- [ ] Prototype first premium game format after product/brand approval; chess is a prestige candidate, quizzes/knowledge battles and an original fast tactical game are future candidates.
- [ ] Add immutable results, captain confirmation, forfeits, disputes, moderation and audit history.
- [ ] Add a separate Games rating / season-points leaderboard with anti-farming limits.
- [ ] Prototype AI-agent battles, employee battles and hybrid human+AI only after challenge integrity and moderation are stable.

## Story / media (P3)

- [ ] Create cinematic story brief and visual bible from `docs/CODEX_HANDOFF_PRESEASON.md`.
- [ ] Scaffold provider-agnostic AI-video pipeline: storyboard -> scene prompts -> style frames -> approvals -> outputs.
- [ ] Generate one hero-film plan plus reusable teaser/social formats; do not hard-wire to one model/vendor.
- [ ] Add reusable social templates for challenge/result/rivalry/champion content before attempting automatic cross-platform posting.

## Later (P4)

- [ ] Divisions, tournaments, achievements, sector/country titles and sponsor placements.
- [ ] Real-time transports/live match infrastructure only after proven demand.
- [ ] Native iOS/Android store apps using the same backend/API, likely before or alongside Origin Games when push notifications, challenges and richer device integration justify them.
- [ ] Physical Trophy, NFC/QR verification, annual champion certificate system and Hall of Fame.

## Completed foundation

- [x] Create the standalone `origin-trophy` repository.
- [x] Add the premium championship visual system and responsive shell.
- [x] Scaffold world, promotional, country and sector rankings.
- [x] Scaffold company profiles, Founding Season entry and the Games boundary.
- [x] Add product, architecture, roadmap, decision and Codex operating documentation.
- [x] Add a private deployable preview.
- [x] Connect `origintrophy.com` and `www.origintrophy.com` to the public deployment.
- [x] Add the current pre-season Codex handoff.

## Founder decisions still open / configurable

These must not block safe technical groundwork:

- Final post-introductory standard minimum entry price after the 25/50/100 launch experiment
- Whether Sponsored Founding Board support is displayed as exact EUR amount or another legally reviewed transparent metric
- Whether any per-company top-up cap should ever apply; current working rule is uncapped unless founder/legal/payment-provider review changes it
- Final paid-ad placement catalogue and pricing
- Final supported currencies beyond the initial EUR launch
- Tax treatment, invoicing and refund policy after accountant/legal review
- Eligible company definition and prohibited categories
- Which KYC/KYB provider to use and at what risk/value threshold
- Exact official Games launch date and first game set
- Final custom logo/OT mark assets and finished handwritten signature
- Final season calendar and annual Trophy format
