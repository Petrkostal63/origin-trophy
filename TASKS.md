# Origin Trophy — Execution Queue

Last updated: 2026-09-16

**Source of truth:** `docs/MASTER_PLAN.md`.

Codex must work **top to bottom**. Business P0 remains the first production launch. People, live recipient payouts and Origin Games must not delay launch, but P0 architecture must avoid hard-coding the system so deeply around companies that People requires a rewrite later.

A checked task means the behavior is implemented end-to-end, persisted where required, tested, and `npm run check`, `npm run lint`, and `npm run build` pass.

---

## P0.0 — Repository/spec cleanup

- [x] Create `docs/MASTER_PLAN.md` as the single authoritative product/architecture/launch specification.
- [x] Remove superseded/conflicting product docs from the active working tree after their requirements are consolidated.
- [x] Update README and AGENTS so contributors read only `docs/MASTER_PLAN.md` and this queue as active product guidance.
- [x] Close/supersede old GitHub implementation issues and keep one current master implementation issue.
- [ ] Search repo for stale references to retired docs, old normalized/quality-score ranking assumptions or company-only architecture that blocks the participant abstraction.
- [ ] Run check/lint/build and commit any cleanup changes.

## P0.1 — Persistence, participant abstraction and configuration

- [ ] Replace empty `db/schema.ts` with real Drizzle schema.
- [ ] Add canonical participant abstraction with `participant_type = business | person` or equivalent shared identity model.
- [ ] Keep Business-specific legal/profile/membership/application records separate from future Person-specific profile/ownership records.
- [ ] Add shared verification/publication/ranking-eligibility state at the participant level where appropriate.
- [ ] Add campaign configuration with Business launch defaults EUR 25 / EUR 50 / EUR 100 and configurable thresholds.
- [ ] Add participant-type/ranking-universe configuration so People and Business can never be mixed into one board accidentally.
- [ ] Add payment/support ledger model that can distinguish self-support/top-up from future third-party support.
- [ ] Reserve clean fields/tables for future recipient reward/payout liability without enabling live payouts in P0.
- [ ] Keep gross support, eligible rank credit, reward liability, platform revenue, processor fees, advertising and Games commercial records distinguishable.
- [ ] Store money as integer minor units + currency.
- [ ] Add repeatable database migration(s).
- [ ] Add repository/service layer so route components do not own business logic directly.
- [ ] Implement reusable audit-event writer.
- [ ] Isolate fixture/demo data strictly to development/demo use; never present it as real participation.
- [ ] Add runtime environment/config validation and safe test configuration.
- [ ] Run check/lint/build and commit.

## P0.2 — Authentication and account security

- [ ] Implement sign-up.
- [ ] Implement sign-in and sign-out.
- [ ] Implement secure sessions and session invalidation.
- [ ] Implement verified-email flow with single-use/short-lived tokens.
- [ ] Implement expired/invalid/already-used verification states.
- [ ] Implement password-reset request without account enumeration.
- [ ] Implement password-reset completion and password-changed security event.
- [ ] Add rate limiting to auth-sensitive routes/actions.
- [ ] Add server-side role/authorization helpers.
- [ ] Add audit events for security-sensitive actions.
- [ ] Run check/lint/build and commit.

## P0.3 — Business onboarding, claim and verification

- [ ] Turn `/join` into a real resumable persisted Business application flow.
- [ ] Require authenticated + verified email before business claim/application progresses.
- [ ] Collect legal company data and public display name.
- [ ] Collect official domain + work email.
- [ ] Implement company-domain/work-email verification plus manual-review fallback.
- [ ] Collect primary country and sector.
- [ ] Collect representative attestation.
- [ ] Collect website, description and approved public profile fields.
- [ ] Implement logo/brand-asset submission and approval status.
- [ ] Record acceptance of current terms/disclosures with version/timestamp.
- [ ] Implement draft save/resume.
- [ ] Implement submitted / under review / changes requested / approved / rejected states.
- [ ] Implement reviewer-safe change requests and resubmission.
- [ ] Implement minimum Owner/Admin/Viewer business roles with server-side authorization.
- [ ] Ensure approved business unlocks the correct payment step.
- [ ] Do not implement bespoke identity-document storage unless later explicitly approved.
- [ ] Run check/lint/build and commit.

## P0.4 — Production email system

- [ ] Implement provider-neutral transactional mail service with Resend adapter.
- [ ] Implement persisted email outbox/event model with template version, provider ID, idempotency, retry and delivery state.
- [ ] Implement local/test capture mode that cannot accidentally email arbitrary real users.
- [ ] Implement HTML + plain-text templates for account/security emails.
- [ ] Implement Business application/verification emails.
- [ ] Implement payment/support/ranking emails.
- [ ] Implement support confirmation email.
- [ ] Implement separate newsletter consent model and confirm/welcome templates.
- [ ] Implement working unsubscribe/preferences path affecting marketing only.
- [ ] Implement provider webhook verification + delivered/bounce/complaint/suppression updates.
- [ ] Rate-limit/dedupe ranking movement notifications.
- [ ] Add admin/operator visibility for delivery/failures and safe resend where valid.
- [ ] Add non-secret environment placeholders for transactional sender/reply-to/base URL/enabled flag.
- [ ] Document production Google Workspace setup: primary `petr@origintrophy.com`; aliases `hello@`, `support@`, `billing@`, `legal@`; optional non-public `admin@` alias.
- [ ] Document Resend sending subdomain `mail.origintrophy.com` and production SPF/DKIM/DMARC/domain-verification gate.
- [ ] Run check/lint/build and commit.

## P0.5 — Business payments, support ledger and launch pricing

- [ ] Implement provider-neutral payment adapter; use Stripe test mode first unless unavailable.
- [ ] Calculate applicable configured Business entry tier server-side.
- [ ] Show exact minimum, commercial meaning and sponsored-ranking rule before checkout.
- [ ] Implement server-side checkout creation.
- [ ] Implement payment success/return/cancel routes.
- [ ] Implement verified idempotent provider webhook processing as confirmation source of truth.
- [ ] Persist provider IDs, amount, currency, pricing tier/version, status and audit history.
- [ ] Post confirmed eligible Business entry payment into support ledger only after business rules allow it.
- [ ] Store support source so future `self` vs `third_party` support is explicit.
- [ ] Implement permanent non-ranking Founding Ten badge for first ten confirmed paid businesses.
- [ ] Implement top-up selection and checkout.
- [ ] Show current support + proposed top-up + provisional current-board rank effect before top-up checkout.
- [ ] Apply rank effect only after confirmed eligible support.
- [ ] Implement refund/chargeback states that remove affected rank credit and trigger recalculation.
- [ ] Prove duplicate provider events cannot double-count money.
- [ ] Keep rank support, future recipient rewards, advertising and Games ledgers separate.
- [ ] Do **not** enable recipient payouts in P0.
- [ ] Run check/lint/build and commit.

## P0.6 — Business Sponsored Founding Board and podium

- [ ] Replace fixture ranking with persisted approved Business participants + eligible-support totals.
- [ ] Rank strictly by descending total confirmed eligible promotional support.
- [ ] Scope ranking universe explicitly to `business`.
- [ ] Implement deterministic tie-break: earlier confirmation timestamp for tied total, then stable fallback.
- [ ] Make tie-break/rule configurable and publicly explainable.
- [ ] Build top-three podium from exactly the same canonical ranking data.
- [ ] Show approved logo, business, country, sector, verification and approved support display metric.
- [ ] Add unmistakable sponsored/commercial disclosure.
- [ ] Implement zero-company, one-company, tie and large-board states.
- [ ] Implement business-row/profile navigation.
- [ ] Implement rank-change and podium-change events after committed recalculation.
- [ ] Implement new-#1 and entered/left-top-three event behavior.
- [ ] Ensure refunds/chargebacks cannot leave stale rank credit.
- [ ] Ensure no Person participant can appear in Business rankings.
- [ ] Run check/lint/build and commit.

## P0.7 — Operator/reviewer/admin workspace

- [ ] Application queue and detail.
- [ ] Approve / reject / request changes.
- [ ] Business/domain/work-email verification controls.
- [ ] Business profile + brand asset approval.
- [ ] Public-visibility controls.
- [ ] User/business role inspection and permitted management.
- [ ] Payment/provider/support ledger visibility.
- [ ] Eligible-support and ranking-eligibility visibility.
- [ ] Refund/chargeback visibility.
- [ ] Pricing/cohort/campaign configuration.
- [ ] Founding Ten status inspection.
- [ ] Tie-break/ranking configuration.
- [ ] Email event/failure visibility and safe resend.
- [ ] Marketing consent/suppression visibility.
- [ ] Audit log.
- [ ] Require reason + audit event for dangerous manual overrides.
- [ ] Eliminate ordinary launch workflows that require direct DB editing.
- [ ] Run check/lint/build and commit.

## P0.8 — Advertising inventory

- [ ] Implement configurable placement definitions.
- [ ] Implement availability/date windows.
- [ ] Implement price/config metadata without hard-coding final packages.
- [ ] Implement campaign/participant assignment where relevant.
- [ ] Implement creative approval.
- [ ] Implement destination URL validation.
- [ ] Implement disclosure label.
- [ ] Implement start/end scheduling.
- [ ] Implement impression/click tracking.
- [ ] Associate commercial/payment reference where applicable.
- [ ] Prevent expired/unapproved campaigns from rendering.
- [ ] Prove ad spend does not silently change sponsored rank.
- [ ] Run check/lint/build and commit.

## P0.9 — Public routes and every visible interaction

- [ ] Audit every button, CTA, link, clickable card, icon action, form submit, menu item, footer link, share control and install control.
- [ ] Remove/repair every dead launch-critical control.
- [ ] Make non-interactive elements look non-interactive.
- [ ] Clearly label future People/Games functionality rather than pretending it works.
- [ ] Deepen homepage into a real Business launch entry point with working join, podium, ranking, profile, country/sector, legal/help/contact links.
- [ ] Keep information architecture compatible with future `/business/...` and `/people/...` without forcing a premature route migration.
- [ ] Make `/rankings/promotion` complete and functional.
- [ ] Make `/rankings` truthful until official Games ranking exists.
- [ ] Make business profiles useful, including verification/ranking/support/share context.
- [ ] Make countries useful with participant counts/leaders/filtering and honest empty states.
- [ ] Make sectors useful with participant counts/leaders/filtering and honest empty states.
- [ ] Keep `/games` as premium truthful teaser only; no fake Play/Challenge/Live controls.
- [ ] Add complete loading/empty/success/validation/error/unauthorized/forbidden/not-found/retry states where applicable.
- [ ] Add analytics events for launch-critical actions.
- [ ] Run check/lint/build and commit.

## P0.10 — PWA and mobile

- [ ] Add valid web app manifest.
- [ ] Add standalone mode + brand theme/background.
- [ ] Add OT-branded favicon family.
- [ ] Add 192x192 and 512x512 icons.
- [ ] Add maskable variants.
- [ ] Add Apple touch icon.
- [ ] Verify Android launcher safe zones.
- [ ] Add intentional splash/loading presentation.
- [ ] Add install UX only when installation is actually available.
- [ ] Test navigation and launch-critical flows as installed PWA on mobile.
- [ ] Keep brand assets replaceable until final OT master vector is approved.
- [ ] Run check/lint/build and commit.

## P0.11 — Legal/trust/customer-support surfaces

- [ ] Complete editable Terms page for counsel review.
- [ ] Complete Privacy page.
- [ ] Complete Sponsored/Commercial Disclosure page.
- [ ] Complete Business Pre-season Rules page with exact paid-ranking rule.
- [ ] Complete Refund/Cancellation page placeholder based on current configuration and later legal/accounting review.
- [ ] Complete Verification explanation page.
- [ ] Complete Contact/Support flow + confirmation.
- [ ] Add cookie/analytics disclosure where required.
- [ ] State that sponsored rank is not an independent quality assessment or official Games result.
- [ ] Never claim final legal/trademark clearance before it exists.
- [ ] Run check/lint/build and commit.

## P0.12 — Share cards and analytics

- [ ] Generate share asset/card for new founding business.
- [ ] Generate share asset/card for podium composition/order change.
- [ ] Generate share asset/card for new sponsored #1.
- [ ] Generate share asset/card for country/sector milestone when backed by real data.
- [ ] Do not auto-post externally until credentials/review controls are intentionally enabled.
- [ ] Instrument Business funnel: visit -> join -> account -> verified -> draft -> submitted -> approved -> checkout -> paid -> public listing -> top-up/support -> rank change -> podium change -> share.
- [ ] Track ad impressions/clicks.
- [ ] Keep analytics configurable/privacy-compatible.
- [ ] Run check/lint/build and commit.

## P0.13 — Security, reliability and launch QA

- [ ] Full server-side authorization review.
- [ ] CSRF protection where applicable.
- [ ] Sensitive-write rate limits.
- [ ] Webhook signature verification for payment/email providers.
- [ ] Idempotency tests for payment/email/ranking flows.
- [ ] Upload type/size controls and private handling before asset approval.
- [ ] Verify no secrets/tokens appear in logs or client bundle.
- [ ] Add database backup/restore plan.
- [ ] Add rollback/recovery plan.
- [ ] Add monitoring for payment webhook failures, email failures, stale ranking and application backlog.
- [ ] Accessibility basics.
- [ ] Performance basics.
- [ ] Manual desktop QA.
- [ ] Manual mobile QA.
- [ ] Installed PWA QA.
- [ ] Test anonymous, unverified, applicant, Owner, Admin, Viewer, reviewer/operator roles.
- [ ] Test zero businesses, one business, top three, ties and larger board.
- [ ] Test payment success/cancel/failure/duplicate webhook/refund/chargeback.
- [ ] Test missing/rejected logo.
- [ ] Test expired session/verification/reset tokens and permission denial.
- [ ] Final check/lint/build clean.

## P0.14 — Production cutover

External founder/provider tasks may block only final production enablement, not safe implementation above.

- [ ] Choose production DB provider/runtime.
- [ ] Choose final hosting: current managed deployment or later VPS/friend server.
- [ ] Configure production secret store.
- [ ] Create Google Workspace primary account `petr@origintrophy.com` and aliases `hello@`, `support@`, `billing@`, `legal@`.
- [ ] Create/verify Resend account + `mail.origintrophy.com` DNS/SPF/DKIM/DMARC.
- [ ] Configure separate marketing provider/subdomain when newsletter is enabled.
- [ ] Finish payment-provider onboarding.
- [ ] Confirm VAT/tax/invoicing/refund handling with accountant/legal review.
- [ ] Apply final reviewed legal copy.
- [ ] Production DB migration.
- [ ] Production smoke test.
- [ ] Explicitly enable real Business applications.
- [ ] Explicitly enable live Business payments only after approval.
- [ ] Onboard first real Business participant with monitoring.

---

# P1 — People + shared support/reward economy

Do not start this phase at the expense of incomplete Business P0.

## P1.1 People onboarding and identity

- [ ] Build Person profile flow on canonical participant model.
- [ ] Support ordinary individuals, creators, musicians, athletes and public figures.
- [ ] Implement profile ownership verification.
- [ ] Implement authorized-representative path for public figures where appropriate.
- [ ] Implement approved portrait/avatar handling and publicity-rights controls.
- [ ] Add country/category selection.
- [ ] Add feature flags and age/jurisdiction eligibility.
- [ ] Do not present unclaimed public figures as active/endorsing participants.

## P1.2 People sponsored rankings

- [ ] Add People Global ranking.
- [ ] Add People Country ranking.
- [ ] Add People Category ranking.
- [ ] Reuse exact canonical support/tie-break engine but scope universe to `person`.
- [ ] Ensure People and Business can never appear in the same ranking.
- [ ] Add People podium/history/highest-rank/rivalry UX.
- [ ] Keep paid position clearly disclosed as sponsored/promotional visibility, not objective fame/talent/human worth.

## P1.3 Third-party supporter flow for People and Business

- [ ] Allow supporter to choose an eligible Person or Business participant.
- [ ] Show gross support amount, ranking rule, recipient-reward disclosure and refund terms before payment.
- [ ] Persist supporter, recipient, source type, gross amount and eligible rank credit separately.
- [ ] Add supporter receipts/history where appropriate.
- [ ] Add notifications/share loops after confirmed support.
- [ ] Add anti-self-dealing and linked-account/payment-risk hooks.

## P1.4 Configurable recipient rewards and payouts

- [ ] Implement reward-share configuration; **50% is a starting hypothesis, not a hard-coded value**.
- [ ] Keep gross payment, rank credit, recipient reward, platform revenue, processor fee, reserve and refund amounts separately auditable.
- [ ] Add Stripe Connect or equivalent provider adapter.
- [ ] Implement Person KYC / Business KYB where required.
- [ ] Implement payout-account onboarding and eligibility state.
- [ ] Implement settlement/hold periods.
- [ ] Implement reserve rules.
- [ ] Implement recipient earnings dashboard and payout history.
- [ ] Implement payout/reversal/refund/chargeback reconciliation.
- [ ] Ensure refund/chargeback reduces rank credit and payout/reward liability consistently.
- [ ] Implement provider webhook verification and idempotency.
- [ ] Add payout/fraud/admin monitoring.
- [ ] Complete jurisdiction-specific legal/tax/reporting review before enabling live payouts.
- [ ] Do not implement an internal stored-value wallet as a shortcut.

---

# P2 — Origin Games

Games are included in the product vision but intentionally deferred until sponsored-ranking/support foundations are stable.

- [ ] Define first real discipline instead of building many games at once.
- [ ] Support People and/or Business participants through a separate Games identity boundary.
- [ ] Implement verified challenge/match lifecycle.
- [ ] Add captain/player/team roles where relevant.
- [ ] Add scheduling and challenge expiry.
- [ ] Add roster lock where relevant.
- [ ] Add immutable results and confirmations.
- [ ] Add disputes/moderation.
- [ ] Add separate Games rating/standings.
- [ ] Prove sponsored support cannot change a Games result/rating/Trophy winner.
- [ ] Add sponsorship/production records separately from result data.
- [ ] No betting/wager/stake framing.
- [ ] Potential disciplines: chess, knowledge battles, original tactical games, employee/team challenges, AI-agent battles and selected hybrid formats.

---

# P3 — Story/media/growth

- [ ] Richer People/Business share-story system.
- [ ] Country/category rivalry campaigns.
- [ ] Cinematic visual bible.
- [ ] Provider-agnostic AI-video pipeline.
- [ ] Hero film + teaser/vertical formats.
- [ ] Reviewed external social automation.
- [ ] Premium sponsor packages.

# P4 — Later platform expansion

- [ ] Native iOS/Android apps when Games/push/device integration justify them.
- [ ] Physical Origin Trophy.
- [ ] NFC/QR verification.
- [ ] Annual champion certificates.
- [ ] Hall of Fame.

---

## Open founder/external decisions — do not hard-code

- Final OT master logo/vector.
- Final payment-provider approval.
- Platform payout/Connect provider approval.
- Final hosting and production DB provider.
- Exact Business standard pricing after launch experiment.
- People onboarding/pricing model.
- Exact public support display metric/amount.
- Whether support/top-ups remain uncapped.
- Recipient reward percentage; 50% is only a hypothesis.
- Payout settlement/hold/reserve policy.
- Final ad packages/prices.
- Currencies beyond EUR.
- VAT/tax/invoice/refund details.
- People payout/tax/reporting obligations by jurisdiction.
- Eligible/prohibited participant categories.
- People minimum age/consent rules.
- KYC/KYB provider + thresholds.
- Final counsel-approved legal copy/trademark path.
- Exact Origin Games launch date/first discipline.
- Physical Trophy design.

## Resume point

When a Codex run stops because of a usage/context limit, update this section with:

- last completed task;
- current branch/commit if relevant;
- exact next unchecked task;
- blockers requiring founder/provider action.

Current resume point: **P0.0 final stale-reference/company-only architecture audit, then P0.1 persistence + participant abstraction.**
