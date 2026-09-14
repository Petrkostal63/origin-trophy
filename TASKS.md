# Origin Trophy execution queue

Last updated: 2026-09-14

Codex should work top to bottom within the highest-priority section. Complete one coherent slice, validate it, update this file, and continue while safe work remains.

**Read first:** [docs/CODEX_HANDOFF_PRESEASON.md](docs/CODEX_HANDOFF_PRESEASON.md). It contains the latest founder-approved product pivot and supersedes older ranking-first assumptions where they conflict.

## NOW (P0) — paid pre-season launch within days

- [ ] Reconcile PRODUCT.md, PLATFORM_MAP.md, ROADMAP.md, ARCHITECTURE.md and DECISIONS.md with the pre-season launch pivot.
- [ ] Replace fixture-only company/ranking data with persistence for accounts, companies, applications, verification state, payments, sponsored support, ranking eligibility and audit events.
- [ ] Add authentication with email verification, secure sessions, account recovery and audit events.
- [ ] Require verified work email before a user can claim/register a company.
- [ ] Add company claim/domain-verification flow with domain mailbox and manual-review paths; keep DNS/KYB/KYC providers as pluggable later extensions.
- [ ] Add company memberships and at least Owner/Admin/Viewer roles with server-side authorization.
- [ ] Turn `/join` into a resumable pre-season application flow: draft -> submitted -> under review -> accepted/rejected/changes requested.
- [ ] Add configurable base participation amount and configurable additional promotional-support amount. Working example discussed: EUR 100 minimum; do not hard-code as permanent business logic.
- [ ] Implement test-mode checkout + webhook handling + idempotent payment ledger + refunds/chargebacks/audit model. Only confirmed eligible amounts may affect ranking.
- [ ] Build the public **Sponsored Founding Board** from real persisted records. Label commercial ranking clearly and never imply it represents company quality or future competitive results.
- [ ] Add admin/reviewer workspace for application review, verification state, payment/ranking eligibility and manual overrides with audit trail.
- [ ] Refine homepage intro and map to the restrained luxury direction in the handoff: dark field, custom OT/signature placeholder system, subtle ambient country pulses, no gaming HUD/network clutter.
- [ ] Add basic share-card generation for new founding company / sponsored #1 / country-sector milestone.
- [ ] Add analytics instrumentation for visit -> join -> submitted -> verified -> checkout -> paid -> share.
- [ ] Add launch legal surfaces/placeholders: Terms, Privacy, Sponsored/Commercial Disclosure, Pre-season Rules, Refund/Cancellation, verification statement. Keep copy easy to revise after counsel review.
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

- Final pre-season minimum participation amount and supported currencies
- Exact sponsored-ranking increment/top-up mechanics
- Tax treatment, invoicing and refund policy after accountant/legal review
- Eligible company definition and prohibited categories
- Which KYC/KYB provider to use and at what risk/value threshold
- Exact official Games launch date and first game set
- Final custom logo/OT mark assets and finished handwritten signature
- Final season calendar and annual Trophy format
