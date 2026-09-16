# Origin Trophy — Execution Queue

Last updated: 2026-09-15

**Source of truth:** `docs/MASTER_PLAN.md`.

Codex must work **top to bottom**. Do not skip to visual polish, Games, AI video, native apps or hosting migration while a launch-critical item above remains incomplete.

A checked task means the behavior is implemented end-to-end, persisted where required, tested, and `npm run check`, `npm run lint`, and `npm run build` pass.

---

## P0.0 — Repository/spec cleanup

- [x] Create `docs/MASTER_PLAN.md` as the single authoritative product/architecture/launch specification.
- [x] Remove superseded/conflicting product docs from the active working tree after their requirements are consolidated into the master plan.
- [x] Update README and AGENTS so contributors read only `docs/MASTER_PLAN.md` and this queue as active product guidance.
- [x] Close/supersede old GitHub implementation issues that point at retired specs and keep one current master implementation issue (#6 is the sole open implementation issue).
- [x] Search active Markdown for stale references to retired docs; reconcile current implementation facts and archive obsolete checkpoints in Git history.

## P0.1 — Persistence and configuration foundation

- [x] Replace empty `db/schema.ts` with real Drizzle schema for identity, companies, memberships, applications, verification, brand assets, campaign config, payments, eligible support, ranking events, advertising, email outbox/consent, and audit events.
- [x] Add repeatable database migration(s).
- [x] Add repository/service layer so route components do not own business logic directly.
- [x] Implement campaign/pricing configuration with default EUR 25 / EUR 50 / EUR 100 launch tiers and configurable thresholds.
- [x] Store money as integer minor units + currency.
- [x] Implement reusable audit-event writer.
- [ ] Isolate fixture/demo data strictly to development/demo use; never present it as real production participation.
- [x] Add runtime environment/config validation and a safe test configuration.
- [ ] Run check/lint/build and commit.

## P0.2 — Authentication and account security

- [ ] Implement sign-up.
- [ ] Implement sign-in and sign-out.
- [ ] Implement secure sessions and session invalidation.
- [ ] Implement verified-email flow with single-use/short-lived token behavior.
- [ ] Implement expired/invalid/already-used verification states.
- [ ] Implement password-reset request without account enumeration.
- [ ] Implement password-reset completion and password-changed security event.
- [ ] Add rate limiting to auth-sensitive routes/actions.
- [ ] Add server-side role/authorization helpers.
- [ ] Add audit events for security-sensitive actions.
- [ ] Run check/lint/build and commit.

## P0.3 — Company onboarding, claim and verification

- [ ] Turn `/join` into a real resumable persisted application flow.
- [ ] Require authenticated + verified email before company claim/application progresses.
- [ ] Collect legal company data and public display name.
- [ ] Collect official domain + work email.
- [ ] Implement company-domain/work-email verification path plus manual-review fallback.
- [ ] Collect primary country and sector.
- [ ] Collect representative attestation.
- [ ] Collect website, description and approved public profile fields.
- [ ] Implement logo/brand-asset submission and approval status.
- [ ] Record acceptance of current terms/disclosures with version/timestamp.
- [ ] Implement draft save/resume.
- [ ] Implement submitted / under review / changes requested / approved / rejected states.
- [ ] Implement reviewer-safe change requests and resubmission.
- [ ] Implement minimum Owner/Admin/Viewer company roles with server-side authorization.
- [ ] Ensure approved company unlocks the correct payment step.
- [ ] Run check/lint/build and commit.

## P0.4 — Production email system

- [ ] Implement provider-neutral transactional mail service with Resend adapter.
- [ ] Implement persisted email outbox/event model with template version, provider ID, idempotency, retry and delivery state.
- [x] Implement local/test capture mode that cannot accidentally email arbitrary real users (.test recipients, explicit sink, zero transport calls; production rejects capture).
- [ ] Implement HTML + plain-text templates for all v1 account/security emails.
- [ ] Implement all v1 company/application emails.
- [ ] Implement all v1 payment/ranking emails.
- [ ] Implement support confirmation email.
- [ ] Implement separate newsletter consent model and confirm/welcome templates.
- [ ] Implement working unsubscribe/preferences path that affects marketing only.
- [ ] Implement provider webhook verification + delivered/bounce/complaint/suppression updates.
- [ ] Rate-limit/dedupe ranking movement notifications.
- [ ] Add admin/operator visibility for email delivery/failures and safe resend where valid.
- [x] Add non-secret environment placeholders for transactional sender/reply-to/base URL/enabled flag, strict validation and read-only email:check command.
- [x] Document production DNS gate: provider domain verification, SPF, DKIM, DMARC, exact Workspace setup workflow and provider-issued-value worksheet in MASTER_PLAN Phase 4.
- [x] Centralize founder-approved office mailbox + hello/support/billing/legal destinations, branded transactional sender and gated contact helper; separate disabled marketing configuration.
- [ ] Run check/lint/build and commit.

## P0.5 — Payments, pricing tiers and eligible-support ledger

- [ ] Implement provider-neutral payment adapter; use Stripe test mode first unless unavailable.
- [ ] Calculate applicable configured entry tier server-side.
- [ ] Show exact minimum, commercial meaning and sponsored-ranking rule before checkout.
- [ ] Implement server-side checkout creation.
- [ ] Implement payment success/return/cancel routes.
- [ ] Implement verified idempotent provider webhook processing as confirmation source of truth.
- [ ] Persist provider IDs, amount, currency, pricing tier/version, status and audit history.
- [ ] Post confirmed eligible entry payment into eligible-support ledger only after business rules allow it.
- [ ] Implement permanent non-ranking Founding Ten badge for first ten confirmed paid companies.
- [ ] Implement top-up selection and checkout.
- [ ] Show current support + proposed top-up + provisional current-board rank effect before top-up checkout.
- [ ] Apply rank effect only after confirmed eligible top-up.
- [ ] Implement refund/chargeback states that remove affected eligible support and trigger rank recalculation.
- [ ] Prove duplicate provider events cannot double-count money.
- [ ] Keep ranking-support, advertising and future Games commercial records distinguishable.
- [ ] Run check/lint/build and commit.

## P0.6 — Sponsored Founding Board and podium

- [ ] Replace fixture ranking with real persisted approved companies + eligible-support totals.
- [ ] Rank strictly by descending total confirmed eligible promotional support.
- [ ] Implement deterministic tie-break: earlier confirmation timestamp for tied total, then stable fallback.
- [ ] Make tie-break/rule configurable and publicly explainable.
- [ ] Build top-three podium from exactly the same canonical ranking data.
- [ ] Show approved logo, company, country, sector, verification and support display metric.
- [ ] Add unmistakable sponsored/commercial disclosure.
- [ ] Implement zero-company, one-company, tie and large-board states.
- [ ] Implement company-row/profile navigation.
- [ ] Implement rank-change and podium-change event generation after committed recalculation.
- [ ] Implement new-#1 and entered/left-top-three event behavior.
- [ ] Ensure refunds/chargebacks cannot leave stale rank credit.
- [ ] Run check/lint/build and commit.

## P0.7 — Operator/reviewer/admin workspace

- [ ] Application queue and detail.
- [ ] Approve / reject / request changes.
- [ ] Company/domain/work-email verification controls.
- [ ] Company profile + brand asset approval.
- [ ] Company public-visibility controls.
- [ ] User/company role inspection and permitted management.
- [ ] Payment/provider ledger visibility.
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
- [ ] Implement campaign/company assignment.
- [ ] Implement creative approval.
- [ ] Implement destination URL validation.
- [ ] Implement disclosure label.
- [ ] Implement start/end scheduling.
- [ ] Implement impression/click tracking.
- [ ] Associate commercial/payment reference where applicable.
- [ ] Prevent expired/unapproved campaigns from rendering.
- [ ] Prove ad spend does not silently change Sponsored Founding Board rank.
- [ ] Run check/lint/build and commit.

## P0.9 — Public routes and every visible interaction

- [ ] Perform runtime + code audit of every button, CTA, link, clickable card, icon action, form submit, menu item, footer link, share control and install control.
- [ ] Remove/repair every dead launch-critical control.
- [ ] Make non-interactive elements look non-interactive.
- [ ] Clearly label future functionality rather than pretending it works.
- [ ] Deepen homepage into a real product entry point with working join, podium, ranking, profile, country/sector, legal/help/contact links.
- [ ] Make `/rankings/promotion` complete and functional.
- [ ] Make `/rankings` a truthful ranking hub until official competitive Games ranking exists.
- [ ] Make company profiles deep and useful, including verification/ranking/support/share context.
- [ ] Make countries useful with participant counts, leaders, click-through/filter and honest empty states.
- [ ] Make sectors useful with participant counts, leaders, click-through/filter and honest empty states.
- [ ] Keep `/games` as a premium truthful teaser only; no fake Play/Challenge/Live controls.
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
- [ ] Verify safe zones for Android round/squircle launchers.
- [ ] Add intentional splash/loading presentation.
- [ ] Add install UX only when installation is actually available.
- [ ] Test navigation and launch-critical flows as installed PWA on mobile.
- [ ] Keep brand asset replaceable until final OT master vector is approved.
- [ ] Run check/lint/build and commit.

## P0.11 — Legal/trust/customer-support surfaces

- [ ] Complete editable Terms page for later counsel review.
- [ ] Complete Privacy page.
- [ ] Complete Sponsored/Commercial Disclosure page.
- [ ] Complete Pre-season Rules page with exact current paid-ranking rule.
- [ ] Complete Refund/Cancellation page placeholder based on current configuration and later legal/accounting review.
- [ ] Complete Verification explanation page.
- [ ] Complete Contact/Support flow + confirmation.
- [ ] Add cookie/analytics disclosure where required by final analytics implementation.
- [ ] Never claim final legal/trademark clearance before it exists.
- [ ] Run check/lint/build and commit.

## P0.12 — Share cards and analytics

- [ ] Generate share asset/card for new founding company.
- [ ] Generate share asset/card for podium composition/order change.
- [ ] Generate share asset/card for new sponsored #1.
- [ ] Generate share asset/card for country/sector milestone when backed by real data.
- [ ] Do not auto-post externally until credentials/review controls are intentionally enabled.
- [ ] Instrument funnel: visit -> join -> account -> verified -> draft -> submitted -> approved -> checkout -> paid -> public listing -> top-up -> rank change -> podium change -> share.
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
- [ ] Test zero companies, one company, top three, ties and larger board.
- [ ] Test payment success/cancel/failure/duplicate webhook/refund/chargeback.
- [ ] Test missing/rejected logo.
- [ ] Test expired session/verification/reset tokens and permission denial.
- [ ] Final check/lint/build clean.

## P0.14 — Production cutover

External founder/provider tasks may block only this final phase, not safe implementation above.

- [ ] Choose production DB provider/runtime.
- [ ] Choose final hosting: current managed deployment or later VPS/friend server.
- [ ] Configure production secret store.
- [ ] Create/verify Resend account + `mail.origintrophy.com` DNS/SPF/DKIM/DMARC.
- [x] Create Google Workspace Business Starter tenant and primary user `office@origintrophy.com`; add `hello@`, `support@`, `billing@`, `legal@` as aliases to the same licensed user.
- [ ] Founder: enter Google-issued DNS at authoritative host, enable DKIM and validate SPF/DMARC; smoke-test inbound/reply for primary and every alias before COMPANY_EMAIL_READY=true.
- [ ] Configure separate marketing provider/subdomain when newsletter is enabled.
- [ ] Finish payment-provider onboarding.
- [ ] Confirm VAT/tax/invoicing/refund handling with accountant/legal review.
- [ ] Apply final reviewed legal copy.
- [ ] Production DB migration.
- [ ] Production smoke test.
- [ ] Explicitly enable real applications.
- [ ] Explicitly enable live payments only after approval.
- [ ] Onboard first real company with monitoring.

---

## P1 — After trustworthy pre-season launch

- [ ] Passkeys/WebAuthn for privileged accounts.
- [ ] Stronger DNS/company-domain verification.
- [ ] KYB/KYC provider integration where risk/value requires it.
- [ ] Two-person approval for high-risk/high-value operations if needed.
- [ ] Richer monitoring/alerting and operations tooling.
- [ ] More sophisticated campaign/advertising packages.

## P2 — Origin Games

- [ ] Verified company challenge lifecycle.
- [ ] Captain/player roles and roster lock.
- [ ] Scheduling and challenge expiry.
- [ ] First real game discipline.
- [ ] Immutable results and confirmations.
- [ ] Disputes/moderation.
- [ ] Separate Games rating/standings.
- [ ] Match/challenge sponsorship that never becomes a wager.

## P3 — Story/media/growth

- [ ] Cinematic story visual bible.
- [ ] Provider-agnostic AI-video pipeline.
- [ ] Hero film + teaser/vertical formats.
- [ ] Reviewed external social automation.

## P4 — Later platform expansion

- [ ] Native iOS/Android apps when Games/push/device integration justify them.
- [ ] Physical Origin Trophy.
- [ ] NFC/QR verification.
- [ ] Annual champion certificates.
- [ ] Hall of Fame.

---

## Open founder/external decisions — do not hard-code

- Final OT master logo/vector.
- Final payment-provider approval.
- Final hosting and production DB provider.
- Standard price after 25/50/100 experiment.
- Exact public support display metric/amount.
- Whether top-ups remain uncapped.
- Final ad packages/prices.
- Currencies beyond EUR.
- VAT/tax/invoice/refund details.
- Eligible/prohibited company categories.
- KYB/KYC provider + thresholds.
- Final counsel-approved legal copy/trademark path.
- Exact Origin Games launch date/first game.
- Physical Trophy design.

## Resume point

When a Codex run stops because of a usage/context limit, update this section with:

- last completed task;
- current branch/commit if relevant;
- exact next unchecked task;
- blockers requiring founder/provider action.

### Saved state — 2026-09-15, master issue #6

Branch: `codex/preseason-p0`. Merged origin/main through 9cddbf1, retaining previously tested application/map/localization work and adopting the new MASTER_PLAN/TASKS authority. Retired old competing docs/checkpoints; their history is recoverable in Git.

Current requested slice: repository-side Google Workspace/email setup. Config and adapter now enforce explicit enabled flag, production sender domain, approved reply destinations, trusted origin and separate disabled marketing. Capture is memory-only, .test-only and never calls transport. No real mail sent; no Google tenant/user/aliases created; no DNS, billing, production secret or public-site changes in this repository-focused run.

Validation: 23/23 tests, TypeScript check, ESLint, production build and email:check passed. .env remains ignored with matching non-secret placeholder keys. Sites build helper hit the known Windows npm-resolution issue; the existing npm run build succeeded. Repository-side scope requires no new public deployment; current production remains unchanged.

Public site remains version 5 (source 05914fea7634cae3bfbc5dcc2529927610f38cf5, deployment appgdep_6aa9330432808191b495a078bc83d06e, succeeded 2026-09-15 11:59:32 UTC). Current changes do not activate registration, payment or outbound mail.

Foundations retained: 17 tables/migrations 0000–0002, internal company workflow, test Stripe inbox/adapter, persisted public reads, 20 locales, map/intro, PWA assets and share SVG. Do not mark full launch flows complete based on these foundations.

Exact next work: finish P0.0 issue reconciliation if required, then P0.1 gap audit against existing schema/repositories (do not recreate them). For P0.4 continue persisted outbox with immutable intent, leases/idempotency/retry/suppression, versioned templates and verified delivery webhook. Config/sender transport is not end-to-end transactional email; no public caller exists. Connect contactDestination to future contact/support surfaces only after human mailbox validation.

External gate: founder completes MASTER_PLAN Phase 4 Workspace/Resend account + issued-DNS setup and authorized smoke tests; application identity provider integration remains distinct. Never request passwords in chat. No provider secret is available here.

Workspace progress 2026-09-16: Business Starter is active for `office@origintrophy.com`; Admin Console shows one active licensed super-admin. The four approved aliases were saved successfully. Google issued a root TXT ownership code, but it is not recorded in the repository and remains pending in Namecheap because the browser session is logged out. Root Gmail MX/SPF/DKIM/DMARC and inbound/reply smoke tests remain incomplete; therefore `COMPANY_EMAIL_READY` must remain false.
