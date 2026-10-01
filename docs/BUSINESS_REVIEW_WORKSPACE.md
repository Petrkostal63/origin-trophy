# Business review workspace — narrow approval slice

Branch: codex/business-final-review
Accepted base: fe46b65d0dae16f7e53a6ad00eb3d7d5fe1cbbbd (main).
Scope: MASTER_PLAN Business application review/final decision and TASKS P0.3/P0.7.
Implementation is pending independent review. No P0.3/P0.7 block is marked complete.

## Operator journey

An enabled, generically email-verified session with the existing platform
`reviewer` role and the existing work-email identity proof gets a Business review
link on /account and may open /review. Ordinary signed-in users receive 404 at
the page; anonymous visitors go to sign-in. No browser header or body can grant
this role. This does not bootstrap a reviewer or grant admin privileges.

The screen shows the first 50 existing queue entries with their committed
legal name, registration number, domain, country/sector, public description,
website (text, not a remote fetch), attestation timestamp and participation
terms version. Submitted applications can be picked up through the existing
start endpoint. Under-review applications offer explicit approval, rejection
or the existing change-request round trip. Waiting-on-applicant applications
show their outstanding notes and no decision controls.

Approval requires all three legal-entity/domain/representative-authority
checks to be literal true, plus nonempty review notes. Rejection requires notes.
A change request retains the accepted 20-character requirement and the
existing state machine: no new changes_requested -> rejected shortcut.

Final endpoints:
- POST /api/business/review/approve
- POST /api/business/review/reject

Payload: companyId, expectedRevision, notes; approval additionally carries
checks: {legalEntity: true, domain: true, authority: true}.
The actor always comes from the authenticated session.

## Security and atomicity

Both routes reuse the accepted POST/Origin/session-bound-CSRF envelope,
generic account-email verification and persistent businessReview rate limit.
The service refuses a non-reviewer or own-company reviewer before looking up
the target application's revision.

BusinessReviewService.finalize delegates to CompanyWorkflow.transition.
Its accepted batch re-evaluates the reviewer role, enabled/work-email identity,
no-own-company rule and expected application revision in the winning UPDATE.
Only its fresh mutation marker permits the audit and dependent company/
participant verification writes. Concurrent final decisions have one winner.
An audit/database failure rolls the whole batch back. No new schema or
alternative authorization model is introduced.

Approval performs the previously accepted verification/publication transition;
it does not grant ranking eligibility, create money/support/provider records,
approve a logo, or make checkout available. The existing payment readiness
boundary unlocks for the approved company, but P0.5 checkout remains absent.

The final response reports the committed revision without a second
post-commit authorization read. Replays/stale revisions return conflict.
The UI drops actionable forms after conflict or lost authorization and asks
for reload. Database failures have a generic 503 response, without SQL details.

## Mail handoff

No mail template, transport, provider configuration or projector changes.
Final decisions reuse the committed application.transition audit record
with to=accepted or to=rejected, notes and normalized checks. P0.4 owns durable
mail projection and delivery; a saved application state is not a claim that a
customer email has already been sent. Notes remain protected operator data
until a reviewed mail projector decides what is safe to disclose.

## Boundaries and remaining work

- This slice branches from accepted main, not unreviewed PR #54.
- Existing reviewer provisioning is required. A future/admin role from #54
  does not automatically confer reviewer powers in this slice.
- No production deployment, account provisioning or direct live DB edit.
- This is the minimal application-review workspace, not complete P0.7.
  Pagination/history, logo review UI, moderation/operator tooling and integration
  with accepted admin provisioning remain separate tasks. Queue is capped at 50.
- Operator copy is Czech/English; other locales visibly declare English fallback
  and use English language/LTR attributes. Broader operator localization remains.
- UI regression tests render the real component; HTTP/service tests execute
  actual migrated SQLite transactions. Browser/manual deployed-user QA has
  not been claimed by these tests.
- Approval still cannot take money; P0.5 and canonical ranking integration remain.

## Validation

Targeted command:
node --experimental-strip-types --test tests/business-review.test.ts tests/business-review-http.test.ts tests/business-review-workspace.test.ts tests/business-payment-http.test.ts

Coverage: positive approval/rejection and payment-readiness handoff; strict
checks/notes/state; stale replay and competing decisions; disable/role/own-company
TOCTOU; audit failure rollback; session verification, hostile Origin, CSRF,
wrong method/revision, forged identity, rate-limit exhaustion/outage and safe
DB-error response; empty/unavailable/waiting UI, unchecked/disabled controls,
Czech/explicit English fallback and React escaping.
