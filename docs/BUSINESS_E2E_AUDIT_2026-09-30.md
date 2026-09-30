# Business end-to-end and customer-mail audit — 2026-09-30

Status: implementation audit, not independent acceptance or permission to launch.
Requested scope: backend, complete user journeys and customer communications; no design changes.

## Snapshot and evidence

Accepted local main and fetched origin/main: `fe46b65d0dae16f7e53a6ad00eb3d7d5fe1cbbbd`.
GitHub checked on 2026-09-30, including the issue #6 resume point, open PR
heads and actual CI results. Main was safely fast-forward checked. Existing
`.claude/` and other worktrees were preserved.

Sources: current MASTER_PLAN, TASKS, AGENTS, AI_REVIEW_PROTOCOL, README,
application/auth/payment/board/mail services and routes, deployment
configuration, email tests, and the changes named below.
The explicit September 23 People-at-launch decision in MASTER_PLAN §4
supersedes its older deferred-onboarding paragraph. This audit prioritizes the
Business journey; a complete two-universe launch also requires the unfinished
P0.3P safeguards and flows. It does not change that decision.

Baseline actually executed against accepted main:

| Command | Result |
| --- | --- |
| `npm test` | PASS: 545 tests, 0 failed, 0 skipped |
| `npm run check` | PASS |
| `npm run lint` | PASS: 0 errors; 3 existing unused-variable warnings in auth tests |
| `npm run build` | PASS; existing vinext route-classification advisory |

These are automated baseline results, not proof of a live paid onboarding.
This audit made no provider/DNS changes, sent no customer email, charged no
payment and made no production deployment. The current deployed application
SHA and all live journeys were not independently reverified in this audit.

## Conclusion

Business P0 is not yet end-to-end. Accepted main has working account services,
HTTP boundaries, persistent Business onboarding, a substantial mail pipeline
and tested financial foundations. The customer cannot yet complete approval,
checkout, confirmed canonical support and public ranking through ordinary
operator/customer screens.

A large part of the recent work is in unmerged PRs. A translated renderer,
an outbox table or a green branch CI is not an accepted, wired customer journey.
Prioritize repairing and reviewing this work before creating parallel copies.

## Findings by severity

Severity here describes launch impact, not an allegation that an unfinished
feature already handles live money incorrectly.

### P1 — blocks the intended complete journey or integration

**E2E-01 — final Business approval is not exposed as an operational journey.**
Main has review queue/start/change-request and brand-review endpoints, plus
revision/authorization guards in the service. It has no final approve/reject
HTTP boundary and no complete reviewer workspace.
`CompanyWorkflow.transition()` supports those final decisions internally;
that does not provide the operator with a usable workflow.
PR #54 adds platform-role/guest/TOTP foundations, but its `app/admin/page.tsx`
explicitly says the administration surface is empty.

Failure mode: a submitted company cannot reach approved status through the
normal site and then continue without programmatic intervention.
Close with narrowly reviewed final-decision endpoints and an operator flow,
including required checks, conflict/forbidden states and audit. Do not solve
this by exposing a generic state setter or requiring ordinary DB edits.

**E2E-02 — checkout and payment-to-ledger reconciliation are missing.**
`lib/business/payment-step.ts` explicitly exports
`PAYMENT_CHECKOUT_AVAILABLE=false` and the gaps
`checkout_not_implemented` / `payment_terms_not_recorded`.
`createTestCheckout()` exists as a helper in
`lib/preseason/stripe-test.ts`, but there is no application route calling it.
The verified Stripe-test webhook records an event in `webhook_inbox` as
pending; no payment-inbox reconciliation worker was found in app/lib/workers.
Only the mail worker is wired.

Failure mode: approval unlocks a read-only readiness view, not payment.
A recorded webhook is not a confirmed order, eligible ledger posting or rank.
P0.5 must connect server-calculated/versioned pricing, immutable participant
order evidence, checkout, return/cancel/processing states, verified provider
state, idempotent confirmation, ledger posting, top-ups and reversals.
The older company-specific checkout helper must use the canonical participant
architecture when integrated; do not create a parallel Person payment model.
Payment/refund/cancellation terms must exist before enabling charges.

**E2E-03 — public ranking still reads the older payment projection.**
`PreseasonRepository.board()` reads companies, payment_orders and
payment_events; it does not read support_records or commercial_ledger_entries.
`calculateBoard()` filters company verification/ranking_eligible and uses
eligible order/payment totals. Canonical participant publication/lifecycle/
moderation facts are not part of this public query.

Failure mode: the financial foundation and the public board are separate
paths. A canonical credit or participant-state change is not automatically
reflected by this query. P0.6 must establish one authoritative eligibility/
ranking projection and prove refunds, stale events, ties, participant
exclusion and podium use the same committed data.
This is an integration gap; the accepted P0.1 credit-ceiling guards remain.

The public runtime also selects `mode:"live"` explicitly, while the existing
Stripe adapter accepts only test credentials/events. A real test payment
must not be expected to appear on the live public board. Build an isolated
persisted test journey in preview; retain strict test/live separation.

**MAIL-01 — the new localized/welcome-mail integration fails actual CI.**
PR #79 HEAD `3b5beb469d0de49adecca852340d231afd61a83e`:
[run 36732177252](https://github.com/Petrkostal63/origin-trophy/actions/runs/36732177252).
Result: 580 tests, 550 passed, 30 failed. This pipeline failed at tests;
a complete passing check/lint/build run for this HEAD is not established.

The exact source still references undefined `FOOTER[locale]` at
`lib/email/templates.ts:307` inside `renderHtml()`, while text rendering
uses `mailCommon[locale].footer`. Failed tests include account welcome,
application mail and auth delivery; multiple failures report
`FOOTER is not defined`.

Failure mode: message rendering throws before provider acceptance. The
outbox records another failed attempt, rather than delivering the email.
Fix the renderer in that implementation branch, rerun the whole suite and
gates, and investigate any residual failures. This audit did not modify or
accept PR #79.

**MAIL-02 — catalog, locale persistence and triggers are split across PR lines.**
PR #71 / #73 add the larger template catalog/localizations from main.
PR #76 / #79 branch from #75's stacked UI/content line and modify the older
renderer, auth services, account/outbox schema and workers.
These are overlapping implementations, not four independent merge buttons.

Failure mode: merging without reconciliation can drop templates, disagree on
IDs (`account_verified_welcome` versus `account_welcome`), regress locale
snapshots or duplicate schema/outbox work.
Choose one consolidated implementation through narrow reviewable integration
slices; test the combination, not only each branch in isolation.
Account/auth edits also overlap the pending #53/#54 fixes. Migration changes
in #54 and #79 must be tested together on a pre-existing database and from
empty state; a successful isolated migration does not prove combined safety.

**MAIL-03 — welcome/security confirmation is not wired on main.**
Main has eight renderable IDs in English/Czech. Auth delivery only handles
verification/reset/work-email tokens. `security_password_changed` has a
template but no sending trigger on main. There is no verified-account welcome
template/projector on main. Work-email success and brand decision receipts are
also missing.

PR #79 proposes the committed-event account-mail projector, including welcome
and password-change/reset-completion notices, but its CI is red.
Close by proving committed security/account events create exactly one durable,
localized intent, and retries, suppression and disabled-account behavior work.
Generic email confirmation must continue to confer no Business-domain rights.

**MAIL-04 — “all customer messages translated” is not yet true.**
Main supports mail rendering in en/cs, with default English in worker-created
senders and no persisted recipient-locale snapshot.
PR #73's catalog declares 16 launch-critical templates across all 20 product
locales, but the seven ranking/contact/newsletter templates explicitly retain
English fallback. PR #79's locale persistence does not by itself integrate
that entire 23-template catalog.

Close against the matrix below: actual rendered subject, HTML, text, actions
and footer in each language, durable locale/version selection and connected
triggers. Template tests establish rendering, not linguistic quality; review
customer wording separately, especially security and payment instructions.

**SEC-01 — known-account sign-in rejection has additional awaited work.**
On main, `AccountService.signIn()` writes a rejection audit for a known
credential before returning; unknown credentials do not take that write path.
Issue #6 already records the timing finding. PR #53 HEAD
`4fcab4ba362599eec1147169bd6569a5a314631c` proposes equal-work rejection.

Failure mode: response timing can reveal account existence. Independently
review the fix and integration; green CI alone is not acceptance. Keep the
accepted reset request/worker split, stale-request handling and atomic
disabled-account/token guards intact.

### P2 — required reliability/completeness follow-ups

**OPS-01 — mail failures lose their diagnostic category.**
Auth/application outboxes record attempt counts and error timestamps, but
discard the redacted delivery cause. Issue #6 already reports this.
Add safe error-code visibility/metrics and operator inspection/retry tools.
Never persist/log provider response bodies, credentials or token links.

**OPS-02 — operator tools are incomplete even with PR #54.**
Final review, eligibility/publication controls, payment/ledger/refund
inspection, delivery failures and safe resend are not a complete admin
workspace. PR #54's role gate is a foundation, not implementation of P0.7.
Protect every mutation independently server-side; dangerous overrides need
a reason and audit. Keep the no-order `operator_migration` exception restricted
to controlled operator tooling.

**MAIL-05 — contact, marketing and ranking notification pipelines are absent.**
No customer contact/subscription/unsubscribe routes were found on main.
No committed ranking-event-to-mail pipeline is wired.
Complete persisted contact receipt and marketing consent/confirmation/
unsubscribe separately. Marketing opt-out must not disable service/security
mail. Ranking events need replay-safe dedupe, preferences and rate limiting.

**QA-01 — there is no demonstrated whole commercial E2E scenario.**
The 545 tests cover important domain/HTTP/migration/outbox failure cases; they
do not prove a customer can finish checkout and ranking without DB edits.
Add one isolated preview/browser journey with actual persisted records,
reviewer approval, Stripe test payment, webhook retries, top-up, partial refund,
reinstatement and account recovery. Assert resulting canonical ledger and
visible ranking. Never put test participation onto the live public board.

**DOC-01 — execution/deployment state is stale in several places.**
P0.3/P0.4 checklists retain unchecked items that have implemented slices.
PR #55 HEAD `c2b8386fcdda9f9412ee57678ff56f4d0a2581e0` already reconciles
part of this; review it rather than duplicate its checklist patch.
Older TASKS resume points/EMAIL sections contradict later accepted mail proof.
Use the current MASTER_PLAN mailbox `office@origintrophy.com`; TASKS documents
the later tested aliases. Do not restore the obsolete `petr@` assumption.

### External/readiness gates — do not invent approval

- Current committed preview config enables mail and uses its own D1 database;
  committed production config leaves mail off.
- docs/EMAIL.md records a real September 29 reset/inbox/token-replay/session-
  revocation and permanent-bounce/suppression journey. This audit did not
  repeat that live test. Business work-email and transient-bounce live proof
  remain explicitly incomplete in that document.
- Payment terms and final legal/customer-support texts remain the appropriate
  founder/legal scope. This audit does not draft new economic/refund rules.
- Production release also needs rollback/backup/restore and monitoring evidence,
  final permission checks, desktop/mobile/PWA QA and the P0.14 deployment gates.
- People launch requires separate person onboarding, 18+ safeguards, moderation,
  identity/impersonation handling, payment evidence and its own board under
  P0.3P. No live payouts or third-party reward economy are enabled by this audit.

## Customer communication inventory

“Wired” below means a trigger/outbox/worker exists on accepted main, not that
each template has independently demonstrated live inbox delivery.
PR #71/#73 supply renderer/catalog work; rows without a trigger are not
complete. All IDs below use #71/#73's proposed catalog terminology.

| Message | Trigger on main | Localization / outstanding work |
| --- | --- | --- |
| email_verification | Yes: async request, sealed auth outbox | main en/cs; default en; #73 proposes 20 |
| account_verified_welcome | No | #73 proposes 20; #79 projector currently fails CI and uses account_welcome |
| password_reset | Yes: async request, sealed auth outbox | main en/cs; #73 proposes 20 |
| security_password_changed | No sender trigger | main en/cs renderer; #73 proposes 20; #79 projector fails CI |
| work_email_verification | Yes: async Business claim, sealed auth outbox | main en/cs; #73 proposes 20; live Business journey still open |
| work_email_verified | No | #73 proposes 20; connect committed work-domain event |
| application_received | Yes: committed application event projector | main en/cs; #73 proposes 20 |
| application_changes_requested | Yes: committed review event projector | main en/cs; #73 proposes 20 |
| application_approved | Projector yes; final approval screen/route missing | main en/cs; #73 proposes 20 |
| application_rejected | Projector yes; final rejection screen/route missing | main en/cs; #73 proposes 20 |
| brand_asset_approved | No mail trigger | #73 proposes 20; connect brand decision |
| brand_asset_rejected | No mail trigger | #73 proposes 20; customer-safe decision reason |
| payment_confirmed | No payment integration/trigger | #73 proposes 20; P0.5 committed confirmation |
| payment_failed | No payment integration/trigger | #73 proposes 20; not merely cancel/back navigation |
| payment_refunded | No payment integration/trigger | #73 proposes 20; canonical confirmed reversal |
| support_topup_confirmed | No checkout/trigger | #73 proposes 20; P0.5 |
| ranking_overtaken | No event/trigger | #73 English fallback; translate remaining languages, P0.6 |
| ranking_entered_top_three | No event/trigger | #73 English fallback; P0.6 |
| ranking_new_number_one | No event/trigger | #73 English fallback; P0.6 |
| ranking_left_top_three | No event/trigger | #73 English fallback; P0.6 |
| support_request_received | No persisted contact journey | #73 English fallback; P0.4/P0.11 |
| newsletter_confirmation | No complete opt-in journey | #73 English fallback; separate consent/single-use confirmation |
| newsletter_welcome | No complete confirmed subscription journey | #73 English fallback; working unsubscribe required |

All product locales: en, cs, de, fr, es, pt, it, pl, uk, ru, ar, hi, bn, zh,
ja, ko, id, tr, vi, nl. Arabic HTML must preserve RTL; action destinations must
use the configured trusted app origin. Customer-specific tokens stay in the
accepted encrypted transport envelope, never ordinary audit JSON or logs.

## Execution order after this audit

1. Repair #79's renderer failure on its existing branch and rerun its own
   targeted/full/check/lint/build gates; post independent review findings.
   Reconcile #76 versus #79 before accepting either overlapping migration.
2. Independently review #53, #54 and #55, then safely integrate accepted
   narrow slices. Reconcile the catalog/localization work (#71/#73) with
   account-locale/outbox/projector work; keep exact-HEAD review and real CI.
3. Finish the highest incomplete Business onboarding step: guarded final
   reviewer decisions with usable operator actions, no ordinary DB editing.
4. Finish P0.4's actual welcome/security/domain/brand delivery and customer
   language snapshots, translation gaps, diagnostic visibility and contact
   receipt. Test replay, outage/retry and suppression across all message types.
5. Implement P0.5 in narrow reviewed test-mode slices; only then connect the
   canonical P0.6 ranking/events and financial emails.
6. Prove the complete isolated preview journey and review release gates.
   Treat P0.3P as separate required launch scope under the current decision.

Do not reopen finished account/token/ledger foundations from scratch, merge
red CI, bundle all pending branches into a giant PR, treat fixtures as activity,
enable live payouts, or start another design experiment to disguise these gaps.

## Resume point

Audit branch: `codex/business-e2e-audit`, based on the accepted main SHA above.
This branch changes documentation only and does not independently approve any
implementation PR. No P0 completion checkbox is changed. Preserve pending
design work; the founder has redirected current effort to internals.

Exact next technical action: repair the undefined HTML footer in PR #79,
then rerun its complete gates and reconcile the competing mail implementation
lines before extending critical auth/mail schema. No new founder decision is
needed for that correction.

