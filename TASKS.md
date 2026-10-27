# Origin Trophy — Execution Queue

Last updated: 2026-10-25 (see "Current state" below the Resume point heading)

**Source of truth:** `docs/MASTER_PLAN.md`.

Codex must work **top to bottom**. Business P0 remains the first production launch. People, live recipient payouts and Origin Games must not delay launch, but P0 architecture must avoid hard-coding the system so deeply around companies that later phases require a rewrite.

A checked task means the behavior is implemented end-to-end, persisted where required, tested, documented where operationally important, and `npm run check`, `npm run lint`, and `npm run build` pass.

---

# P0 — Business production-capable pre-season

## P0.0 — Repository/spec cleanup

- [x] Create `docs/MASTER_PLAN.md` as the single authoritative product/architecture/launch specification.
- [x] Remove superseded/conflicting product docs after consolidation.
- [x] Update README and AGENTS so contributors read only `docs/MASTER_PLAN.md` and this queue as active product guidance.
- [x] Close/supersede old GitHub implementation issues and keep one current master issue.
- [x] Search repo for stale references to retired docs, normalized/quality-score ranking assumptions or company-only architecture blocking participant abstraction.
- [x] Search for stale fixture/demo copy that could be mistaken for real participation.
- [x] Run check/lint/build and commit cleanup.

P0.0 audit result (2026-09-16): no source file or active Markdown references a
retired doc path; the only `quality score` / `normalized` matches are the master
plan's own negative rules plus unrelated email-address normalization; the
orphaned fixture roster (`lib/origin-data.ts` and `components/ranking-table.tsx`,
which carried invented companies, invented support amounts and a fabricated
`originScore` quality metric) is deleted, and two regression tests keep it and
its fabricated field names out of `app/` and `components/`. The company-keyed
tables that remain are deliberate, not a blocker: Business-specific legal,
membership, application and brand records stay keyed to `companies`, while
ranking and support are keyed to the canonical `participants` identity.

## P0.1 — Persistence, participant abstraction and configuration

> **Status: independently accepted at commit `398e245a1925d7b5159f2851829ee472620f643c`
> (PR #7, foundation review).** Participant architecture, migrations and the
> support/ledger model passed the critical-review gate in
> `docs/AI_REVIEW_PROTOCOL.md` after three review rounds. The accepted commit is
> the base of `integration/business-p0-foundation-to-main`, which is the gate for
> landing this work on `main`.

- [x] Replace empty `db/schema.ts` with real Drizzle schema.
- [x] Add canonical participant abstraction with `participant_type = business | person` or equivalent.
- [x] Keep Business-specific legal/profile/membership/application records separate from Person-specific profile/ownership records.
- [x] Add shared publication/verification/ranking-eligibility/moderation/lifecycle state where appropriate.
- [x] Add Business launch campaign defaults EUR 25 / EUR 50 / EUR 100 with configurable thresholds.
- [x] Add participant-type/ranking-universe configuration so People and Business cannot be mixed accidentally.
- [x] Add payment/support ledger model distinguishing `self`, `third_party` and future support-source types.
- [x] Reserve clean reward/payout-liability structures without enabling live payouts in P0.
- [x] Keep gross support, rank credit, reward liability, platform revenue, processor fees, reserves/refunds, advertising and Games commercial records distinct.
- [x] Store money as integer minor units + currency.
- [x] Add repeatable migrations.
- [x] Add repository/service layer so route components do not own business logic.
- [x] Implement reusable audit-event writer.
- [x] Isolate fixture/demo data strictly to development/demo use.
- [x] Add runtime environment/config validation and safe test config.
- [x] Add feature flags for future People, payouts and Games activation.
- [x] Run check/lint/build and commit.

Accepted P0.1 invariants, carried forward so later blocks cannot weaken them:

- eligible rank credit is bounded by current confirmed, non-reversed payment
  evidence, never by immutable historical `gross_minor`;
- the bound is on the net of credits minus debits and is evaluated inside the
  writing statement, so it stays atomic and race-safe;
- a credit requires a ranking-eligible recipient; a debit does not, so a refund
  can always remove stale credit;
- ordinary `self` and `third_party` support requires a payment order, and only
  `operator_migration` may exist without one.

**Carried requirement for P0.7:** `operator_migration` is the single support
source whose rank-credit ceiling is caller-supplied gross with no external
payment evidence. It must be restricted to authorized operator tooling, require
an explicit reason, and write an audit event, exactly like the other dangerous
operator overrides in P0.7. Do not widen this exception.

## P0.2 — Authentication and account security

> **Status: P0.2 is COMPLETE. P0.2A accepted and merged to `main` at `275a6ab`.
> P0.2B independently accepted and merged to `main` at
> `3559d78bd03ab16e31fec055a472283bd7757471`. P0.2C slice 1 independently
> accepted and merged to `main` at
> `659e75c8c35a20f552177489a184ff0ccaf4c96d` (PR #11). P0.2C slice 2 was
> independently accepted at exact HEAD
> `77d1f7b04afbd13fced5d122ac1ad88b79dd0200` on
> `claude/p02c-account-lifecycle-notifications` (PR #12) with no remaining code
> blockers, and merged to `main` as
> `d947b026add0e025d6044e0188c075c688ab0f80`. The next task is P0.3.**
>
> The final local gate was rerun at `77d1f7b`: 46/46 targeted account tests,
> 199/199 full suite, `npm run check` clean, `npm run lint` 0 errors (3 warnings,
> all pre-existing in `tests/auth-http.test.ts` and
> `tests/auth-http-capabilities.test.ts`), `npm run build` complete. The reviewer
> notes this repository still has no GitHub status checks attached to the SHA, so
> that gate is local-agent evidence rather than replayed CI evidence.
>
> P0.2B delivered generic account email-verification state, single-use expiring
> verification and reset tokens, password reset and change, session revocation on
> credential change, the transactional encrypted reset outbox and the security
> audit events.
>
> P0.2C slice 1 added the production HTTP boundary around that reviewed core:
> sign-up, sign-in, sign-out, verification request and consumption, reset request
> and completion, authenticated password change, secure session cookies, CSRF
> protection, persistent rate limiting and server-side authorization helpers.
>
> P0.2C slice 2 adds the two remaining items, built to the reviewer decisions
> recorded in issue #6.
>
> **Notification preferences** are per-account and per-category. Security,
> account-lifecycle and critical money-state mail can never be switched off -
> refused by the service and by a schema CHECK. Payout is split across two
> categories on purpose: payout sent/failed/reversed is a critical money-state
> notice and lives in the mandatory `payment` family, while payout onboarding
> reminders and similar nudges live in the optional `payout_reminders` family.
> Marketing consent is deliberately NOT a category here: it stays the separate,
> address-scoped `email_consents` fact, so an unsubscribe cannot reach
> security/payment/service mail. Dedupe and rate limiting are not implemented,
> and the model is shaped so they attach around `isEnabled` without changing it.
>
> **Independent review round 1 (PR #12) raised three blockers, all fixed on the
> branch:** rejected reactivations were an account-existence oracle (they wrote
> an audit row only for a known address), a losing or replayed reactivation could
> run the dependent writes of a transition it did not win - including revoking a
> session created after the winner - and a stale in-flight
> deactivation/deletion could re-disable an account after reactivation because
> its commit did not require the authorizing session to still be live. A rejected
> reactivation is now completely silent and costs exactly one key derivation on
> every path; every dependent write is gated on a per-attempt
> `accounts.lifecycle_transition_id` instead of on the resulting state; and both
> disabling transitions require their authorizing session to still be live and to
> belong to the account at commit time.
>
> **Re-review round 2 confirmed those three fixed and raised one more, also
> fixed:** the reactivation UPDATE tested the lifecycle *state* but not the
> lifecycle *generation*, which is an ABA test - a stale request that read a
> reversible state could wake up after a reactivate-then-disable cycle, find a
> reversible state true again, and undo the newer decision. The transition is now
> a compare-and-swap: the observed `lifecycle_transition_id` is read with the
> credential row and required to be unchanged (`IS`, null-safe) by the UPDATE, so
> any intervening lifecycle change invalidates every older in-flight
> reactivation. `disable()` needs no equivalent, because every step of the ABA
> cycle it would face revokes all sessions and its commit already requires the
> authorizing session to still be live.
>
> **Account lifecycle** adds `accounts.lifecycle_state` with five states -
> `active`, `self_deactivated`, `deletion_requested`, `suspended` and the
> reserved `deletion_completed` - tied to the existing `disabled_at` enforcement
> flag by a CHECK, so every already-reviewed guard keeps working unchanged and no
> bypass is created. Both user-initiated transitions revoke every session and
> block normal authenticated use immediately. `accounts.deletion_requested_at`
> records the request and starts a **30-day grace period**
> (`DELETION_GRACE_PERIOD_MS`), during which password-based reactivation still
> withdraws it; after it expires only a future retention job may act.
> `suspended` is a distinct operator/moderation state that self-service
> reactivation can never lift, and `deletion_completed` is equally out of its
> reach. This is account lifecycle only: `participants.lifecycle_state` is a
> separate column for a separate thing and is not repurposed.
>
> Every item in the P0.2 checklist below is now delivered by an independently
> accepted slice, so the whole block is checked. The ten items before the last
> three were delivered by P0.2A, P0.2B and P0.2C slice 1, all already merged to
> `main`; the notification-preferences and account-lifecycle items by P0.2C
> slice 2; and the gate item by the rerun recorded above.
>
> **Deferred by P0.2C slice 2, deliberately, not forgotten:**
>
> - **Erasure.** Nothing is deleted or anonymised, per the reviewer decision. The
>   master plan requires that deletion never erase financial or audit records that
>   law, accounting, fraud prevention or dispute handling requires to be retained,
>   and this schema holds exactly those references
>   (`support_records.supporter_account_id`,
>   `person_participants.owner_account_id`, `audit_events.actor_id`). A later
>   retention/erasure job may anonymise personal/contact/profile fields once the
>   grace period has passed and move the account to `deletion_completed`; what it
>   removes and what it keeps is a legal and operations decision.
> - **Business ownership/role transfer before final deletion.** Required by the
>   reviewer before an account is finally deleted, and explicitly assigned to
>   later onboarding/admin/lifecycle work rather than to this slice.
> - **Operator moderation.** `suspended` is reserved and has no writer; adding
>   one means designing a moderation workflow, which is product work.
> - **Notification channels.** Every category here is mail. A channel dimension
>   is a deliberate migration when a second surface exists, not a speculative
>   column now.
> - **Marketing unsubscribe experience, dedupe and notification rate limiting.**
>   `email_consents` already exists and is still unused by any service; wiring it
>   up belongs with the P0.4 mail provider.
> - **Email-confirmed reactivation.** Password-based reactivation is what the
>   reviewer approved for P0.2C; an email-confirmation step can be layered on
>   once P0.4 owns mail delivery and if policy review asks for it.
> - **The reverse lifecycle CHECK.** The schema enforces "non-active implies
>   disabled" but not "disabled implies a recorded reason", because SQLite
>   validates a CHECK added by ALTER TABLE ADD COLUMN against existing rows, so
>   the two-way form would need a rebuild of `accounts` - the most referenced
>   table here - inside a migration transaction where PRAGMA foreign_keys is a
>   no-op. `AccountLifecycleService` always writes both columns together.
>
> **Deferred to P0.4 by P0.2B:** the reset outbox is written and drained here,
> but the actual mail provider adapter is not. P0.4 must supply the
> `ResetMailSender` implementation and pass the outbox `deliveryKey` to the
> provider's own idempotency mechanism, or the strongest equivalent it offers:
> exactly-once external delivery cannot be guaranteed across the gap between
> "provider accepted" and "we recorded the acceptance", so the provider is the
> only party able to suppress that duplicate. P0.4 also owns production key
> material for the `SecretProtector`; no key is committed and tests inject their
> own.
>
> **Constraint honoured in P0.2B (reviewer decision):** do not reuse
> `accounts.work_email_verified_at` as the generic account email-verification
> flag. It means "this mailbox was proven to belong to the company domain", which
> `requireVerifiedIdentity` already relies on for Business authorization. Account
> email verification is a separate fact and needs its own state, or confirming a
> personal address would silently grant company-domain standing.
>
> **Constraint carried from P0.2A:** the `account_credentials` algorithm CHECK
> pins the single allowed value on purpose, as defence against a downgrade
> written straight to the database. Adding Argon2id later therefore needs a small
> schema migration to widen that CHECK, alongside the second derivation path and
> rehash-on-login. Existing rows are not rewritten by that migration.

- [x] Implement sign-up.
- [x] Implement sign-in and sign-out.
- [x] Implement secure sessions and invalidation.
- [x] Implement verified-email flow with single-use/short-lived tokens.
- [x] Implement expired/invalid/already-used verification states.
- [x] Implement password-reset request without account enumeration.
- [x] Implement password-reset completion and password-changed security event.
- [x] Add rate limiting to auth-sensitive routes/actions.
- [x] Add server-side role/authorization helpers.
- [x] Add audit events for security-sensitive actions.
- [x] Add account notification preferences model compatible with future ranking/support notifications.
- [x] Add account lifecycle state compatible with future deletion/deactivation workflows.
- [x] Run check/lint/build and commit.

## P0.3 — Business onboarding, claim and verification

> **Status: P0.3 is IN PROGRESS. Slice 1 was independently accepted at exact
> HEAD `29a804523cce8a1a4920d594f62ef0a9daf403b0` and merged to `main` as
> `5ab62a9e71ec5559089610f4ab4935d9474eb3e9`. Slice 2 - submission and
> materialisation - was independently accepted at exact code HEAD
> `f41a5d7198fd6ea6bf3f8f9d525ef5db00393ba9` and merged to `main` as
> `e8d0d5bdb0b5cd9b57d64be4275377ec9c27b0a0`. Slice 3 - reviewer change-requests
> and applicant resubmission - was independently accepted at exact code HEAD
> `eb9af90b6a34f676b573626c5187a0e0df8bf587` on `claude/p03-review-changes`
> (PR #15) with no remaining code blockers, after two review rounds, and merged
> to `main` as `ba2abec` (PR #15). Slice 4 - logo/brand-asset submission and
> approval status - was independently accepted at exact code HEAD
> `f0f8098fb468d5fdd0cce75276f7127bf812c587` on `claude/p03-brand-assets`
> (PR #17) and merged to `main` as `cf873b923621e4142973cfc8e59dcbd0252fef91`,
> with post-merge CI passing. A fifth slice - consolidating the Owner/Admin/
> Viewer role/capability boundary - was independently accepted at exact code
> HEAD `62288a9db01213626636314767a9947573564d50` on `claude/p03-company-roles`
> (PR #18) and merged to `main` as `d6ed35706535a17ae9639270b3ba4dcbe3a66b5d`,
> with post-merge CI run
> [35641703890](https://github.com/Petrkostal63/origin-trophy/actions/runs/35641703890)
> passing (`test / check / lint / build`, 0 errors, the same 3 pre-existing
> warnings). A sixth slice - the canonical `companies.website` column - was
> independently accepted at exact implementation HEAD
> `7f0181eba9a61c095bd4eab6dade8c85590531c1` on `claude/p03-business-website`
> (PR #19) and merged to `main` as
> `2b06653aed049a1868e726eb4db901c4655889a4`. A seventh slice - the server-side
> payment-step boundary, which closes master-plan step 16 - was independently
> accepted at exact implementation HEAD
> `3d6e3928c53b827555e40cc8168829c71d3c84d2` on `claude/p03-payment-unlock`
> (PR #20), with exact-SHA PR CI run
> [35688054932](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688054932)
> passing 357 tests plus `check / lint / build`, and merged to `main` as
> `c1cbfec7cdd3a5bf98c46fe563f9eea1d2cf7727`, with post-merge `main` CI run
> [35688240255](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688240255)
> passing. PR #21, a docs-only pull request recording that acceptance, then
> merged on top of it as `c8d87fd64de9f2f25f2b075bedcc67d26cb163c9`. An eighth
> slice - the onboarding-UX audit - was independently accepted at exact
> reviewed HEAD `db1d3e3305d42dc44a3baa3987e3ec8f4eb83d41` on
> `claude/p03-onboarding-ux-audit` (PR #22), with exact-SHA PR CI run
> [35692910590](https://github.com/Petrkostal63/origin-trophy/actions/runs/35692910590)
> passing, and merged to `main` as
> `4b5feda6ad08a85ef3c15d28a93db8dc2f789c3f`, with post-merge `main` CI run
> [35708133980](https://github.com/Petrkostal63/origin-trophy/actions/runs/35708133980)
> passing. A ninth slice - public-logo rendering, the read side of slice 4's
> approval invariant - was independently accepted at exact reviewed HEAD
> `bbb990c79516a4d2311ec1792208bdb63c87c860` on
> `claude/p03-public-logo-rendering` (PR #23), with exact-SHA PR CI run
> [35711654811](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711654811)
> passing and independent approval recorded at
> https://github.com/Petrkostal63/origin-trophy/pull/23#issuecomment-5774342314,
> and merged to `main` as `1e89ace38a4daa55f8cf1f43be4ca8f0558be3c1`, with
> post-merge `main` CI run
> [35711961035](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711961035)
> passing. A tenth slice - Business participation terms - was independently
> accepted at exact HEAD `331cf07022a7c836d25f144fba00be5f4116cfe2`
> (PR #25), with exact-SHA CI run
> [35774652638](https://github.com/Petrkostal63/origin-trophy/actions/runs/35774652638)
> passing, and merged to `main` as `a8e87f588a06f3d0893ad6f7bd79a9ea4089ace7`.
> Its merge tree is byte-identical to the reviewed HEAD. Post-merge CI run
> [35775297802](https://github.com/Petrkostal63/origin-trophy/actions/runs/35775297802)
> passed. The docs-only terms handoff (PR #26) was then independently accepted
> at exact HEAD `b6cc503674f23c859e4f546d2a168dd3720d08ac`, with exact-SHA CI
> run
> [35775731613](https://github.com/Petrkostal63/origin-trophy/actions/runs/35775731613)
> passing, and merged to `main` as `c0e5fb51c63e13a574097b3765a984d5ba356278`,
> with post-merge CI run
> [35816246561](https://github.com/Petrkostal63/origin-trophy/actions/runs/35816246561)
> passing. The locale-boundary correction for the published terms page
> (PR #27, scoping the English terms language to the document body) was
> independently accepted at exact HEAD
> `a04ef0017809969be0df42433e8ca36a1889d3be`, with exact-SHA CI run
> [35816970516](https://github.com/Petrkostal63/origin-trophy/actions/runs/35816970516)
> passing, and merged to `main` as `f4dd28c2e831921ace0a761866b397aef31b9d4f`,
> with post-merge CI run
> [35817171471](https://github.com/Petrkostal63/origin-trophy/actions/runs/35817171471)
> passing; it changed no accepted wording or legal status. P0.3 remains open:
> the ownership-transfer and public website display founder decisions are
> still pending, and counsel review of the legal surface remains a P0.11
> launch gate.**
>
> **PR #19 evidence, replayed from GitHub rather than inferred:** the review was
> an independent acceptance of the exact implementation HEAD
> `7f0181eba9a61c095bd4eab6dade8c85590531c1` (implementation `e9dc5f2` plus the
> wording correction `7f0181e`), not of an approximate or later state. CI run
> [35644904169](https://github.com/Petrkostal63/origin-trophy/actions/runs/35644904169)
> ran against that exact SHA and passed `test / check / lint / build` with
> 334 tests. The merge commit on `main` is
> `2b06653aed049a1868e726eb4db901c4655889a4`, and post-merge `main` CI run
> [35645243377](https://github.com/Petrkostal63/origin-trophy/actions/runs/35645243377)
> passed as well.
>
> **The P0.3 block stays open and every item below stays unchecked.** Ten
> slices are independently accepted and merged. The tenth records explicit,
> versioned Business participation-terms acceptance on submission and
> resubmission (PR #25). See its slice block further down. Ownership transfer (design
> recorded, not implemented) is still ahead, and the payment step itself is
> P0.5 - the seventh slice builds only the boundary that unlocks it. The block
> is checked only when all of P0.3 is accepted.
>
> **Slice 4 - logo/brand-asset submission and approval status - was
> independently accepted at exact code HEAD
> `f0f8098fb468d5fdd0cce75276f7127bf812c587` on `claude/p03-brand-assets`
> (PR #17) and merged to `main` as `cf873b923621e4142973cfc8e59dcbd0252fef91`,
> with post-merge CI (`test / check / lint / build`) passing.** It is step 9 of
> the master plan's `/join` workflow: the submission path into `brand_assets`,
> the approval state the applicant can see, and the invariant that only an
> approved asset renders publicly. It does not start P0.4 and does not touch
> money, pricing, support, ranking or roles. See the slice 4 block further down
> for what it does, what it deliberately does not claim on the company's behalf,
> the founder's publication-gate decision, and the narrower founder/legal
> question that stays open behind it. The real terms/disclosure record was
> blocked on founder input when slice 4 landed, and slice 4 followed the same
> rule rather than inventing a version string; the founder decision has since
> arrived and the participation-terms slice was accepted and merged in PR #25.
> The Owner/Admin/Viewer role/capability boundary is consolidated by the
> P0.3 roles slice below, DONE, accepted at exact code HEAD
> `62288a9db01213626636314767a9947573564d50` (PR #18) and merged to `main` as
> `d6ed35706535a17ae9639270b3ba4dcbe3a66b5d`, with post-merge CI run
> [35641703890](https://github.com/Petrkostal63/origin-trophy/actions/runs/35641703890)
> passing; ownership transfer remains a documented design only, not an
> implementation. The canonical Business website column is accepted at
> `7f0181eb` and merged to `main` as `2b06653` (PR #19; see the website slice
> block further down). The
> server-side payment-step boundary is DONE: independently accepted at exact
> implementation HEAD `3d6e392` on `claude/p03-payment-unlock` (PR #20) and
> merged to `main` as `c1cbfec` (see the payment-step slice block further down).
> The checkout that boundary unlocks is still P0.5 and does not exist.
>
> **Review round 1 (PR #15) raised three blockers and one UI honesty note, all
> fixed on the branch:**
>
> 1. **The "Send back for review" button was a no-op.** The click handler began
>    `if(submitting||submitted)return;`, and `submitted` is derived from
>    `submitted_at`, which is true forever for a reopened application - so the
>    resubmit control posted nothing. The service and HTTP tests missed it
>    because they call the endpoint directly. The predicate is now exported as
>    `canSubmitDraft` and used by BOTH the button's `disabled` and the handler's
>    guard, so the control and its guard cannot drift again, and it is tested
>    against real reopened drafts and tied to the endpoint in the HTTP test.
> 2. **Reviewer authorization was time-of-check/time-of-use.** Both reviewer
>    mutations authorized before the batch and then guarded the UPDATE only on
>    revision/state, so a reviewer added to the company - or disabled, or
>    stripped of the role - between check and write still had their write land.
>    `REVIEWER_MAY_ACT` now travels INTO both winning updates
>    (`CompanyWorkflow.transition` and `BusinessReviewService.requestChanges`):
>    the row moves only while the account still exists, is enabled, has proved a
>    work mailbox, holds the reviewer role, and is not a member of that company.
>    A lost update re-derives which of those failed, so a security refusal is
>    never reported as "reload and try again".
> 3. **Every resubmission constraint failure was reported as
>    `domain_already_claimed`.** The explanation asked
>    `SELECT 1 FROM companies WHERE domain=?`, which a company being corrected
>    always satisfies about itself. Both collision checks now exclude the company
>    being corrected, so a display name colliding with somebody else's is
>    reported as `display_name_unavailable`; unknown failures are still rethrown.
> 4. **UI honesty:** the reopened screen said the domain and work email could not
>    be changed while still rendering them as editable inputs that returned
>    `claim_locked` on save, and the copy pointed at a reply field this slice
>    does not have. Those inputs are now rendered disabled, from the server's own
>    `CLAIM_IDENTITY_FIELDS` rather than a second copy of the list, each with a
>    "fixed after submission" note, and the copy says only what the person can
>    actually do.
>
> **Review round 2 (PR #15) raised one blocker, fixed on the branch:** a save
> built in one change-request round could land in a LATER one. The reopened-draft
> UPDATE guarded the draft revision and the application STATE, and state is not
> an identity: resubmission deliberately leaves the draft revision alone, so a
> save stalled in round 1 still matched `revision=N` once a reviewer had answered
> round 1 and opened round 2 - and would have written round-1 intent, attestation
> included, into a round it never saw. Classic ABA. The write now pins the exact
> round it was read from: the application revision AND the outstanding change
> request id, both new in round 2. A reopened draft that cannot name its round is
> refused rather than written with a pin that matches nothing. Two deterministic
> regressions cover it - a stale correction carrying `attested:true`, and a stale
> attestation withdrawal - each cycling round 1 -> resubmitted -> round 2 without
> the draft revision moving.
>
> **UI copy:** the closed panel still said change requests were something "you
> will be able to respond to once that step is built". That step is this slice,
> so it now describes what actually happens.
>
> A further thing came out of the mutation checks rather than the review:
> `REVIEWER_MAY_ACT` is now parenthesised as a whole, because interpolated into a
> WHERE clause it has to be one term or AND/OR precedence could let a caller's
> surrounding condition swallow it.
>
> **Slice 3 (reviewer change-requests and resubmission), accepted.** The
> round trip that makes `submitted` lead anywhere: a reviewer picks an
> application up, sends it back with what needs changing, the applicant reads
> exactly that, corrects it and sends it back.
>
> The state and the reason are ONE transaction. A `changes_requested`
> application whose notes were written separately could be seen without them,
> which is a dead end rather than a review step, so
> `application_change_requests` is written in the same batch as the transition
> and both are gated on the winner marker. `CompanyWorkflow.transition` is
> narrowed to `ReviewerDecision` (`under_review`, `accepted`, `rejected`), so
> asking for changes - or submitting - through it is a compile error rather than
> a convention: each of those has to be written together with something else, and
> belongs to the service that owns that record.
>
> **Reopening is a fact about the application, not about the draft.** The form is
> writable when the draft was never submitted OR the application is in
> `changes_requested`, in the service and in the SQL. The reviewed save path then
> does the rest unchanged: changing a detail the representative attested to
> withdraws the attestation, so a correction has to be attested again before it
> can go back.
>
> **The claim is locked once a company exists.** Changing the domain or the work
> address resets the proof to `unverified`, which
> `business_drafts_submitted_verified` forbids for a draft that has become a
> company - so the database would answer with a constraint error rather than a
> reason. It is refused by name (`claim_locked`) before any field-level rule, and
> the UI says why. Re-proving a claim for a company that already exists is not
> something this phase can do; a reviewer who believes the domain is wrong
> rejects the application rather than asking for an edit.
>
> **Resubmission corrects the business that exists** rather than creating a
> second one, in one transaction, with the company and its participant read from
> the corrected draft exactly as at first submission, and the round closed by the
> resubmission that answers it. It is revision-safe on both sides: the
> applicant's draft revision and the application revision the request read are
> both pinned, so neither a second tab nor a future reviewer action can be
> written past. `BusinessSubmissionService.submit` stays the single entry point
> and the service's only public method - which of the two kinds of submission it
> is, is a fact about durable state rather than something a caller selects.
>
> **Nothing commercial moved.** No money, pricing, support or ranking code is
> touched; the company stays `verification='pending'` and not ranking-eligible
> and the participant stays private/pending through every step, asserted at each
> one. Only the accepted path in `CompanyWorkflow.transition`, unchanged by this
> slice, changes that.
>
> **Reviewer surface is API-only and deliberately so:** `GET
> /api/business/review/queue`, `POST /api/business/review/start`, `POST
> /api/business/review/changes`, each behind the reviewed mutation envelope with
> the reviewer role decided server-side and a reviewer never able to act on a
> company they belong to (such companies are left out of the queue rather than
> listed and refused). The admin workspace is later work, so no reviewer UI is
> added and nothing on the public site links to these.
>
> **Non-blocking note carried forward:** the reviewer queue lists
> `changes_requested` applications, which are waiting on the applicant rather
> than on the reviewer. Not changed in this pass - it was raised as non-blocking
> and the distinction belongs with the reviewer UI that does not exist yet - but
> the eventual queue should separate "waiting on reviewer" from "waiting on
> applicant" rather than present one undifferentiated list.
>
> **Known limitations of slice 3:** a `changes_requested` application can only go
> back to `submitted` - the accepted state machine has no
> `changes_requested -> rejected` edge, so a reviewer who wants to reject must do
> it before asking for changes; the reviewer has no UI; there is no notification
> to the applicant that changes were requested (P0.4 mail); and the change-request
> history is stored but only the outstanding round is shown.
>
> The local gate at the accepted `eb9af90`: 244/244 targeted
> Business/auth/account tests, 286/286 full suite, `npm run check` clean,
> `npm run lint` 0 errors (3 warnings, all pre-existing in
> `tests/auth-http.test.ts` and `tests/auth-http-capabilities.test.ts`),
> `npm run build` complete with all three review routes present. Nine mutation
> checks have been run against this slice's protections - the notes written with
> the state, the reopening, the claim lock, the resubmission's
> application-revision compare-and-swap, the own-company refusal, the submit
> control staying live for a reopened draft, the reviewer authorization inside
> the winning update, the company-aware collision check, and the round pin on a
> reopened save - and each made exactly the intended tests fail and no others. As before, this repository has
> no GitHub status checks attached to the SHA, so that gate is local-agent
> evidence rather than replayed CI.
>
> One honest limit: the component guard now delegates to the tested
> `canSubmitDraft`, but the single line that CALLS it is still not covered -
> there is no component-test harness in this repository, and adding one would
> widen the slice. That is exactly the line blocker 1 was about, so it is written
> down rather than left implied.
>
> **Review round 1 (PR #14) raised two blockers, both fixed on the branch:**
>
> 1. **The submitted state was shown to the person as "Under review".** The
>    application is created in `submitted`, and only a reviewer performs
>    `submitted -> under_review`, so the screen was announcing a review nobody
>    had started. The draft view now carries `applicationState` straight from the
>    `applications` row, and the pill is rendered from a total
>    `applicationStateLabels` map in which `submitted` reads "Awaiting review" and
>    only `under_review` reads "Under review". A regression asserts the two labels
>    differ, that the submitted one does not say "under review", and that the
>    reported state only becomes `under_review` after a reviewer really
>    transitions it.
> 2. **`CompanyWorkflow.createDraft` could mint trusted company standing from a
>    caller-supplied mailbox string.** It checked only that the account had once
>    proved SOME work mailbox and that the supplied string's domain matched the
>    company's, then wrote a `business_work_email_claims` row from it - an
>    alternate path to the exact fact company authorization is now decided on.
>    It had no production caller, so it is REMOVED rather than patched, and its
>    old state-machine setup is a test fixture now. Beyond that, the proof is no
>    longer a parameter anywhere: `materialisationStatements` SELECTs the domain,
>    work email and verification time out of the account's own verified,
>    unsubmitted draft, and the company INSERT carries the same condition, so
>    either a durable proof for that exact domain exists and both rows are written
>    or no company is created at all. `submitted_at IS NULL` is part of that
>    condition, so a proof that already became a company cannot be spent on a
>    second one. Three regressions cover it, including that no materialisation
>    helper may take the proved mailbox as an argument.
>
> **Review round 2 (PR #14) raised one blocker, fixed on the branch:** the raw
> privileged statement builders were still public, independently callable
> mutation paths around the submission boundary. `materialisationStatements` had
> an OPTIONAL guard and could create a company, a participant, an owner
> membership, company-scoped standing and a draft application without the exact
> revision/claim-generation compare-and-swap, without the attested draft, without
> the disclosure record and without the mark on the draft; `submissionStatements`
> could advance an application to `submitted` outside any authorization boundary.
> Both were safe only because the one production caller composed them correctly.
>
> Both are now module-private functions inside `lib/business/submission.ts` and
> are not exported, so no other module can reach them at all.
> `BusinessSubmissionService.submit` is the single entry point and the class's
> only public method; its helpers are `#`-private. `CompanyWorkflow` keeps the
> authorization and review state machine - `companyAccess`, `platformAccess`,
> `transition`, `setEligibility` - and owns no way to create a company.
>
> Beyond reachability, the content is no longer the caller's either: the company
> INSERT SELECTs its legal name, registration number, public name, domain,
> country, sector and summary out of the attested draft row inside the
> transaction, the participant mirrors the company row, the claim is copied from
> that draft's proved mailbox, and the application's attestation timestamp is the
> draft's own. The caller supplies identifiers, the derived public slug and the
> clock. The whole precondition - exact revision, exact claim generation,
> unsubmitted, attested, verified, every required field present, account enabled
> - hangs off that one INSERT, and every later statement is conditional on the
> company row existing.
>
> **Slice 2 (submission/materialisation), accepted.** A complete,
> attested, work-email-proved application becomes a real claimed business in ONE
> transaction: `companies`, its canonical `participants` row, the
> `business_participants` link, the owner `memberships` row, the `applications`
> row in `submitted`, the company-scoped `business_work_email_claims` row and the
> mark on the draft that says which company it became. The company row is the
> winner marker for the whole set - its id is random per attempt, the draft-state
> guard is attached to that one INSERT and every other statement is conditional
> on the row existing - so a losing, stale or replayed attempt writes nothing
> anywhere rather than half-materialising a business. The guard is a
> compare-and-swap on the exact revision AND claim generation the request read,
> so a claim changed between reading and writing materialises nothing.
>
> Two things the slice was required to resolve, both resolved:
>
> - **Registration number.** Collected by the draft (`registration_number`),
>   required for completeness and covered by the representative attestation, so
>   `companies.registration_number` can be filled from something the applicant
>   actually stated rather than invented at materialisation. The legacy
>   `CompanyWorkflow.createDraft`, which required it and had no production
>   caller, is gone.
> - **Company-scoped Business standing.** `authorizeCompany` now requires a
>   `business_work_email_claims` row for THIS account and THIS company, as a
>   required argument no caller can omit. `accounts.work_email_verified_at` stays
>   the draft-time "proved some work mailbox" fact that gates starting a claim,
>   and clearing it on a claim change can no longer strip an owner of a company
>   they already proved.
>
> Submission also freezes the draft: after it, saving, requesting claim mail and
> requesting manual review are all refused, in the service and in the SQL, so the
> legal details a reviewer is looking at cannot move underneath them and the
> proof the company rests on cannot be reassigned.
>
> **Submitting buys nothing.** The company lands `verification='pending'` and not
> ranking-eligible, the participant lands `draft`/`private`/`pending`, and the
> reviewed approval path in `CompanyWorkflow.transition` is still the only thing
> that changes any of that. A test asserts each of those states.
>
> `applications.terms_version` records
> `SUBMISSION_DISCLOSURE_VERSION` - the version of the IN-PRODUCT submission
> disclosure the applicant is shown. It is deliberately not a Terms of Service
> version: no such document exists in this repository, and inventing a version
> string for one would record an acceptance that never happened. **Recording the
> real terms/disclosures stays open below and needs founder/legal input.**
>
> **Known limitations of slice 2, none of them hidden from the person:** one
> account still has one draft, so an owner cannot start a SECOND company after
> submitting - the form is frozen and there is no "start another" path yet; a
> domain or a public display name another company already holds is a clean
> refusal with no contest or transfer path; `website` is collected on the draft
> but has no column on `companies` yet, so it does not reach the public profile
> (closed by the P0.3 website slice below, merged to `main` as `2b06653`,
> PR #19); and there is
> still no reviewer UI, so `submitted` applications can only be moved on
> through `CompanyWorkflow.transition`.
>
> The local gate at the accepted `f41a5d7`: 219/219
> targeted Business/auth/account tests, 261/261 full suite, `npm run check`
> clean, `npm run lint` 0 errors (3 warnings, all pre-existing in
> `tests/auth-http.test.ts` and `tests/auth-http-capabilities.test.ts`),
> `npm run build` complete with `/api/business/application/submit` present. Nine
> mutation checks have been run against the protections this slice adds - the
> materialisation guard, the winner gating on the dependents, the claim row, the
> frozen draft, the durable-proof condition on the company INSERT, the
> submitted-state label, the raw builder reachable again on `CompanyWorkflow`,
> `submissionStatements` exported again, and the company name not taken from the
> attested draft - and each made exactly the intended tests fail and no others.
> As before, this repository has no GitHub status checks attached to the SHA, so
> that gate is local-agent evidence rather than replayed CI.
>
> The local gate at `29a8045`: 196/196 targeted Business/auth/account tests,
> 238/238 full suite, `npm run check` clean, `npm run lint` 0 errors (3 warnings,
> all pre-existing in `tests/auth-http.test.ts` and
> `tests/auth-http-capabilities.test.ts`), `npm run build` complete. The reviewer
> notes this repository still has no GitHub status checks attached to the SHA, so
> that remains local-agent evidence rather than independently replayed CI.
>
> **Founder decision (issue #6):** the login account email is the account
> identity and may be personal. Business standing comes from a SEPARATE work
> email on the claimed company domain, proved by its own single-use token.
> Generic account-email verification and work-email verification are different
> facts; `accounts.work_email_verified_at` is the Business one and is never
> written by generic verification. DNS-only proof is not used. A manual-review
> fallback must exist for companies that cannot satisfy the automatic path.
>
> Slice 1 makes the journey usable from the site rather than only adding backend
> state: public sign-in/sign-up/sign-out, account state in the header, `/join`
> as the real entry point with Business open and People explicitly future, the
> persisted resumable Business application, and the work-email claim boundary
> with its manual-review fallback.
>
> **Review round 1 (PR #13) raised four blockers, all fixed on the branch:**
>
> 1. Work-email tokens were bound to the account, not to the claim. One account
>    has one draft, so a token minted while the draft claimed company A could
>    resolve a draft that had since moved to company B. Every step - the queued
>    intent, the token insert, the pending marking and the consumption - is now
>    bound to `claim_generation_id`, a random value rolled whenever the domain,
>    the work address or a fall back to manual review changes, plus the
>    `claim_token_id` the worker records for that generation.
> 2. Changing a verified claim left `accounts.work_email_verified_at` behind, so
>    a proof of company A kept satisfying `requireVerifiedIdentity` while the
>    draft claimed company B. A claim identity change now clears it in the same
>    transaction as the draft proof. Once submission materialises companies,
>    standing has to become company-scoped rather than one global timestamp;
>    nothing is materialised yet, so there is no other holder to break.
> 3. Partial saving did not actually work from the UI, because the form sent
>    every field and empty required fields failed validation. An empty value now
>    clears a field for required and optional fields alike; "required" is a
>    condition on submitting, reported through `missingFields`. The attestation
>    is no longer sticky: changing anything it covers withdraws it, it cannot be
>    given before the details it covers exist, and a patch that would change
>    nothing is a deliberate no-op instead of malformed SQL.
> 4. `/join` said registration was closed while opening Business onboarding. The
>    legacy closed-state copy is gone; what is still closed is payment, and that
>    is what the block now says.
>
> **Review round 2 raised one more, also fixed:** the attestation withdrawal was
> written as the `else` of "the request says attested", so it never ran for the
> payload a browser actually sends. The form posts the checkbox as it stands, so
> a person already attested who edits a covered detail posts the changed value
> together with `attested:true` - the box was ticked before they started typing -
> and that request re-attested details nobody had seen attested. Withdrawal now
> takes precedence over the flag: a save that changes a covered detail finishes
> unattested whatever it carries, and only a later save, with the changed details
> already persisted, records fresh consent. The form also unticks the box as soon
> as a covered field is edited, but the server rule is the authority.
>
> **Review round 3 raised two stale-request races, both fixed:** a
> claim-changing save gated its dependent writes on the draft having reached
> revision N+1, which a concurrent save could satisfy - so a request that lost
> its own optimistic UPDATE could still consume live claim tokens and clear
> Business standing on its way to reporting a conflict. Dependents are now gated
> on `claim_generation_id` equal to the fresh value only the winning UPDATE
> writes, so a rejected save is side-effect free. And `requestManualReview` never
> compared the generation it observed, so a stalled request could drag a claim
> the applicant had since changed into manual review, clear its token and roll
> its generation while the recorded reason and audit still described the old
> company; it is now a compare-and-swap on the observed generation.
>
> **Reused, not duplicated:** the claim rides the reviewed P0.2 machinery -
> `AuthTokenService` with a third purpose, the transactional encrypted
> `auth_mail_outbox`, the CSRF/Origin/rate-limit envelope and
> `AuthorizationService`. `CompanyWorkflow` from P0.1 is untouched; the draft is
> a separate table and materialises into `companies`/`participants`/
> `applications` in a later slice, so an unfinished form never appears where the
> public board looks.
>
> **Deferred by slice 1, and where each stands after slice 3:** submission and
> the company/participant materialisation itself - DONE, accepted in slice 2; the
> registration number - DONE, collected and attested; reviewer change-requests
> and resubmission - DONE, accepted in slice 3; the terms/disclosure version
> record - DONE, independently accepted and merged as PR #25: the founder
> decision arrived, `lib/business/participation-terms.ts` is the canonical
> document, and the acceptance is recorded per submission round in
> `application_terms_acceptances` (see the participation-terms slice block
> below). Counsel review of the whole
> legal surface remains a P0.11 launch gate;
> logo/brand-asset submission - DONE, accepted in slice 4 (PR #17) and merged to
> `main`; the Owner/Admin/Viewer role/capability boundary - DONE, accepted in
> the roles slice (PR #18) and merged to `main` (see the roles-slice block
> below); the canonical `companies.website` column - DONE, merged to `main` as
> `2b06653` (PR #19; see the website slice block below); the payment step -
> PARTIAL, its server-side unlock BOUNDARY is DONE, accepted at `3d6e392`
> (PR #20) and merged to `main` as `c1cbfec`, while the checkout itself remains
> P0.5;
> ownership transfer - still deferred to a documented design note only (see
> below), not an implementation.
>
> **Slice 4 (logo/brand-asset submission and approval), independently accepted
> at exact code HEAD `f0f8098fb468d5fdd0cce75276f7127bf812c587` (PR #17) and
> merged to `main` as `cf873b923621e4142973cfc8e59dcbd0252fef91`, with
> post-merge CI passing.** Step 9 of the master plan's `/join` workflow: an applicant uploads
> a logo, a reviewer decides on it, and only an APPROVED asset renders publicly.
> Nothing commercial moves - no money, pricing, support, ranking or role code is
> touched.
>
> **What may be stored is decided from the bytes.** `inspectBrandImage` sniffs
> the magic bytes and reads the dimensions out of the format's own header; the
> declared content type, the file name and the extension are not inputs at all.
> SVG is permanently absent from the allow-list: it is a scriptable document, so
> serving one from our origin would be stored XSS. Nothing in these modules
> fetches, and there is no field that names a remote image, so there is no
> request-forgery surface - a test asserts the absence of `fetch(` and `new URL(`
> across all four modules.
>
> **An upload is one transaction, bytes included.** The storage port hands the
> service a STATEMENT rather than performing a write, so the object lands in the
> same transaction as the row that names it, guarded on that row existing.
> Authorization (`COMPANY_MAY_WRITE_BRAND`) travels into the winning INSERT, so
> an owner demoted, disabled or removed mid-upload writes nothing - and "nothing"
> now includes the picture. Writing the bytes first would have left an image
> nobody approved in the object store on every refused or lost attempt, with no
> row to explain it and no cleanup path a crash could not skip.
>
> **What is served is re-hashed before it is served.** `content()` recomputes the
> SHA-256 of the bytes the store actually returned and refuses unless it equals
> the digest the approval was pinned to. Comparing the store's own metadata is
> not enough: bytes swapped underneath intact metadata is exactly the shape a
> compromised or buggy store produces, and it would have served an unapproved
> image from an approved asset's URL.
>
> **Migration 0016 preserves whatever it finds.** The rebuild adds columns no
> legacy row can supply, so they are NULLABLE and the completeness is enforced by
> a state CHECK (`assets_submission_facts`) instead: any row a person can act on
> carries all of them, and only `superseded` may lack them. Pre-existing rows are
> kept - not deleted, not fabricated a provenance for - and parked as superseded
> history: not public, not in the reviewer queue, not the company's current
> logo, not approvable, and still pointed at by any `ad_campaigns.asset_id`. The
> whole rebuild is one transaction - D1 applies each migration file as one - so
> a failure at any statement leaves the schema exactly as it was; a regression
> starts from a pre-0016 database holding legacy pending, approved and malformed
> rows and proves all of it.
>
> **0016 is written for D1, the runner that applies it (2026-09-23).** As first
> merged it carried its own `BEGIN`/`COMMIT` inside `PRAGMA foreign_keys=OFF/ON`,
> SQLite's textbook rebuild. The first real apply (`wrangler d1 migrations apply
> --local`, preparing P0.14) rejected it: D1 runs each migration file as one
> transaction and refuses transaction control inside it. Removing the two
> statements was not enough, because D1 cannot switch foreign keys off inside
> that transaction either, so the textbook DROP of `brand_assets` aborts as soon
> as one campaign references a legacy asset. 0016 now carries no transaction
> control, defers the foreign-key check (`PRAGMA defer_foreign_keys=ON`) and
> orders the rebuild - hold the rows, drop, create under the final name, insert -
> so that it balances before the commit, which still checks it. It never
> switches deferral back off: that discards outstanding violations instead of
> checking them, and D1's documented recipe does exactly that, letting a lossy
> rebuild orphan a campaign. The final schema is identical to the reviewed one.
> The migration tests now apply files the way D1 does (one transaction per file,
> foreign keys enforced), a check refuses transaction control in any migration,
> and the whole chain is applied to a fresh database that way. Every variant of
> the rebuild was also run against a real local D1, and the harness reached the
> same verdict on each.
>
> **Rule for later migrations.** drizzle-kit generates rebuilds in the textbook
> shape (`PRAGMA foreign_keys=OFF`, `__new_` table, DROP, RENAME). On D1 that
> only works while no row references the table being rebuilt, so a rebuild of a
> referenced table must be hand-corrected into 0016's shape before it may run
> against a database holding data. 0005's `payment_orders` rebuild is textbook:
> it applies to a fresh database, where nothing references the empty table, but
> where rows reference `payment_orders` it would fail - atomically, changing
> nothing - rather than rebuild.
>
> **FOUNDER DECISION (issue #6), 2026-09-21: the publication gate.** A logo may
> become public only after (1) the uploader explicitly confirms an in-product
> statement covering both authorisation to upload it AND consent to its public
> display on Origin Trophy once a reviewer approves it, and (2) an independent
> reviewer approves the exact submitted asset. Before approval it stays
> private. The uploader now confirms - *"I am authorised to upload this file
> for this company and to ask Origin Trophy to review it as its logo, and I
> consent to Origin Trophy publicly displaying it on this company's Origin
> Trophy surfaces once a reviewer approves it."* - shown with a disclosure of
> what approval then does. Both are versioned as
> `business-brand-asset-confirmation-2026-09-21`, superseding the prior
> `business-brand-asset-confirmation-2026-09` (removed from
> `APPROVABLE_PERMISSION_VERSIONS`, so no asset can be approved under it), and
> recorded on every asset in the pre-existing `permission_version` column. That
> wording deliberately grants nothing beyond that one narrow display consent: it
> does **not** warrant that the company owns the mark or is licensed to use it,
> and it does **not** grant Origin Trophy a broader trademark licence, a Terms
> of Service acceptance, exclusivity or any perpetual right: writing any of
> those and versioning it would record a legal acceptance no founder approved
> and no counsel drafted, which is the same rule `SUBMISSION_DISCLOSURE_VERSION`
> was accepted under.
>
> **What remains open, still posted to issue #6: the full brand-use
> permission.** What rights a participating company grants beyond consenting to
> display - which surfaces beyond the ones already shown, for how long, with
> what warranty that they hold the rights, and what happens on withdrawal -
> still needs founder and counsel input before it can be written down.
> `APPROVABLE_PERMISSION_VERSIONS` is the switch: if the founder or counsel
> decides even this resolved consent basis is not enough, removing the string
> from that list makes every approval fail closed with `permission_unavailable`
> rather than fabricate an acceptance, and the upload/refusal paths keep
> working. A regression covers that fail-closed behaviour. The stronger
> document arrives later as a NEW version without rewriting what anybody agreed
> to.
>
> **Known limits of slice 4.** There is no reviewer UI - the brand review routes
> are API surface nothing links to, exactly as slice 3's are, because the admin
> workspace is P0.7. The bytes live in the database behind the storage port
> (`DatabaseBrandAssetStore`), not in object storage; the port is deliberately
> transactional-only, so an external store needs its own reviewed two-phase
> design before it can implement it. An approved asset is never taken down - only
> replaced by a newer approved one - so there is no withdrawal path yet, which is
> part of the founder/legal question above. Objects belonging to superseded
> assets are kept rather than swept.
>
> **BLOCKER, founder/provider action — the deployed site cannot use any of this
> until it is configured.** Every auth route needs `AUTH_CSRF_SECRET`; without it
> `authContext()` refuses to build and the whole auth API answers 503. It is not
> set anywhere in the repository, which is why the reviewed P0.2 endpoints have
> never been reachable from the site. The deployment also needs the D1 `DB`
> binding to have the migration chain applied - the local dev database had no
> `rate_limits` table at all, so sign-up failed with `rate_limit_unavailable`
> until the chain was applied by hand. Both are now documented in `.env.example`.
> There is no migration-apply step in any script; that belongs with production
> configuration in P0.14.
> *Update 2026-09-24:* both are resolved for the Cloudflare founder preview (see
> the P0.14 note and the blocker list further down): `npm run cf:migrate`
> applies the chain, which is applied `0000`-`0018`, and `AUTH_CSRF_SECRET` is
> in the Worker's secret store. Neither is in the repository, nor ever will be.
>
> **Deferred to P0.4, unchanged:** mail delivery. Claim mail and account
> verification mail are queued into the reviewed outbox and can be drained, but
> no provider adapter exists, so both routes honestly answer 503 and the UI says
> so. Until then the manual-review fallback is the only path that completes.
>
> **Carried requirement from review round 1:** manual work-email review does NOT
> bypass the generic account-email gate, so a brand-new account still cannot walk
> the whole public journey while no verification delivery exists. Before the
> journey can be called fully testable on the public site, either the minimum
> transactional verification delivery comes online (P0.4) or an explicitly
> staging-only test mechanism is provided. **A production verification bypass
> must not be added.**
>
> **Localisation (updated 2026-10-06):** this slice shipped the account and
> onboarding screens English-only. They are now localised in all twenty languages
> by the flows catalogue slice recorded under "Resume point — Flows localisation"
> at the end of this file. The versioned legal wording (participation terms and
> the logo permission statement) is still English only and is still not
> translated by a catalogue edit.
>
> **P0.3 roles slice (Owner/Admin/Viewer consolidation), independently accepted
> at exact code HEAD `62288a9db01213626636314767a9947573564d50` on
> `claude/p03-company-roles` (PR #18) and merged to `main` as
> `d6ed35706535a17ae9639270b3ba4dcbe3a66b5d`, with post-merge CI run
> [35641703890](https://github.com/Petrkostal63/origin-trophy/actions/runs/35641703890)
> succeeded, covering `test`, `check`, `lint` and `build`.** The two commits
> between the accepted implementation (`6312664`) and this accepted HEAD are
> docs-only TASKS.md corrections (`dfcba0f`, `62288a9`) that fixed a stale claim
> about this slice's own SHA and CI status; no code changed between them. This
> slice does not add a new capability - every P0.3 slice since
> slice 1 has authorized Business writes against `memberships.role` - it
> consolidates the already-approved minimum roles into one canonical
> server-side role/capability boundary so later slices (payments, ranking
> eligibility, the admin workspace) have one place to import from instead of
> reimplementing the role check.
>
> **What changed, and what deliberately did not.** `lib/preseason/authorization.ts`
> now exports `WRITE_ROLES` (`["owner","admin"]`) and `canWriteAsRole`, and
> `authorizeCompany`'s write check reads that list instead of comparing against
> the literal `"viewer"`. `lib/preseason/company-workflow.ts`'s
> `COMPANY_MAY_WRITE_BRAND` - the SQL TOCTOU write guard the brand-asset slice
> introduced - now builds its `role IN (...)` clause from the same `WRITE_ROLES`
> array, so the in-memory check and the SQL guard cannot drift apart; a doc
> comment on the export says plainly that despite its brand-scoped name the
> fragment names no brand-asset table and is the canonical company-write guard
> future company-scoped writes should reuse. No behavior changed: `'owner','admin'`
> is exactly what the hand-written SQL said before, and every existing caller
> (`BrandAssetService`, `BrandAssetReviewService`, `CompanyWorkflow`) is
> untouched. The invariant this slice makes explicit and directly tested,
> rather than only incidentally exercised through brand-asset submission:
> persisted membership is authoritative; owner and admin may write; viewer may
> read but not write; a non-member, a member of a different company, a
> disabled/non-active account and a membership with no company-scoped
> `business_work_email_claims` row all fail closed, on both the read and the
> write path; and nothing here ever reads a role or identity from anything the
> browser sends - `accountId` is resolved server-side by the existing P0.2
> session boundary before any of this runs, exactly as every other P0.3 slice
> already requires.
>
> **Tests.** `tests/rules.test.ts` gains a `WRITE_ROLES`/`canWriteAsRole`
> consistency check and a read/write matrix over all three roles - owner, admin
> and viewer may all read (`write=false`); only owner and admin may write - plus
> the negative cases: no membership, a membership for a different company, a
> disabled account and a missing/mismatched claim, each refused on the read path
> exactly as they already were on the write path. `tests/company-roles.test.ts`
> is new and exercises `COMPANY_MAY_WRITE_BRAND` directly against a plain
> `companies` write, independent of `brand_assets`, to prove the guard is
> genuinely reusable rather than incidentally correct for the one feature that
> currently calls it: owner/admin write, viewer/stranger/other-company-owner
> refused, a withdrawn claim refused, and a disabled or non-active account
> refused. Two TOCTOU-conscious tests hold a service-shaped write - a real
> `authorizeCompany` pre-check followed by the guarded UPDATE, the same shape
> every writer in this codebase uses - at its transaction boundary and demote
> the role, respectively disable the account, in the gap between the check and
> the commit; both prove the guarded write affects zero rows, matching the
> TOCTOU protection already proven for brand-asset submission. Full local gate:
> 135/135 targeted Business/auth/rules/roles/repository tests, 326/326 full
> suite, `npm run check` clean, `npm run lint` 0 errors (3 warnings, all
> pre-existing in `tests/auth-http.test.ts` and
> `tests/auth-http-capabilities.test.ts`), `npm run build` complete. This exact
> SHA (`63126642b85afd9608b25b59c74c39c5e6dd7f0a`)
> has a GitHub Actions status check attached: run
> [35640762499](https://github.com/Petrkostal63/origin-trophy/actions/runs/35640762499)
> succeeded, covering `test`, `check`, `lint` and `build`. That is replayed CI
> evidence, in addition to, not instead of, the local gate above.
>
> **Explicitly out of scope, by instruction, not oversight:** invitation,
> member-management (adding/removing/changing a member's role), ownership
> transfer, any HTTP/UI surface, and payment/payout/live-provider behavior. No
> new route, page or component is added. `BusinessSubmissionService.submit`
> remains the only way a `memberships` row is created (the owner row written at
> materialisation), so there is still no way to reach `admin` or a second
> membership on a company at all in this codebase - that is member-management,
> deliberately deferred below.
>
> **Ownership/admin-transfer design note (not implemented).** The master plan
> requires supporting owner/admin transfer "without direct DB edits"
> (§6, Business) and lists it under account/participant lifecycle (§15). No
> transfer semantics are invented here; these are the invariants a future
> transfer slice must satisfy, recorded now so that slice does not have to
> re-derive them under review pressure:
>
> 1. **Atomic.** The old owner's demotion (or removal) and the new owner's
>    promotion happen in one transaction. A crash or a lost race must never
>    leave a company with the old state on one row and the new state on
>    another - exactly the winner-marker pattern `BusinessSubmissionService`
>    and `CompanyWorkflow.transition` already use for their own atomic writes.
> 2. **At least one effective owner survives every transition.** A company
>    with zero `role='owner'` memberships is unrecoverable through any
>    self-service path this codebase has, so the write that would produce that
>    state must be refused by the transaction itself (a CHECK-shaped condition
>    or an equivalent guard evaluated inside the write), not only by
>    application code that a second caller could bypass.
> 3. **Authenticated, server-side authorization, with audit.** Only the
>    current owner (or a platform operator, for the recovery path) may
>    initiate a transfer, decided the same way every other privileged write in
>    this codebase is decided - server-side, from the session-resolved
>    `accountId`, never from a client-supplied identity or role - and the
>    transition writes an `audit_events` row in the same transaction, exactly
>    like `CompanyWorkflow.transition` and `BrandAssetReviewService.decide`
>    already do.
> 4. **Stale concurrent intent is invalidated, not silently honored.** A
>    transfer initiated, then raced by a second transfer, a demotion, or the
>    target leaving/losing standing, must use a compare-and-swap the same
>    shape as the revision/claim-generation pins already proven in
>    `BusinessSubmissionService` and `CompanyWorkflow.transition` - the write
>    is gated on the exact state it was decided against, not merely on the
>    resulting state, so a lost race writes nothing rather than an
>    unauthorized or ABA-reachable result. See the P0.2C reactivation
>    ABA fix and the P0.3 slice 3 round-pin fix referenced above in this file
>    for the two concrete shapes that class of bug already took here.
> 5. **Never silently strand a Business.** A transfer target who is later
>    disabled, removed from the company, or never had a company-scoped
>    `business_work_email_claims` row must not be able to complete a transfer
>    that leaves the company owned by an account that cannot pass
>    `authorizeCompany` - the same claim requirement this slice's tests cover
>    for ordinary reads and writes applies to whoever ends up as owner.
> 6. **Founder decision genuinely needed, not yet asked:** whether a transfer
>    requires the incoming owner's acceptance (an invitation/accept step) or
>    takes effect unilaterally once the current owner authorizes it, and
>    whether an account may hold `owner` on more than one company
>    simultaneously - today's schema and `business_work_email_claims` model
>    does not forbid it, but no product decision has approved it either. Post
>    to issue #6 before implementing, not decided by this note.

> **P0.3 website slice (canonical `companies.website` column), DONE.
> Independently accepted at exact implementation HEAD
> `7f0181eba9a61c095bd4eab6dade8c85590531c1` on `claude/p03-business-website`
> (PR #19) - implementation `e9dc5f2` plus the wording correction `7f0181e` -
> with CI run
> [35644904169](https://github.com/Petrkostal63/origin-trophy/actions/runs/35644904169)
> against that exact SHA passing `test / check / lint / build` at 334 tests.
> Merged to `main` as `2b06653aed049a1868e726eb4db901c4655889a4`, with
> post-merge `main` CI run
> [35645243377](https://github.com/Petrkostal63/origin-trophy/actions/runs/35645243377)
> passing.** `website` has
> been collected and validated on the Business draft since slice 1
> (`websiteSchema` in `lib/business/onboarding.ts`: a full `http://` or
> `https://` address), but `companies` had no column for it, so the value was
> discarded the moment a draft materialised into a real business - recorded as
> a known limitation of slice 2 and again in slice 4's summary of where each
> P0.3 item stands. This slice closes exactly that gap and nothing else: no
> payments, ranking, support, email, ownership transfer, member management,
> legal terms, payouts or provider setup are touched.
>
> **Schema.** Migration `0017_company_website.sql` adds one nullable column,
> `companies.website text` - a plain `ALTER TABLE ... ADD COLUMN`, drizzle-kit
> generated rather than hand-written, because a nullable column with no CHECK
> needs no table rebuild and has none of the traps 0013/0014/0016 record. It
> carries no CHECK of its own, deliberately mirroring the sibling
> `business_application_drafts.website` column, which has never had one either:
> validation is the application layer's job (`websiteSchema`), consistent with
> how every other free-form draft field (`summary`, `sector`) is already
> handled. A company that existed before this column has `website = NULL` -
> never a fabricated value - exactly the same rule 0016 already applied to
> brand assets it could not honestly backfill.
>
> **Materialisation and resubmission.** `submissionStatements` in
> `lib/business/submission.ts` now selects `d.website` - the submitted website
> from the same submission-guarded draft row - into the company INSERT
> alongside the draft's other persisted columns, inside the same one-or-nothing
> transaction slice 2 already proved. `website` is not a claim-identity field
> (`CLAIM_IDENTITY_FIELDS` stays `["domain","workEmail"]`) and not an attested
> field (`ATTESTED_BUSINESS_DRAFT_FIELDS` stays unchanged) - changing it never
> locks the claim and never withdraws the representative attestation, exactly
> like `summary` already works. `resubmissionStatements`' company UPDATE now
> also sets `website` from the reopened draft, so a reviewer-requested
> correction can fix a wrong address the same way it already fixes `summary`.
> Nothing else about the resubmission guard - the revision/claim-generation
> compare-and-swap, the application-revision pin - changes.
>
> **Read exposure.** `lib/preseason/repository.ts`'s `companySelect` (the query
> behind `PreseasonRepository.board()`, which `lib/preseason/runtime.ts`'s
> `publicBoard()` calls and `app/companies/[slug]/page.tsx` already renders
> today, not merely a future hook) now selects `website`, and
> `lib/preseason/rules.ts`'s `Company`/`BoardRow` types carry it. This is the
> one canonical read `companies.website` reaches: `calculateBoard` already
> filters to `verification='verified' AND rankingEligible AND supportMinor>0`,
> so the value only ever reaches that response for a company that is genuinely
> approved, ranking-eligible and paid - never an unapproved draft or a
> `pending`/`rejected` company. A regression test confirms two companies'
> websites cannot cross onto each other's row through this read.
>
> **Deliberately not done: rendering it.** `app/companies/[slug]/page.tsx` is
> NOT changed. The master plan lists `website` among the fields the Business
> draft collects (§7) but, unlike the logo (which has its own explicit
> submission/approval/publication-consent workflow, accepted in slice 4), it
> names no public-profile or podium field called "website" anywhere in §2.7 or
> §10, and there is no reviewer decision analogous to brand-asset approval that
> says a website address may be shown to the public as-is, turned into a
> clickable outbound link, or treated as evidence of anything (domain
> ownership, safety, endorsement). Rendering it without that decision would be
> inventing public behavior the master plan does not authorize, which the
> operating rules forbid. **FOUNDER DECISION NEEDED, posted to issue #6:**
> whether/how `companies.website` should ever render on the public profile or
> podium - plain text, a clickable link (and if so with what `rel`
> attributes), or not at all until a moderation/reporting path exists for
> outbound links - and whether any additional validation (beyond the http(s)
> protocol check already enforced) is required before then. Until answered,
> the value is persisted and reachable only through the canonical service
> response above, exactly as this task requires.
>
> **Tests.** `tests/business-website-migration.test.ts` (2 tests) proves the
> migration preserves existing company rows with `website = NULL` and that
> `PRAGMA foreign_key_check`/`integrity_check` stay clean, following the same
> pattern as the 0014 migration tests. `tests/business-website.test.ts`
> (6 tests) covers: the submitted website reaching the company on first
> materialisation; a draft that never set one materialising `website = NULL`
> rather than an invented value; an invalid address (no `http`/`https`
> protocol) refused at draft-save time before anything is written; a
> reviewer-requested resubmission correcting the company's website exactly as
> it already corrects `summary`, without disturbing an existing attestation;
> a legacy company row exposing `website = NULL` rather than fabricating one;
> and two companies' websites never leaking onto each other's row, checked
> both by direct read and through the canonical public
> `PreseasonRepository.board()` response after both companies are approved,
> made ranking-eligible and paid. `tests/rules.test.ts` and `tests/share.test.ts`
> were updated for the widened `Company`/`BoardRow` type. Full local gate:
> 8/8 targeted website tests, 334/334 full suite, `npm run check` clean,
> `npm run lint` 0 errors (3 warnings, all pre-existing in
> `tests/auth-http.test.ts` and `tests/auth-http-capabilities.test.ts`),
> `npm run build` complete.

> **P0.3 payment-step slice (master-plan step 16, "approved business unlocks
> payment step"), DONE. Independently accepted at exact implementation HEAD
> `3d6e3928c53b827555e40cc8168829c71d3c84d2` on `claude/p03-payment-unlock`
> (PR #20) - the implementation `13218e7` plus the review-round-1 panel fix
> `3d6e392` - branched from `main` at `2b06653`, with exact-SHA PR CI run
> [35688054932](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688054932)
> passing 357 tests plus `check / lint / build`. Merged to `main` as
> `c1cbfec7cdd3a5bf98c46fe563f9eea1d2cf7727`, whose tree is byte-identical to
> the accepted HEAD, with post-merge `main` CI run
> [35688240255](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688240255)
> passing.** Step 16 is the last step of the master
> plan's `/join` workflow (§7) and the only one nothing in this repository had
> ever evaluated: `/join/business` carried a static "Payment step - opens once
> the application is approved. Not available yet." panel that asked the server
> nothing, so an approved Business and a rejected one were shown the same
> sentence.
>
> **This slice builds the BOUNDARY, not the payment.** It creates no payment
> order, no support record, no ledger entry, no rank credit, no Founding Ten
> status and no provider event; it introduces no pricing rule, changes none of
> the accepted P0.1 pricing config, adds no provider integration, shows no
> amount and adds no checkout control of any kind. There is no POST route in
> it. All of that is P0.5 and is deliberately left there.
>
> **One rule, in two forms that cannot drift.** `lib/business/payment-step.ts`
> exports `PAYMENT_STEP_UNLOCKED`, the rule as a SQL predicate, and
> `BusinessPaymentStepService.readiness`, the same rule read back for a screen
> together with the reasons it is shut. The service does not re-derive the
> unlock in TypeScript and hope the two agree: it EVALUATES the predicate and
> takes the SQL answer, narrowing it with the explanatory reasons and never
> widening it, and a regression walks the whole 6x4x4x4 state cross product
> asserting the two never disagree.
>
> **What opens it, and only what opens it:** the application is genuinely
> `accepted` (written only by `CompanyWorkflow.transition` under the platform
> reviewer role, so `submitted`, `under_review`, `changes_requested`,
> `rejected` and a missing application are all shut); the company is
> `verification='verified'`, so a later revocation shuts it again; and the
> canonical participant behind the company is a live Business -
> `type='business'`, lifecycle `active`, verification `verified`, moderation
> `clear`. That last clause is what makes **"no Person participant can reach the
> Business payment step"** a property of the query rather than of a convention:
> the only join in is `business_participants`, and the type is checked on the
> participant row the join lands on.
>
> **Deliberately NOT part of the rule.** `ranking_eligible` is excluded:
> eligibility is an operator decision about appearing on the board and comes
> after payment in the master plan's flow, so requiring it would make payment
> depend on what payment leads to. `publication_state` is excluded because it is
> about public visibility, not about whether an approved Business may pay.
>
> **TOCTOU, for the checkout that does not exist yet.**
> `COMPANY_MAY_START_PAYMENT` composes the canonical company-write guard
> `COMPANY_MAY_WRITE_BRAND` (consolidated by the roles slice, so the
> Owner/Admin write boundary and Viewer's read-only status come from
> `WRITE_ROLES` and not from a second copy) with `PAYMENT_STEP_UNLOCKED`.
> Nothing in this slice writes through it - it exists so the P0.5 checkout
> cannot be written without it, and so the property is provable now. Eight
> TOCTOU cases hold a service-shaped write at its transaction boundary, with a
> real `authorizeCompany` pre-check and a real readiness read in front of it,
> and then in the gap demote the owner to viewer, disable the account, withdraw
> the company-scoped `business_work_email_claims` row, remove the membership,
> send the application back for changes, revoke the company's verification,
> retire the participant and retype the participant as a Person. Each leaves the
> guarded write affecting zero rows.
>
> **Authorization is server-side and fails closed.** The read path of the
> reviewed company gate decides who may even ask: an enabled account whose
> lifecycle is `active`, a membership on THIS company, and the company-scoped
> work-email claim. A stranger, another company's owner, an unknown company, a
> withdrawn claim, a membership that moved to another company and a
> disabled/deactivated/deletion-requested account all get the same `forbidden`,
> so the route cannot be used to discover which companies were approved.
> `accountId` is resolved by the reviewed P0.2 session boundary before any of
> this runs; the HTTP route derives the company from the account's own
> application and the service authorizes it anyway, and an HTTP regression
> proves a `companyId` in the query string, in a header and in the body changes
> nothing.
>
> **Role reporting is separate from the unlock, on purpose.** `unlocked` is a
> fact about the COMPANY, so a Viewer-role member sees it truthfully;
> `roleMayPay` is a fact about the PERSON and is false for Viewer, so the panel
> tells a Viewer they are read-only instead of showing them a step they could
> never use.
>
> **The UI stays honest about what is still missing, including for an approved
> company.** `components/payment-step-panel.tsx` is a plain server component
> with no control on it. Alongside the company's own unlock it always reports
> `PAYMENT_PLATFORM_GAPS`, which are OUR gaps and not the applicant's:
> `checkout_not_implemented` (P0.5 owns the provider adapter, server-side
> checkout, the webhook that is the confirmation source of truth and the
> support-ledger posting - none of it exists, so no control here takes money)
> and `payment_terms_not_recorded` (`applications.terms_version` records
> `SUBMISSION_DISCLOSURE_VERSION`, which is deliberately not a Terms of
> Service, and the refund/cancellation terms are still a P0.11 founder/legal
> item, so charging anybody now would be taking money under terms nobody
> wrote). The panel also says plainly that no price is shown on purpose, and
> that nothing has been ordered, charged or reserved. `/join`, which has no
> company in hand, gets the static version of the same two facts.
>
> **Known limits of this slice, written down rather than implied.** The HTTP
> read derives the company from the account's own application draft, exactly as
> the brand-asset read does, so a member who is not the original applicant has
> no route to it - member management does not exist yet, so no such member can
> exist either, and the service already takes a company id for when it does. No
> entry tier, amount or currency is calculated or displayed; that is the P0.5
> item "calculate configured Business entry tier server-side", and quoting a
> figure before checkout exists would not be binding.
>
> **Review round 1 (Codex, on this branch) raised three corrections, all fixed
> here:**
>
> 1. **The panel collapsed "no company yet" and "could not read the payment
>    step" into one screen.** `companyId===null` and `payment===null` were a
>    single branch rendering "this opens once the application has been submitted
>    and a reviewer has approved it" - but `readPaymentStepFor` returns null for
>    a transient failure too (the `DB` binding missing, the query throwing, the
>    gate refusing an account disabled mid-session), so a company that HAD been
>    submitted, and possibly approved, was told about its own record something
>    that was false. The two are now separate states behind an exported pure
>    function, `paymentPanelState`, which returns `pre_submission`, `unavailable`
>    or `resolved`. The `unavailable` rendering says the step could not be read
>    and to reload, and deliberately renders nothing else: no Locked/Unlocked
>    pill, no blocker list, no platform gaps and no role line, because the panel
>    received no decision and may not invent one in either direction.
>    `tests/payment-step-panel.test.ts` (6 tests) covers the pure boundary and
>    the real rendered component - bundled with esbuild exactly as
>    `tests/brand-asset-panel.test.ts` already does - and asserts the negative
>    cases against HTML-escaped copy so an apostrophe cannot make them pass for
>    the wrong reason. Restoring the collapsed branch fails two of them.
> 2. **TASKS.md understated the PR #19 evidence.** It said the merge was read
>    from git history and that the review verdict and status checks were not
>    replayed because the worktree had no authenticated GitHub access. That was
>    wrong: PR #19 was independently accepted at exact implementation HEAD
>    `7f0181eba9a61c095bd4eab6dade8c85590531c1`, exact-SHA CI run
>    [35644904169](https://github.com/Petrkostal63/origin-trophy/actions/runs/35644904169)
>    passed 334 tests plus check/lint/build, the merge is
>    `2b06653aed049a1868e726eb4db901c4655889a4`, and post-merge `main` CI run
>    [35645243377](https://github.com/Petrkostal63/origin-trophy/actions/runs/35645243377)
>    passed. Both the P0.3 status block and the website slice block now record
>    that, and the false unavailability statements are gone.
> 3. **The Owner/Admin line let a role sound sufficient.** "Your role on this
>    company will let you start the payment once checkout exists" reads as though
>    the role is the operative condition. It is necessary and never sufficient,
>    so the line is now split by `unlocked`: while the company is locked it says
>    the role does not unlock anything by itself and the step stays shut for
>    every role until a reviewer approves it; once unlocked it says the approval
>    is only one of the conditions and the remaining ones are ours. The Viewer
>    line likewise now states that being an Owner would not be enough either. A
>    test asserts all three.
>
> **Local gate at the accepted `3d6e392`:** 23/23 targeted payment-step tests
> (13 service/guard/TOCTOU + 4 HTTP + 6 panel), 357/357 full suite,
> `npm run check` clean, `npm run lint` 0 errors (3 warnings, all pre-existing
> in `tests/auth-http.test.ts` and `tests/auth-http-capabilities.test.ts`),
> `npm run build` complete with `/api/business/payment-step` present. Unlike the
> earlier slices, this gate is not local-agent evidence only: PR CI run
> [35688054932](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688054932)
> ran against that exact SHA and passed 357 tests plus `check / lint / build`,
> and post-merge `main` CI run
> [35688240255](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688240255)
> passed on `c1cbfec`.
>
> **Acceptance of this slice does NOT let the checklist item "Ensure approved
> Business unlocks correct payment step" be checked.** The unlock boundary is
> implemented, tested and now independently accepted and merged, but the payment
> step it unlocks does not exist until P0.5, and no P0.3 item is checked before
> the whole block is independently accepted.

> **P0.3 onboarding-UX audit slice, DONE, independently accepted and merged.**
> Accepted at exact reviewed HEAD
> `db1d3e3305d42dc44a3baa3987e3ec8f4eb83d41` on
> `claude/p03-onboarding-ux-audit` (PR #22), with exact-SHA PR CI run
> [35692910590](https://github.com/Petrkostal63/origin-trophy/actions/runs/35692910590)
> passing, and merged to `main` as
> `4b5feda6ad08a85ef3c15d28a93db8dc2f789c3f`, with post-merge `main` CI run
> [35708133980](https://github.com/Petrkostal63/origin-trophy/actions/runs/35708133980)
> passing. It branched from `main` at
> `c8d87fd64de9f2f25f2b075bedcc67d26cb163c9` (PR #21's merge). It audits only
> the existing journey surfaces - shared navigation plus `/join`, `/sign-in`,
> `/sign-up`, `/verify-email`, `/join/business`, `/join/business/verify` - for
> dead or untruthful controls and accessibility basics on them; it is not the
> P0.9 site audit. It changes no product rule, schema, migration, API route,
> auth/session/authorization semantics, mail behaviour, payment/P0.5, ranking,
> People code or production configuration, adds no terms/disclosure or
> ownership-transfer semantics, and leaves `/join`'s People card
> non-interactive. Seven defects, each provable from the code as it stood:
>
> 1. `/join` chose its Business call to action from whether a draft row existed,
>    so a submitted, closed application - and one a reviewer had sent back -
>    both read "Resume". `businessJoinStep` derives the step from the
>    `submitted`/`editable` facts `viewOf` produces.
> 2. `/sign-up` showed "Something went wrong. Nothing was saved." for a
>    credential `handleSignUp` refuses with `invalid_request` - which attempts
>    the request and rejects the input without persisting anything, not what
>    that sentence says and nothing to act on. The form now applies the rules it
>    already displays before posting, names and focuses the offending field, and
>    maps `invalid_request` to a message naming both candidates; the address
>    format rule stays solely on the server.
> 3. The token field wore its submit button's text, so `/join/business/verify`
>    announced it as "Confirm email" while page and button were about the
>    company work email. It has its own label now.
> 4. The attestation checkbox unticked itself visibly but never said why; the
>    new status explains the withdrawal, and the covered-detail list comes from
>    the server's `ATTESTED_BUSINESS_DRAFT_FIELDS`, not a second copy.
> 5. The manual-review button was disabled with its reason in another panel.
> 6. The header's only navigation landmark was named `t.rankings`, one of its
>    four destinations; removed, not renamed - a correct name needs a key in all
>    twenty catalogues.
> 7. `/join`'s decorative arrow sat inside a link's accessible name, reading an
>    internal policy link as external; `aria-hidden` now.
>
> Plus `aria-invalid` and `aria-describedby` on the credential and token fields,
> `aria-invalid` only on the draft fields; error states are covered through pure
> state contracts, there being no DOM harness here. **Gate:** 17 targeted tests,
> 374/374 full suite, `check` clean, `lint` 0 errors (the same 3 pre-existing
> warnings), `build` complete. **No P0.3 item is checked**, and nothing here
> touches what stays open behind P0.3: the real terms/disclosure record and
> ownership transfer, both founder/legal blocked.

> **P0.3 public-logo rendering slice, DONE, independently accepted and
> merged.** Accepted at exact reviewed HEAD
> `bbb990c79516a4d2311ec1792208bdb63c87c860` on
> `claude/p03-public-logo-rendering` (PR #23), with exact-SHA PR CI run
> [35711654811](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711654811)
> passing and independent approval recorded at
> https://github.com/Petrkostal63/origin-trophy/pull/23#issuecomment-5774342314,
> and merged to `main` as `1e89ace38a4daa55f8cf1f43be4ca8f0558be3c1`, with
> post-merge `main` CI run
> [35711961035](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711961035)
> passing. It branched from `main` at
> `4b5feda6ad08a85ef3c15d28a93db8dc2f789c3f` (PR #22's merge). It is the read
> side of slice 4's invariant and nothing else: the public company profile at
> `/companies/<slug>` now renders a company's APPROVED logo, and renders no
> logo at all in every other case. The founder decision recorded in issue #6 is
> what it implements - a Business that consented to public display and whose
> asset a reviewer independently approved has that logo shown publicly; a
> pending, rejected, superseded, legacy/unproven, missing or unreadable asset
> is never presented as the company logo.
>
> `BrandAssetService.publicLogo(companyId)` is the one public read, and it
> lives on the class that already owns `content` so that "public" cannot drift
> from "approved". It answers in two steps and both must say yes. The ROW:
> `state='approved'` plus the existing `SERVICE_WRITTEN` shape guard, so a
> legacy P0.1 row migration 0016 preserved cannot surface even if its state
> were hand-edited, and a pending REPLACEMENT is not special-cased - it is
> simply not the approved row, so an approved logo stays published while its
> replacement waits. Then the BYTES, through `content` itself: the object is
> fetched and re-hashed against the digest the reviewer approved, so a missing,
> tampered or otherwise unreadable asset produces `null` and the server-rendered
> profile emits no `<img>` at all, rather than a tag pointing at a URL the
> server already knows it cannot serve. `content` re-reads the row as it does
> so, which also closes the gap between the two reads. The cost is deliberate:
> a profile render reads and hashes an object of at most 256 KiB.
>
> It returns `PublicBrandLogo` - content path, width, height - a type that
> cannot carry a state, a digest, a review note, a storage key or a submitter,
> so none of those can reach public markup. `readPublicLogoFor` in
> `lib/business/server.ts` fails to "no logo" rather than taking the profile
> down. `components/company-logo.tsx` renders an `<img>` pointing at the
> existing hardened `/api/brand-assets/:assetId` route and nothing else, with
> `alt=""` because the company name is in the adjacent `<h1>`; that route stays
> the fetch-time guard behind the render-time one, and the empty alt keeps a
> failure between the two quiet rather than showing a broken glyph.
>
> **Out of scope, deliberately:** the ranking board and podium (P0.6 owns
> that), the stored `companies.website` (founder decision still open), and any
> change to product rules, schema, migrations, auth/session/authorization,
> review decisions, payment/support/ranking semantics, mail, ownership transfer
> or legal terms. No new i18n key was added: the slice needs none.
>
> **Gate:** 14 targeted tests, 388/388 full suite, `check` clean, `lint`
> 0 errors (the same 3 pre-existing warnings), `build` complete. **No P0.3 item
> is checked** - "Collect website, description and approved public profile
> fields" and the logo item stay open until the whole block is accepted.

> **P0.3 Business participation terms slice — DONE, independently accepted and
> merged.** Exact accepted HEAD `331cf07022a7c836d25f144fba00be5f4116cfe2`
> passed GitHub CI run
> [35774652638](https://github.com/Petrkostal63/origin-trophy/actions/runs/35774652638)
> and merged as `a8e87f588a06f3d0893ad6f7bd79a9ea4089ace7` (PR #25).
> No P0.3 checklist item is checked until the whole block is accepted. Branch
> `claude/p03-business-participation-terms`, branched from `main` at
> `58e55e9e97e9732dea1e0011f489bbbc8131fa2b` (the merge of PR #24). It closes
> the implementation side of "Record acceptance of current terms/disclosures
> with version/timestamp"; that item stays unchecked until an independent
> review accepts it, and counsel review of the whole legal surface stays a
> P0.11 launch gate that this slice does not touch and does not claim.
>
> **The founder decision this implements.** Short, plain, honest conditions
> that describe the product as it is. Origin Trophy publishes approved Business
> profiles and a Sponsored Ranking, and the terms say so in those words. The
> public document makes no claim about lawsuits, complaints or its own legal
> review status; those are not product conditions and counsel review remains
> tracked here as a launch gate. The terms invent none of the following, because none has been
> drafted, decided or reviewed: operator legal identity, governing law,
> jurisdiction, arbitration, indemnity, liability waiver or cap, consumer
> classification, payment/refund/cancellation rules, privacy boilerplate, or
> any right beyond the publication this product already performs.
>
> **One canonical source, so the visible text and the recorded version cannot
> drift.** `lib/business/participation-terms.ts` holds the version, the title,
> the lead, six numbered sections, the outside-scope section, a short summary
> made from the same sentences and the checkbox statement. `/policies/terms`
> renders that module; the submit panel renders the canonical summary, statement,
> version and a safe new-tab link to that page; the draft contract returns those
> same values from the API;
> and the version the server records is the same constant. A test asserts that
> neither the page nor the form contains a second copy of the version string or
> of the wording.
>
> **`/policies/terms` is no longer marked as a pre-launch draft**, because the
> document it publishes now exists and people are asked to accept it. Every
> other policy page - privacy, commercial disclosure, pre-season rules,
> refunds/cancellation, verification - still carries the draft banner, and a
> test holds that, because none of them has been written. The accepted terms
> page renders only the canonical document and does not append a second localised
> policy summary.
>
> **The acceptance is evidence, not a browser claim.** The request carries only
> the answer to "did you accept, and to which version", and both fail closed:
> anything other than literal `true` is `terms_acceptance_required`, and
> anything other than the exact current version - absent, wrong type, made up,
> or a version that was current when the page loaded - is `terms_version_stale`
> (409, with the current version named so the client can say what to read
> again). Who accepted comes from the session and never from the body; when,
> what and for which application are SELECTed out of the winning row inside the
> transaction.
>
> **Independent review corrections.** A replay of an already completed,
> non-editable submission is answered before current-terms validation, so a
> later version change cannot turn the same successful operation into a demand
> for a new acceptance. Every request that can actually submit or resubmit still
> requires the current version. Acceptance account ids and audit actors are
> derived from the winning application's `applicant_id`, and a resubmission's
> winner update requires that applicant to be the authenticated account. A
> mismatched durable owner therefore leaves the application, company,
> participant, open change request, acceptance and audit trail untouched.
>
> **Schema: migration 0018, one new table, `application_terms_acceptances`.**
> Append-only, one row per submission ROUND, so a resubmission is evidenced
> separately rather than overwriting a single timestamp. The row is INSERTed
> conditionally on an `applications` row carrying the exact mutation id that
> this submission's winning statement wrote, so an acceptance exists only where
> a submission actually happened; a losing, stale or replayed attempt records
> nothing. Two unique indexes state the invariants in the database rather than
> in the service: one acceptance per (application, revision), and one per
> winning mutation. A CHECK rejects an empty or oversized version.
> `applications.terms_version` is preserved and now records the accepted
> participation-terms version, written by the same statement from the same
> constant, so anything reading that column keeps working and cannot disagree
> with the rows in the new table.
>
> **Atomicity.** The acceptance and its audit event are part of the submission's
> own transaction. A test injects a storage failure on exactly the acceptance
> INSERT and asserts that the company, the participant, the Business link, the
> membership, the work-email claim, the application, its audit trail and the
> mark on the draft all roll back with it: a business whose acceptance was never
> written must not exist.
>
> **Nothing commercial moved.** `PAYMENT_CHECKOUT_AVAILABLE` is still `false`
> and both `PAYMENT_PLATFORM_GAPS` are still reported, including
> `payment_terms_not_recorded` - the participation terms say explicitly that
> they are not payment terms and that a price plus separate payment, refund and
> cancellation terms must be shown and accepted before any charge, and those
> separate terms still do not exist. A test holds the gap and holds that the
> document itself is the reason it is still honest.
>
> **Nothing is conflated.** Generic account-email verification, Business
> work-email verification, the representative attestation
> (`ATTESTATION_VERSION`, on the draft), the logo confirmation
> (`BRAND_ASSET_PERMISSION_VERSION`, on the asset) and this terms acceptance
> remain five separate facts with five separate records. The terms say the
> attestation is still required and do not restate it; section 3 points at the
> logo confirmation and grants nothing beyond it. Tests hold that a submission
> with the terms accepted but the attestation withdrawn is refused, and the
> reverse.
>
> **`SUBMISSION_DISCLOSURE_VERSION` is retired rather than kept beside the new
> one.** It identified the short in-product disclosure shown next to the submit
> button and was what `applications.terms_version` recorded while no real
> document existed. The participation terms now cover that ground explicitly
> and are what the applicant actually accepts, so keeping two version strings
> for the same moment would be the drift this slice exists to remove. The
> submit panel now shows a short selection of exact sentences from the canonical
> terms rather than a separately maintained disclosure. Applications
> submitted before this slice keep the older string and gain no acceptance row,
> and a test holds that they are never retroactively claimed to have accepted
> these terms.
>
> **The checkbox.** Distinct from the attestation, immediately before the
> submit/resubmit control, unticked on arrival and after every accepted
> submission - never seeded from the draft, on a first submission or a
> resubmission - and the submit control is disabled until it is ticked, with
> the reason on screen beside it. One predicate (`maySubmit`) drives both the
> `disabled` and the click guard, for the reason `canSubmitDraft` exists.
>
> **Known limits, written down rather than implied.** The document is English
> only, deliberately: inventing nineteen translations of conditions people are
> asked to ACCEPT, with no counsel-reviewed text and no native reviewer, would be
> worse than one honest language. (The copy AROUND it - the labels, the link, the
> acceptance prompts - is now localised; the statement and summary points are
> rendered verbatim and marked `lang="en"`.) The client holds the version as a
> compile-time constant, so a version change takes effect for open pages on the
> next deployment and any older page is refused rather than silently recorded.
> There is still no reviewer UI, no checkout, and no ownership transfer, and
> none of those is touched here.
>
> **Final gate:** 9/9 targeted policy/form tests, 414/414 full suite, and
> 240/240 localized HTTP page checks plus the saved-language override,
> `npm run check` clean, `npm run lint` 0 errors (the same 3 pre-existing
> warnings in `tests/auth-http.test.ts` and
> `tests/auth-http-capabilities.test.ts`), `npm run build` complete, and
> `npm run db:generate` reporting no schema drift. Initial candidate
> `dc358fdfcbb881e635d54374a4d7d3695541676f` passed CI run
> [35758702409](https://github.com/Petrkostal63/origin-trophy/actions/runs/35758702409);
> independent re-review found a stale localization check and handoff copy.
> Commit `331cf07022a7c836d25f144fba00be5f4116cfe2` fixed both and
> passed exact-SHA CI run
> [35774652638](https://github.com/Petrkostal63/origin-trophy/actions/runs/35774652638).
> Final independent review accepted that exact HEAD.

> **P0.3 native-navigation compatibility mitigation.** On a built local Worker
> preview of `main`, clicking the homepage `next/link` to `/join` left the URL
> at `/` and the vinext `1.0.0-beta.5` link chunk logged
> `TypeError: e is not a function`, while a direct `GET /join` returned 200.
> The upstream cause is not established here. Every first-party link now
> renders through `components/site-link.tsx` (`SiteLink`), a plain `<a>` the
> browser navigates by itself; all 14 former `next/link` files are migrated with
> href, label, class, aria, title and `translate` unchanged (company-row hrefs
> now `encodeURIComponent` the slug, which is identical for every valid slug).
> `SiteLink` accepts only same-origin root-relative paths, by type and again at
> render. ESLint `no-restricted-imports` rejects `next/link`, and
> `tests/site-link.test.ts` holds the anchor markup, the href guard and that
> lint rule. Real-browser clicks on the branch's built local Worker preview
> reached `/join`, `/sign-in`, `/sign-up`, `/policies/terms`, and `/rankings`
> without link-chunk errors. Trade-off: navigation is a full document load, with no client-side
> transition or prefetch, until `next/link` is re-verified with real clicks on a
> Worker preview. No product copy, auth, payment, ranking, schema or provider
> change. No P0.3 checklist item changes; the block stays open on the
> ownership-transfer and public-website-display founder decisions.

- [x] Turn `/join` into a real resumable persisted Business application flow.
- [x] Require authenticated + verified email before business claim/application progresses.
- [x] Collect legal company data and public display name.
- [x] Collect official domain + work email.
- [x] Implement domain/work-email verification plus manual-review fallback.
- [x] Collect primary country and sector.
- [x] Collect representative attestation.
- [x] Collect website, description and approved public profile fields.
- [x] Implement logo/brand-asset submission and approval status.
- [x] Record acceptance of current terms/disclosures with version/timestamp.
- [x] Implement draft save/resume.
- [x] Implement submitted / under review / changes requested / approved / rejected states.
- [x] Implement reviewer-safe change requests and resubmission.
- [x] Implement minimum Owner/Admin/Viewer roles with server-side authorization.
- [x] Ensure approved Business unlocks correct payment step.
- [x] Add safe Business ownership/admin-transfer design for later operations. (2026-10-26, founder decision: operator transfer by audited terminal command `npm run company:transfer-owner`, unilateral, owning several companies allowed; `lib/business/ownership-transfer.ts`, docs/OPERATIONAL_ACCOUNTS.md. Self-service transfer UI later. Awaiting independent review.)
- [x] Do not implement bespoke ID-document storage unless explicitly approved.
- [ ] Run check/lint/build and commit.

## P0.3P — People at launch (founder decision, 2026-09-23)

The founder moved People into the launch (MASTER_PLAN §4, decision note).
After the intro a visitor chooses company or individual, both worlds are open,
and anyone who pays can be listed on their own world's board. P1's People
safeguards (§2.9, §14.2, §14.3) come with it; only the timing moved. The data
model already carries both participant types and separate ranking universes.

- [x] Entry choice after the intro: company, individual or "just looking", (Verified 2026-10-26: shipped: the intro dialog offers a company, an individual or just looking, and the choice is remembered (`/world/business`, `/world/person`); checked in the 2026-10-26 click-through.)
  remembered per visitor; a real dialog; no new account or right is created.
  In review (branch `claude/p0-entry-choice`).
- [x] People landing page `/people`: its own board shown empty and honest, (Verified 2026-10-26: shipped: `/people` shows its own empty board, its disclosure and name reservation; "Individuals" is in the header.)
  a People-specific disclosure (position is not a person's worth, talent or
  popularity), account creation as the one real step, "Individuals" in the
  header. In review (same branch).
- [x] **Founder answers (2026-09-23):**
  - The §2.4 Founding tiers stay as launch promotions (EUR 25 for the first 10,
    EUR 50 for 11–50), with EUR 100 as the standard minimum ("ano můžeme asi ty
    akce").
  - Individuals pay to be listed, minimum EUR 10; the founder asked whether
    another strategy would be better, and the recommendation was put to them.
  - **Approved: adults only (18+) at launch.** The founder had asked about 15;
    anything younger comes only after legal review, with parental consent and
    no paid ranking.
  - **Approved: a public display name of the person's choice.** A pseudonym is
    fine, the real identity is never public, nobody may impersonate anyone,
    and famous names need verification. The founder's concern was that some
    people will not want their name public.
  - Both were approved together with the voice and the entry choice ("jinak
    to dej že to schvaluji"), on the same day.
- [ ] **Voice, approved by the founder (2026-09-23): "the quiet club"**, the
  host of a place you do not walk into by accident. Short sentences and pauses
  ("Pódium je prázdné. Zatím."). No shouting and no exclamation marks. Dry wit
  aimed at the world, never at the visitor; some things left unsaid. Honesty
  as style ("Ano, pozici si tu můžeš koupit. Talent ne." stands above the
  sponsored disclosures, never in their place). Czech speaks as "ty"
  throughout. It appeals to exceptionality ("Většina lidí se jen dívá. Ty
  ne."), good timing rather than chance ("Jsi tu včas. To se nestává často."),
  and challenge ("Někdo bude první. Proč ne ty?"). No gambling language
  (§14.5) and no false scarcity or activity. The marketing surface is
  rewritten in all 20 languages; legal and policy texts stay sober;
  `tests/voice.test.ts` pins what can be checked. In review (branch
  `claude/p09-voice`). Still to write in this voice: notifications (overtaken,
  new #1), share cards, post-payment and error states, as those surfaces are
  built.
- [ ] People profile onboarding (critical: new tables and authorization):
  - 2026-10-26, branch `claude/people-profiles` (needs independent review): `person_profiles` (migration 0045), separate from company tables. The public name is the active reservation; country, field, 18+ and "this is me" attestations; nothing public until a reviewer approves; "ask for proof" for well-known names; at most 50 approvals per UTC day; every submit and decision in `audit_events`; the decision re-checks reviewer role, own-profile and revision inside the write. Form on `/people/reserve`, queue on `/review`. People board built (lib/people/board.ts; independent review approved after fixes). The People payment slice must create the `people-launch`/EUR person universe, or the board stays empty. Report path: the public People board tells anyone whose name is misused to write to office@ (20 languages); the operator release withdraws the entry. Portraits (migration 0046, lib/people/portrait.ts): optional photo of yourself, bytes checked like logos, reviewer approves (nothing vulgar, offensive or of someone else), public only with an approved entry (founder decision 2026-10-26). Still open: the privacy text row for profiles, and People payments (from EUR 10).
  `person_profiles` kept separate from company tables (§2.1); display name,
  country, category; 18+ and self-representation attestations; moderated
  portrait on the brand-asset pattern; report/claim path for impersonation.
- [x] **First-visit vision (founder request, 2026-09-23):** after choosing a world, (Verified 2026-10-26: shipped: the vision copy (`visionImagine`, `visionFree`/`visionTaken`) runs only when the board is readable.)
  "Picture it.", and at the end one claim that is true of the real board, which
  is one world ranking: "World number one is still free." or "World number one is
  taken. For how long?"; nothing is claimed when the board is unavailable. The
  visitor's country (from `cf-ipcountry`, read for the response and never
  stored) is only a heading above the vision; no claim names it or depends on
  it, since there is no country ranking (independent review of #37). The
  founder's first sketch started the visitor at 215th place, which would have
  invented 214 competitors on an empty board. Second round (founder: "the number
  of all people in the world counting down, to first place with YOU"): the big
  number is the world's population, shown as "≈ 8 200 000 000" and labelled
  "People on Earth" only while it is that number, falling through every order of
  magnitude to 1, then "Only one will be first.", and the "YOU" token drops onto
  01 with the gold rings and "Number one. Now keep it.". It is never a position
  or a count of anyone on our boards, and no other number appears but the
  podium's 01 to 03. Reduced motion shows the end state at once. In review
  (branch `claude/p09-vision`). The privacy text (P0.11) must name this country
  derivation.
- [ ] People board data path (person ranking universe) and public person profile.
  - Required before any person name is public (founder decision 2026-10-26, from docs/MARKET_ASSESSMENT.md section 11): moderation before a name appears, 18+ (already required for reservations), verification for names of well-known people, and a daily cap on new public names if moderation cannot run every day. Market People separately (its own self-ironic hook and channels), one to two weeks after the company launch.
- [x] Account deletion: automatic erasure 30 days after a deletion request (lib/auth/erasure.ts, run by the mail worker): credentials, sessions, tokens, identities, preferences, People entry and photo bytes, memberships and work-email claims removed; e-mail, People name and person participant anonymised; payments, support, ledger and audit kept. A sole company owner is held back until ownership is transferred. Held-back owners are listed in the operator overview (2026-10-27).
- [ ] Payments for both universes with configurable minimums (with P0.5).
  - 2026-10-26, branch `claude/people-payments` (needs independent review): People checkout from EUR 10 (lib/people/checkout.ts, migration 0047 with the `people-launch` EUR universes and pricing `people-eur-v1`). Only an approved entry under an active reservation pays; each payment is its own top-up order; reconciliation, ledger, refunds and the People board are the existing participant-based paths. Consumer payment terms keep the 14-day withdrawal (lib/people/payment-terms.ts); `PERSON_PAYMENT_TERMS_FINAL=false`, so only Stripe test mode opens until the founder approves them. No payment mail for individuals yet (payment mail is company-based). Founder decision 2026-10-27: support never moves to another name (the board counts only orders made since the current reservation); an entry removed for deliberate impersonation or a deliberate rule breach is not refunded beyond what the law requires, any other removal or name change is refunded in full (person terms `people-2026-10-27-v3`; AI review of #186: keeping a consumer's money as a sanction may be challenged under the EU Unfair Terms Directive and Civil Code §1813 ff.; the founder declined a lawyer, so the clause is reasoned, open to objection and keeps the 14-day withdrawal; AI review of #186: keeping a consumer's money as a sanction may be challenged under the EU Unfair Terms Directive and Civil Code §1813 ff.; the founder declined a lawyer, so the clause is proportionate, reasoned and open to objection, and the 14-day withdrawal stays; the operator overview flags credit that does not rank). Before live: confirm Stripe receipt e-mails; refund owed is shown in the operator overview.
  - **Founder decision 2026-10-26: People entry from EUR 10** (the minimum for an individual's entry; the amount is configurable in the person universe's pricing, not hard-coded). Market it with its own self-ironic hook (docs/MARKET_ASSESSMENT.md section 11).
- [ ] Retention mechanics from §2.7/§2.8: rank history, distance to overtake,
  overtaken/new-#1 events and notifications (with P0.4), share cards,
  profile showcase, badges.

## P0.4 — Production email system

> **Issue #39 (2026-09-24) is the working brief.** Google Workspace exists with
> the one account `office@origintrophy.com` and is never provisioned by code.
> Its aliases are approved but not created yet (see the P0.14 Workspace item).
> Transactional mail: Resend on
> `mail.origintrophy.com`, sender `Origin Trophy <notifications@mail.origintrophy.com>`,
> reply-to `support@origintrophy.com`. Planned slices: (1) mail config, versioned
> templates and the provider sender for the reviewed auth outbox; (2) the
> password-reset pages the reset mail links to; (3) the queue consumer Worker
> with a dead-letter queue, and the queue bindings on the app; (4) the verified
> Resend webhook and delivery-state events; (5) Business application mail.
> Real sending stays off until the gates in `docs/EMAIL.md` are met: the Resend
> domain verified (its DNS records need the founder's approval), the secrets in
> the Worker secret store, the queues and consumer live, and the webhook
> verified.
>
> **Slice 1 (PR #40, independently accepted at exact HEAD `7b59756` and
> squash-merged to `main` as `b125c8a`):** `lib/email/config.ts`
> names the real primary mailbox `office@origintrophy.com`, the only Workspace
> user (Admin console, 2026-09-24; the planned `petr@` was never created), and
> accepts, in production, only mail links for
> `origintrophy.com`, `www.origintrophy.com` and the founder preview
> `origin-trophy.petrko63.workers.dev`. `lib/email/templates.ts` holds eight
> versioned templates, as HTML and plain text, in English and Czech: account
> verification, password reset, work-email verification, a password-changed
> security notice, and application received / changes requested / approved /
> rejected. Every supplied value is escaped, only absolute http(s) links are
> rendered, and nothing external is loaded. `lib/email/auth-mail-sender.ts`
> implements the reviewed `AuthMailSender`: each purpose gets its page and
> template, the outbox delivery key is the provider idempotency key, and only
> provider acceptance (or a test capture) counts as sent; mail switched off
> leaves the row pending. An integration test drains the real outbox through the
> adapter, retries a throttled attempt under the same key, and completes the
> reset and the verification from the mailed links. No queue, secret, DNS or
> provider account is touched.
> *Revised after review:* a provider refusal of the message itself is typed as
> `PermanentMailRejection` and parks the outbox row as `failed` at once, while
> 429/5xx and unknown failures stay pending for a retry under the same key; the
> accepted row now stores its `template_version` (migration `0019`, one
> `ALTER TABLE ... ADD`), so a sent message names the exact wording it carried.
> A retried send is byte-identical: expiry is a fixed moment in UTC, not a
> countdown. Provider statuses are classified as retryable (429, 409, 5xx),
> configuration (401, 403, 404, 405) or permanent (any other 4xx).
>
> **Slice 3 (PR #42, independently accepted at exact HEAD `adc9f98` and
> squash-merged to `main` as `9ffa935`): the mail Worker and its queue.** `workers/mail/index.ts` is a separate Worker,
> `origin-trophy-mail`, and the only one that holds the mail secrets
> (`AUTH_MAIL_ENVELOPE_KEY`, `RESEND_API_KEY`). The web application only writes
> intents to the one queue `origin-trophy-mail`.
> `lib/email/mail-consumer.ts` does the rest:
> - it prepares each intent with the reviewed method for its kind, once, however
>   often the queue delivers it;
> - it acknowledges every settled intent, and retries a failed preparation after
>   30/60/120/240 s, until the queue's dead-letter queue takes it;
> - it drains the outbox after each batch and once a minute. A failed mail waits
>   30 s, 1, 2, 4, 8 and then 15 minutes between attempts, and is parked as
>   `failed` after 8 attempts (`failExhaustedAuthMail`; the backoff is an option
>   of `deliverPendingAuthMail`, so its existing callers are unchanged).
>
> The Worker refuses to half-work: without the database, a valid mail
> configuration with sending on, or the envelope key, it prepares and sends
> nothing, and the batch goes back to the queue. `deploy/cloudflare.*.json`
> gain a `mail` section, committed with `MAIL_ENABLED` `"false"`. The overlay
> writes the mail Worker's config (`dist/mail/wrangler.<phase>.json`) and gives
> the application its three queue bindings only while `MAIL_ENABLED` is
> `"true"`. That variable is the one switch; the overlay refuses a combination
> `lib/email/config.ts` would refuse. Creating the queues, deploying the Worker
> and setting its two secrets are founder steps (`docs/DEPLOYMENT.md`, "The
> mail Worker"). The integration slice below wires slice 4's suppression and
> slice 5's application-mail pass into this Worker's drain.

- [x] Implement provider-neutral transactional mail service with Resend adapter. (Verified 2026-10-25: Resend adapter, lib/email/delivery.ts.)
- [x] Implement persisted email outbox/event model with template version, provider ID, idempotency, retry and delivery state. (Verified 2026-10-25: outboxes with template version, provider id, delivery key, retries, delivery status.)
- [x] Implement local/test capture mode that cannot accidentally email arbitrary real users. (Verified 2026-10-25: capture provider for .test recipients.)
- [x] Implement HTML + plain-text templates for account/security emails. (Verified 2026-10-25: 23 templates, HTML + text.)
- [x] Implement Business application/verification emails. (Verified 2026-10-25: application mail outbox.)
- [x] Implement payment/support/ranking emails. (Ranking part awaiting independent review.)
  - [x] Payment/support mail: entry confirmed, top-up confirmed, refund/chargeback, projected from committed `payment_events` into `payment_mail_outbox` (migration 0038), live orders only (test only under capture). Awaiting independent review.
  - [x] Ranking notifications: `ranking_overtaken`, `ranking_entered_top_three`, `ranking_new_number_one`, `ranking_left_top_three`, projected from rank events in `participant_events` into `ranking_mail_outbox` (migration 0039), current verified company members only, live boards only (test only under capture), `ranking` preference respected. Awaiting independent review.
- [x] Implement support/contact confirmation email. (Founder decision 2026-10-26: no contact form at launch; people write to office@origintrophy.com, linked in the footer on every page and on /how-it-works. A support chatbot comes later; the `support_request_received` template stays unused until then.)
- [x] Implement separate newsletter consent model and confirm/welcome templates. (Verified 2026-10-25: waitlist double opt-in confirmation (newsletter_confirmation).)
- [x] Implement working unsubscribe/preferences path affecting marketing only. (Verified 2026-10-25: /waitlist/unsubscribe.)
- [x] Implement provider webhook verification + delivered/bounce/complaint/suppression updates. (Verified 2026-10-25: verified Resend webhook, suppressions.)
- [x] Rate-limit/dedupe ranking movement notifications. (One row per event and member; at most one mail per member and company per 12 h, most important movement first; the rest recorded as `skipped` with a reason. Awaiting independent review.)
- [x] Add admin visibility for delivery/failures and safe resend. (Verified 2026-10-25: /review/overview: failures, suppressions, resend (#172).)
- [x] Add non-secret env placeholders for sender/reply-to/base URL/enabled flag. (Verified 2026-10-25: .env.example.)
- [x] Document Google Workspace setup: primary `office@origintrophy.com` (the one existing user); aliases `hello@`, `support@`, `billing@`, `legal@` (approved 2026-09-24, created and tested 2026-09-25); optional non-public `admin@`. (Verified 2026-10-25: docs/EMAIL.md.)
- [x] Document Resend subdomain `mail.origintrophy.com` and SPF/DKIM/DMARC/domain-verification gate. (Verified 2026-10-25: live since #140.)
- [ ] Run check/lint/build and commit.

> **P0.4 slice 2 (PR #41, accepted and merged to `main` as `dbfc2ce`): the
> pages a reset mail and sign-in lead to.** Until now the reviewed reset endpoints had
> no screens. `/forgot-password` asks for the email and answers exactly as the
> endpoint does: the same "if that address belongs to an account" message for
> every address, a plain "email delivery is not switched on yet" on 503 (which
> is the truthful state until the mail queues exist), rate limits and offline
> said as such. `/reset-password?token=…` takes the code prefilled from the link
> (still editable for a mangled URL) and a new password (at least 12
> characters, `autocomplete="new-password"`); one refusal covers a used,
> expired or superseded link and offers a new one; success says every session
> was signed out. The page sends no Referer (`no-referrer` metadata), because
> the code is in its URL. Sign-in links to the reset. English, like the other
> account flows.

> **P0.4 slice 4 (PR #43, branch `claude/p04-mail-webhook`, rebased onto `main`
> `9ffa935` after #42, in review): the verified Resend webhook and delivery
> state.** `POST /api/webhooks/resend` checks the
> Svix signature on the raw body before parsing anything: HMAC-SHA256 with
> `RESEND_WEBHOOK_SECRET`, constant-time compare, a 5-minute window, and a
> 256 KiB limit.
> - Each authentic event is kept once under its `svix-id` (migration `0020`,
>   `mail_webhook_events`), without any address or subject.
> - The event moves the outbox row's new `delivery_status` forward only.
> - A bounce is read by Resend's three classifications, and only `Permanent`
>   (a hard bounce) makes the row `bounced` and adds the address to
>   `mail_suppressions`. `Transient` is a `delivery_delayed`, `Undetermined` a
>   `failed`, and a missing or unrecognised type is read as undetermined:
>   none of them suppresses. Suppressing on a guess would cut a member off from
>   their own password reset.
> - A provider suppression does add the address.
>   `AccountService.cancelSuppressedAuthMail` then cancels pending account mail
>   to it. A complaint is recorded but does not block account mail.
>
> The migration only adds (two tables, two columns, two indexes); nothing is
> rebuilt. To finish, the founder registers the endpoint in Resend, sets the
> secret on the application Worker, and decides the Access bypass for that one
> path (`docs/EMAIL.md`, gate 4). The integration slice below calls
> `cancelSuppressedAuthMail` from the mail Worker's drain.

> **P0.4 slice 5 (branch `claude/p04-application-mail`, stacked on slice 4, in
> review): Business application mail.** Received (on submission and
> resubmission), changes requested (with the reviewer's notes), approved and
> rejected.
> - `projectApplicationMail` turns committed `application.transition` audit
>   rows into `application_mail_outbox` rows (migration `0021`; a new index
>   `audit_action_time`). The reviewed submission, review and workflow
>   services are unchanged.
> - The audit id is unique in the outbox, so a transition is mailed at most
>   once. A transition that did not commit has no row and gets no mail.
>   Transitions older than a day are not mailed.
> - Picking up for review sends nothing, and the notes on an acceptance or a
>   rejection stay out of the mail.
> - `deliverPendingApplicationMail` sends with the account-mail rules
>   (idempotency key, byte-identical retry, backoff, 8-attempt cap, permanent
>   refusal parked). It cancels a disabled account's or a suppressed address's
>   mail first.
> - The webhook now applies reports to either outbox.
>
> **Wiring:** the integration slice below runs `projectApplicationMail` and
> `deliverPendingApplicationMail` from the mail Worker's drain.

> **P0.4 integration slice (branch `claude/p04-mail-integration`, stacked on
> slice 5, in review): the whole path, wired.** `MailServices` now carries the
> database and the application-mail sender, so the mail Worker's drain does all
> of it, after every queue batch and once a minute:
> - `drainAuthMail` parks exhausted rows, then **cancels mail to a suppressed
>   address before it sends** (slice 4's `cancelSuppressedAuthMail`), then
>   delivers what is due;
> - `drainApplicationMail` projects committed application transitions and sends
>   them (slice 5), under the same 8-attempt cap and the same backoff;
> - the two passes are independent. One failing leaves the other's work done,
>   and every queue message stays acknowledged either way, so nothing is
>   re-prepared and no token is minted twice.
>
> No schema change, no new secret, no route. `tests/mail-integration.test.ts`
> drives the real services end to end: a hard bounce stops the next reset mail
> before the provider is called; a real submission and change request become
> exactly two mails through the drain, one key each; a failing account drain
> leaves the application pass working and the queue messages acknowledged; and
> both outboxes share the one cap and backoff.
>
> **The OT look and livelier wording (2026-10-01, PR #84 on branch
> `claude/mail-ot-letter`, stacked on PR #83, awaiting review).** The founder
> asked for mail with the OT direction, the feel of a company and livelier
> words, and no space programme.
>
> - Every mail is set in one layout, `lib/email/layout.ts`: the site's night,
>   the orbit mark and wordmark, one card with a gold kicker (English and Czech
>   only), a heading set like the homepage's, and the site's gold button.
> - The mark is the only image. It is a 3.6 kB PNG (`lib/email/mark.ts`,
>   generated from `lib/email/mark.svg`) that `delivery.ts` attaches inline
>   under Content-ID `ot-mark`, so nothing is fetched to show it.
> - The English and Czech wording is rewritten in the site's voice, and every
>   template moved to `.v2`. The other 18 locales keep their translations until
>   they are rewritten.
> - Escaping, the link rules and the money/ranking meanings are unchanged
>   (`tests/mail-layout.test.ts`; `docs/EMAIL.md`, "The look").
>
> No checkbox changes. #79's renderer can adopt the layout with one call in
> place of its HTML.

> **Sign-up verification hand-off fix (2026-10-11, branch
> `claude/signup-verification-mail`, issue #6; awaiting independent review).**
> Founder-confirmed on the private preview 2026-10-07: after sign-up no
> verification mail arrived, but "resend verification" on `/account` did send
> one. Cause: `AccountService.signUp` only created the account and never gave the
> mail queue an intent (`handleSignUp` did not even pass the scheduler), so the
> working queue, consumer and provider had nothing to do. Fix: after the account
> batch commits, `signUp` schedules the same `email_verification_request` intent
> as resend (account id plus a fresh request id), so the consumer's existing
> atomic path (token, audit and encrypted outbox row in one transaction,
> idempotent by request id) serves both. Behaviour: no verification queue bound
> returns 503 before anything is created; a queue that refuses the intent returns
> the same generic 503 as resend (the account exists and the person can sign in
> and resend, and no 202 is promised); an already-registered address still
> returns the neutral 202 and schedules nothing. Residual, stated plainly: a
> queue outage is visible only on a new address, so it is a weak enumeration
> signal during an outage only. Not yet proven on the preview: a real sign-up
> mail through Resend after deploy. Tests:
> `tests/auth-signup-verification-handoff.test.ts`. No checkbox changes.
>
> Review follow-up (same branch). The two 503s now differ. No scheduler:
> `delivery_unavailable`, nothing created, copy "Registration is temporarily
> unavailable". Queue refused after commit: `verification_mail_deferred` (503,
> Retry-After 300), copy says the account exists and to sign in and resend, never
> to sign up again (a repeat returns the neutral 202 and sends no mail). Both
> strings are in all 20 catalogs (`flowAuthSignUpUnavailable`,
> `flowAuthVerificationMailDeferred`). A refused schedule logs
> `auth.signup.verification_schedule_failed` with the error name only.
>
> Accepted residuals, recorded on purpose:
> 1. Timing: a new address pays one extra queue round trip that an existing
>    address does not; mitigated by the sign-up rate limits.
> 2. Outage-only 503 oracle: while the queue is down only new addresses get a
>    503. Preferred over a dishonest 202 that promises mail which will not come.
>    Suggested, not built: a metric or alert on sign-up schedule failures (the
>    log line above is the hook), so an outage is noticed by operators.

## P0.5 — Business payments, support ledger and launch pricing

> **Payment-line audit corrections — 2026-10-07, codex/p05-preview-integrity:** full main-to-top-ups review found top-up authority/SQL-expiry, lost-top-up-dispute scope and re-entry audit replay gaps. This branch integrates pinned narrow corrections #113 (2aa4d6e), #116 (3083ad3), #117 (63fbf96) and #119 (9739bd1), then repairs those remaining findings. Entry/top-up handoffs now carry current authenticated account, company/participant standing and original-session guards at hold extension, pre-provider and canonical response checkpoints, with strict execution-clock expiry. Company-wide lost entry/top-up disputes require an audited operator approval. Approval/replay requires the canonical complete audit pair in the same guarded batch; conflicting or missing evidence fails closed. The HTTP top-up boundary returns 409 approval-required. Historical cap tests align their explicit SQL clock; native delayed-expiry regressions stay unmocked. Worker targeted tests:351/351; re-entry service/HTTP:49/49; payment HTTP:9/9. Full combined gates, actual CI and non-author exact-HEAD re-review remain required. No schema change, live money/payout, product pricing change, remote operation or deployment is claimed by these local repairs. Founder authorization controls final merge; production remains outside this task.


> **Checkout, test mode (2026-10-05), branch `claude/p05-checkout`, awaiting
> independent review; no box below is checked by it.** Server-side entry
> quote from the active pricing version (MASTER_PLAN 2.4's launch pricing,
> stored and audited by the first order while none is active), the minimum and the sponsored-ranking rule shown before
> paying, payment terms (a DRAFT for legal review) accepted and recorded per
> order, one guarded batch for order + terms + audit (who may pay and the
> tier's capacity decided inside it; unpaid orders hold their place for 35
> minutes and are resumed; a company whose checkout ended with a session open
> starts no other for an hour, in case its payment is still being confirmed;
> three entry checkouts per company per day), a Stripe test Checkout session
> (at least 30 minutes, extending a hold asked for late), and the return
> states on the company's page (a return confirms nothing). Not yet:
> reconciliation of verified provider state into payment events, the support
> ledger, the Founding Ten ordinal and the board; top-ups; live mode (needs
> the founder's Stripe account, final terms and explicit activation).
>
> **Reconciliation, test mode (2026-10-05), branch `claude/p05-reconcile`,
> stacked on `claude/p05-checkout`, awaiting independent review; no box below
> is checked by it.** A verified, recorded Stripe test event brings the order
> it names up to what Stripe holds now (read back from Stripe, never from the
> event): one cumulative payment state per change, and in the same batch the
> support record (source self), ledger entries that converge gross support,
> eligible rank credit, refunds and chargebacks on that state, the company's
> founding place (Founding Ten up to the badge limit; a full refund or a lost
> dispute removes it as if the company never joined - founder's rule,
> 2026-10-05 - while the ledger keeps the payment and the refund),
> and support_confirmed / support_reversed / founder_joined events. Refunds and
> open or lost disputes take rank credit back; a won dispute returns it. The
> same event twice, events out of order and two at once all converge on the
> latest state; a disagreeing provider state credits nothing and is audited
> for an operator. Test payments never reach the live board. Not yet: a
> scheduled sweep, the operator view (P0.7), rank-change events (P0.6),
> top-ups, live mode.
>
> One founding place per company: the first live paid order holds it. A
> second paid order of the same company, or a fully refunded order that is
> reinstated after another order took the place, still counts as support
> (real money, real rank credit) but gets no second place; the skip is
> audited as `founding.reinstate_skipped`. A fully refunded or lost-dispute
> order is released from the checkout hold at once. Re-entry after a lost
> dispute needing operator approval (founder, 2026-10-05) lands separately
> on `claude/p05-dispute-reentry`.
>
> **Top-ups, test mode (2026-10-05), branch `claude/p05-topups`, stacked on
> `claude/p05-reconcile`, awaiting independent review; no box below is checked
> by it.** A company that holds its confirmed founding entry adds promotional
> support: the same Owner/Admin authority decided inside the one guarded
> statement that writes the order (`lib/business/topup.ts`), the same payment
> terms accepted per order, the same Stripe test session, hold and settling
> window, and the same verified webhook -> `PaymentReconciler` -> ledger path
> (order kind `topup`; the column's CHECK already allowed it, so there is no
> migration). Before paying, the server shows current confirmed support, the
> company's position on the test board, the proposed amount and its
> PROVISIONAL position if confirmed (`provisionalRankEffect`; an equal total
> does not pass a company that confirmed it earlier), labelled as commercial
> visibility and as set only by confirmed support. Rank changes only when the
> reconciler books confirmed support; a refund or lost dispute on a top-up
> takes back only that top-up's credit, and a top-up order can neither create
> nor remove the founding place (reconciliation touches it for `entry` orders
> only). One open unpaid top-up per company (a duplicate submit of the SAME amount resumes it and the response carries `amountMinor`; a DIFFERENT amount is refused `quote_changed` with the pending amount in the quote, and the form flips to that amount so continuing is explicit);
> top-ups and entry checkouts SHARE the daily limit of three unpaid attempts
> (see the founder decisions applied below). `topupsEnabled` switches
> top-ups off. UI: a top-up section under the payment step on
> `/join/business`, English like the rest of the checkout copy. Not yet:
> the operator view (P0.7), rank-change events (P0.6), live mode.
>
> **Founder decisions applied (issue #6, 2026-10-05), same branch, re-stacked on
> the lost-dispute re-entry block (PR #107); still awaiting independent review:**
> (1) The Sponsored Founding Board lists only companies holding a LIVE founding
> entry (`calculateBoard` takes the set of founding-entry companies, loaded by
> `PreseasonRepository.board`, the only board loader). A company whose entry was
> removed (full refund or lost dispute) is not listed even while top-up credit
> remains; the ledger is unchanged, and a new entry brings the listing back with
> that credit. `provisionalRankEffect`'s `listable` follows the same rule.
> (2) The daily limit counts ATTEMPTS, not money: only entry and top-up orders
> without confirmed money count toward the three per company per day.
> "Successful" = the order has a `payment_events` row with `confirmed_minor>0`
> (cumulative and never deleted, so a paid order later refunded or lost still
> counts as successful). Evaluated inside both `INSERT_ORDER` and `INSERT_TOPUP`
> (race-safe) and in the pre-checks (`unpaidAttemptsToday`).
> (3) No top-up while any dispute is open on any of the company's payments:
> refusal `dispute_open` in the quote, `start`, `preview` and inside
> `INSERT_TOPUP` (an open dispute is `support_records.state='disputed'`); UI text
> in `flows-en.ts` and the form. (4) Business top-up minimum EUR 10.00
> (`BUSINESS_TOPUP_MINIMUM_MINOR`, founder-approved 2026-10-05); a stored pricing
> version cannot lower it, EUR 1.00 stays the individuals' minimum. (5) Top-up
> form presets 25 / 50 / 100 / 250 EUR plus a custom field; 50 is highlighted
> and preselected; presets under the server minimum are dropped; the server
> still validates. Still open founder questions: a maximum or per-period top-up
> amount limit (only the provider's single-payment ceiling applies) and a
> rapid-top-up abuse rule (MASTER_PLAN "suspicious rapid top-ups").
>
> **Daily cap on top-ups (founder decision, issue #6, 2026-10-05), same branch,
> awaiting independent review (money/authorization/migration 0032); no box
> below is checked by it.** This replaces the earlier "accepted risk pending a
> founder decision" about card testing through repeated SUCCESSFUL top-ups: a
> company may have at most 3 top-ups per rolling 24 hours, separate from and in
> addition to the 3 UNPAID attempts a day (entry and top-up together). The entry
> checkout is not subject to it. "Counted" is defined in
> `lib/business/topup-cap.ts`: a `kind='topup'` order of the company, campaign and
> mode, created in the last 24h (`created_at>now-24h`), that is CONFIRMED (a
> `payment_events` row with `confirmed_minor>0`, as `UNPAID_ATTEMPT`; a paid
> order later refunded or lost still counts) or IN FLIGHT (no confirmed money
> yet, `provider_closed_at IS NULL`, `expires_at>now-CHECKOUT_SETTLE_MS` and
> either still open or with a provider session that may be paid late) - so
> three in flight cannot exceed the cap, and an order that ended unpaid gives its
> place back. Refusal: `topup_daily_cap`, HTTP 409, with a message that explains
> the cap and that the company can contact support for an exception; enforced
> inside `INSERT_TOPUP` (one statement, race-safe) and in the quote, start and
> preview. An open top-up can still be resumed with none left. Exception
> (migration `0032_company_topup_cap_exceptions.sql`): an operator, after
> talking with the company, grants a cap of 4 to 20 for 1 to 168 hours
> (`/operator/topup-caps`, Czech and English; lists companies at or one below
> the cap or holding an exception), server-side authorized with the re-entry
> operator rule (platform operator with a proved work mailbox, not a member of
> the company), a required note, the exception and its audit row
> (`company.topup_cap_exception_granted`) in one batch, idempotent on the
> request key. The effective cap is max(3, cap of an exception active now:
> `starts_at<=now<ends_at`); an exception only raises the cap and ends by
> expiring. UI: the top-up panel shows "N top-ups left today" and the cap message
> (English, `flows-en.ts`). Still open: provider risk control (Stripe Radar) is
> a separate decision before live mode.
> Note on abuse: refund cycling is not self-service: refunds are issued only on request by
> an operator (founder decision, issue #6), so pay/refund/pay loops cannot be
> automated by a company.

> **Independent-review corrections (2026-10-05), branch
> `codex/p05-topup-cap-review-fixes`, stacked on PR #108 exact
> `40419c185001d133d1b221ae4a831a887c2b8ce8`; acceptance pending.**
> The winning top-up INSERT checks the rolling count and exception window
> against SQLite execution-time milliseconds, so an exception that expires
> while the batch waits cannot authorize another order. Equality is expired;
> refusal creates no order, terms, top-up audit or provider session.
> Exception grants skip only an identical canonical audit on replay; a
> conflicting audit ID or insertion failure rolls back the grant. Concurrent
> retries preserve one exception and one matching audit, and an existing grant
> with missing or altered audit fails closed. Regression coverage includes
> exact expiry, delayed execution with native SQLite time, audit collision,
> audit failure and concurrent retry. No founder pricing/cap/refund rule,
> migration, live payment, payout or production deployment is changed.
>

> **Re-entry after a lost bank dispute (2026-10-05), branch
> `claude/p05-dispute-reentry`, stacked on `claude/p05-reconcile`, awaiting
> independent review (money/authorization/migration 0031); no box below is
> checked by it.** Founder decision (issue #6): refunds only on request,
> disputes accepted not contested; a company that LOST a bank dispute starts no
> new checkout until an operator approves its re-entry, audited; a company
> refunded on request may return at any time. The lost dispute is derived from
> `payment_events.lost_minor` (disputes LOST as of the latest payment state,
> written by the reconciler in the same batch as the state; migration 0031),
> independent of any other dispute still open and of refunds, and back to 0 only
> if a dispute is won. Review fixes: lost + open now blocks; the approval stores
> the lost amount it covered, so a further loss on the same order blocks again;
> the approval lookup is scoped to the company; the operator list route now
> answers 403 (not 503) to an account without a proved work mailbox; the queue
> shows a notice when it holds its 200-row limit; HTTP route tests added. Quote and
> start refuse with `reentry_needs_approval`, and the same rule sits inside the
> order-creating INSERT so a dispute lost between the quote and the write writes
> nothing. Migration 0031 adds `payment_events.lost_minor` and
> `company_reentry_approvals` (one row per order and lost amount covered); an
> approval clears the amount lost so far only, a later loss blocks again. Operators (platform role `operator`, verified, enabled,
> not a member of the company - checked inside the writing statement) approve
> with a required note at `/operator/reentry` (list, approve, loading/error/
> empty states; English and Czech) via `POST /api/operator/reentry/approve`;
> the approval and its `company.reentry_approved` audit row are one idempotent
> batch that keeps the first approver. Checkout refusal text is English only,
> as the rest of the checkout is. Not yet: a link to the page from /admin or
> the review workspace, an operator view of payment history (P0.7), a note to
> the company when it is approved.
>
> Approval semantics: an approval covers the lost amount at approval time. A
> dispute won and then lost again at the same amount stays approved; a larger
> cumulative loss blocks again. The operator queue shows the cumulative lost
> amount.
>
> **Pre-live blocker (before any live mode):** migration 0031 gave existing
> `payment_events` rows `lost_minor=0`, so a company whose dispute was lost
> before 0031 is not blocked until its order is next reconciled. Before live
> mode, force a reconcile (or run a one-off backfill) of every order with a lost
> dispute so `lost_minor` is populated.
>
> **Resolved 2026-10-26 (no backfill needed for live):** migration 0031
> (`aedac4b`, 2026-10-05) predates the first code that can take a live payment
> (`72796df`, 2026-10-19, behind `CHECKOUT_MODE=live` and a live key). Every
> live `payment_events` row is therefore written by a reconciler that already
> sets `lost_minor`. Only test-mode rows from before 0031 can hold the default
> 0, and test mode does not gate real re-entry.

- [x] Implement provider-neutral payment adapter; use Stripe test mode first unless unavailable.
- [x] Calculate configured Business entry tier server-side. (Tiers changed by founder decision 2026-10-05: companies 1-10 EUR 25, 11-100 EUR 50, 101 onward EUR 100; `launchPricing` and the master plan are updated, and the boundaries 10/11/100/101 are tested. The server-side quote at checkout is still this item.)
- [x] Show exact minimum, commercial meaning and sponsored-ranking rule before checkout.
- [x] Implement server-side checkout creation.
- [x] Implement payment success/return/cancel routes.
- [x] Implement verified idempotent provider webhook processing as confirmation source of truth.
- [x] Persist provider IDs, amount, currency, pricing tier/version, status and audit history.
- [x] Post confirmed eligible Business entry payment into support ledger only after business rules allow it.
- [x] Persist support source explicitly.
- [x] Implement permanent non-ranking Founding Ten badge for first ten confirmed paid businesses.
- [x] Implement top-up selection and checkout.
- [x] Show current support + proposed top-up + provisional rank effect before top-up checkout.
- [x] Apply rank effect only after confirmed eligible support.
- [x] Implement refund/chargeback states removing affected rank credit and recalculating rank.
- [x] Prove duplicate provider events cannot double-count money.
- [x] Keep rank support, future rewards, advertising and Games ledgers separate.
- [x] Do **not** enable recipient payouts in P0.
- [x] Run check/lint/build and commit.

## P0.6 — Business Sponsored Founding Board and podium

- [x] Replace fixture ranking with persisted approved Business participants + eligible support totals.
- [x] Rank strictly by descending confirmed eligible promotional support.
- [x] Scope ranking universe explicitly to `business`.
- [x] Implement deterministic tie-break: earlier timestamp at tied total, then stable fallback.
- [ ] Make tie-break/rule configurable and publicly explainable.
- [x] Build top-three podium from the same canonical ranking data.
- [x] Show approved logo, business, country, sector, verification and approved support metric.
- [x] Add unmistakable sponsored/commercial disclosure.
- [x] Implement zero-business, one-business, tie and large-board states.
- [x] Implement business-row/profile navigation.
- [x] Implement rank-change and podium-change events after committed recalculation.
- [x] Implement new-#1 and entered/left-top-three behavior.
- [x] Persist highest-rank/podium history in a replayable way where useful.
- [x] Ensure refunds/chargebacks cannot leave stale rank credit.
- [x] Ensure no Person participant can appear in Business rankings.
- [x] Run check/lint/build and commit.

## P0.7 — Operator/reviewer/admin workspace

- [x] Application queue and detail.
- [x] Approve / reject / request changes.
- [x] Business/domain/work-email verification controls.
- [x] Business profile + brand asset approval.
- [x] Public-visibility controls. (Verified 2026-10-25: a reviewer hides or restores a company profile with a reason, `ProfileService.setHidden`; an acceptance can be revoked in `lib/preseason/company-workflow.ts`.)
- [x] User/business role inspection and permitted management. (2026-10-25: platform roles listed on `/review/overview`; granting stays the audited CLI. Company member roles are managed by Owners in the product.)
- [x] Payment/provider/support ledger visibility. (2026-10-25: live money per company from the ledger on `/review/overview`, operator only.)
- [x] Eligible-support and ranking-eligibility visibility. (2026-10-26: remaining eligible rank credit and the company's ranking eligibility per company, live mode, on `/review/overview`, operator only.)
- [x] Refund/chargeback visibility. (2026-10-25: refunded and charged-back amounts per company, net, same table.)
- [x] Pricing/cohort/campaign configuration. (2026-10-27: `npm run pricing:activate` activates a validated new price list per campaign in one audited import, docs/OPERATIONAL_ACCOUNTS.md; prices change without a release. A web form is not built: price changes are rare and money-critical, so the CLI with confirmation is the safer surface.)
- [x] Founding Ten status inspection.
- [ ] Tie-break/ranking configuration. (2026-10-27 recommendation: keep "earliest attainment" fixed and published; changing a ranking rule after launch would reorder paid positions, so it should stay a code change with review, not a setting.)
- [x] Email event/failure visibility and safe resend. (2026-10-25: failed counts and suppressions on `/review/overview`; failed application mail resent by an operator with a reason and audit, `lib/email/resend-failed.ts`. Account and waitlist mail are not resendable by design: their links expire and the person requests a new one.)
- [x] Marketing consent/suppression visibility. (2026-10-25: consent and suppression counts on `/review/overview`.)
- [x] Audit log.
- [x] Require reason + audit event for dangerous overrides.
- [x] Restrict `operator_migration` support to authorized operator tooling with a required reason and audit event. It is the only support source whose rank-credit ceiling is caller-supplied gross with no external payment evidence; do not widen the exception.
- [x] Eliminate ordinary launch workflows requiring direct DB editing. (2026-10-26: review, re-entry, top-up caps, roles, name release, mail resend and now ownership transfer each have an audited path. Pricing and tie-break stay in code until the founder decides them.)
- [ ] Run check/lint/build and commit.

> Verified 2026-10-25: queue, decisions, verification, brand assets live at
> `/review`; Founding Ten, the latest 30 audit events (action, time, person or
> system) and mail failures/suppressions on `/review/overview` (operator only);
> reasons and audit on re-entry, top-up caps, role grants and name releases;
> `operator_migration` has no write path at all. Open after #172-#174: pricing and tie-break
> configuration (founder decisions), and P0.7 sign-off.

## P0.8 — Advertising inventory

> **On hold (founder decision 2026-10-26):** advertising is part of marketing and must be thought through first. It waits for the founder's marketing plan and does not block the company launch.

- [x] Implement configurable placement definitions. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Implement availability/date windows. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Implement price/config metadata without hard-coding final packages. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Implement campaign/participant assignment where relevant. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Implement creative approval. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Implement destination URL validation. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Implement disclosure label. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Implement start/end scheduling. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Implement impression/click tracking. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Associate commercial/payment reference where applicable. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Prevent expired/unapproved campaigns from rendering. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [x] Prove ad spend does not silently change sponsored rank. (2026-10-27: lib/ads/inventory.ts, migration 0048, `npm run ads`, components/ad-slot.tsx; tests/ads-inventory.test.ts)
- [ ] Run check/lint/build and commit.

## P0.9 — Complete website UX and every visible interaction

- [x] Audit every button, CTA, link, clickable card, icon action, form submit, menu item, footer link, share control and install control. (Verified 2026-10-26: automated crawl of 25 public pages at desktop and phone width, every visible button clicked, plus the signed-in applicant/reviewer/operator path; see the click-through note under P0.9.)
- [x] Remove/repair every dead launch-critical control. (Verified 2026-10-26: no 4xx/5xx or dead control found; the profile link that 404'd before listing and the logo 503 were fixed.)
- [x] Make non-interactive elements visually non-interactive. (Verified 2026-10-26: no element outside a link, button, label or form control shows a pointer cursor on 9 public pages (Playwright scan).)
- [x] Clearly label future People/Games functionality rather than pretending it works. (Verified 2026-10-26: /games says "in development; no matches or results are live"; /people says payments open soon and only reserves names.)
- [ ] Deepen homepage into a real Business launch entry point with working join, podium, ranking, profile, country/sector, legal/help/contact links.
- [x] Explain pricing/ranking/support logic and sponsored disclosure clearly on public surfaces. (Verified 2026-10-26: board pages carry the SPONSORED / COMMERCIAL block with the ordering, tie and refund rule, linked to the commercial disclosure.)
- [x] Keep information architecture compatible with future `/business/...` and `/people/...` without premature route migration. (Verified 2026-10-26: companies live under `/companies`, `/join/business` and `/rankings`, individuals under `/people`, and the world choice is `/world/business` or `/world/person`. Nothing assumes a single universe, so a later `/business` prefix is a redirect layer.)
- [x] Make `/rankings/promotion` complete and functional. (Verified 2026-10-26: renders the live board, Founding Ten seats and the honest empty chapter.)
- [x] Make `/rankings` truthful until official Games ranking exists. (Verified 2026-10-26: "We invent no one, and no order"; lists only approved, paid companies.)
- [x] Make business profiles useful, including verification/ranking/support/share context. (Verified 2026-10-26: the company page shows the verification basis, sponsored position, support, country/sector/neighbour standing, profile and links, a share card (with founding/#1 moments) and the website badge.)
- [x] Make countries useful with participant counts/leaders/filtering and honest empty states. (Verified 2026-10-26: standings with count and leader per country (lib/preseason/standings.ts), filter links to /rankings?country=, honest "No country is on the board yet".)
- [x] Make sectors useful with participant counts/leaders/filtering and honest empty states. (Verified 2026-10-26: same for sectors, with "The first company listed will lead its sector".)
- [x] Keep `/games` as premium truthful teaser only; no fake Play/Challenge/Live controls. (Verified 2026-10-26: the only control on /games is the back link.)
- [x] Add loading/empty/success/validation/error/unauthorized/forbidden/not-found/retry states where applicable. (2026-10-26: a not-found page and an error page with retry now exist in all 20 languages (`app/not-found.tsx`, `app/error.tsx`). Empty, success, validation, unauthorized and forbidden states were already present in the flows walked in the signed-in audit, and the board's unavailable state says so.)
- [x] Finish responsive desktop/tablet/mobile layouts intentionally. (Verified 2026-10-26: 12 public pages at 375, 768, 1024 and 1440 px have no horizontal page scroll and no content past the edge; the only element past it is the clipped decorative globe border layer. A human look on real devices remains under manual QA.)
- [ ] Standardize typography, spacing, hierarchy, forms, navigation, animations and interaction feedback.
- [x] Ensure production public pages never present fixtures/demo participants as real. (Verified 2026-10-26: the boards read only live founding entries; empty states say so.)
- [x] Add accessibility basics to navigation/forms/buttons/contrast/focus states. (Verified 2026-10-26: names, labels, lang and h1 on all public pages; visible keyboard focus; contrast at least 4.5:1 for body text. See the P0.13 accessibility note.)
- [x] Add analytics events for launch-critical actions. (Verified 2026-10-26: the operator funnel counts every launch-critical step from stored records (P0.12), without tracking.)
- [ ] Perform full manual click-through audit on desktop and mobile.
  - 2026-10-26, automated pass (Playwright, local build with migrations to 0039, signed out): 25 public pages crawled from `/` at 1280 and 375 px. No 4xx/5xx, no console errors, no horizontal overflow. Every visible button on `/`, `/rankings`, `/countries`, `/sectors` and `/people` reacts. The intro dialog's choices (company, individual, just peeking) close it and lead on. Fixed: on phones the hero text over the bright planet was hard to read (text shadow, lighter note). Signed-in pass the same day (`npm run dev`, capture mail): sign-up, verification mail, sign-in, application draft, work-mailbox mail and confirmation, submission, application-received mail, reviewer start/approve, owner logo upload, profile save, reviewer logo approval and `/review/overview` all work. Two bugs were found and fixed. (1) Every stored logo answered 503, because D1 returns a BLOB as an array of byte values and `DatabaseBrandAssetStore` refused that shape. (2) The profile editor said "your profile is live" and linked to a public page that 404s until the company is on the board; it now says the profile goes public then and shows the link only once listed. Not testable locally: the checkout itself (needs a Stripe test key). Still open: a human pass on real devices.
- [ ] Run check/lint/build and commit.

> **Homepage visual pass (2026-09-23), founder-requested; no box above is
> checked by it.** The empty board now shows an empty podium: places 01–03 in
> the visitor's own digits, in the brand mark's champagne metal, with each place
> visibly vacant. It is an illustration hidden from assistive technology, and a
> test pins that it names no company, shows no amount, links nowhere and does
> not animate. A founding-entry section repeats the three steps `/join` already
> shows, in the same catalog words. The Games strip adds the existing motto and
> the rule that support cannot buy Games results. No new copy was written: every
> string is already translated in all twenty catalogs. The one stale sentence
> this surfaced was removed: Czech `joinDesc` still said registration was being
> prepared, and a regression now guards it. Checked at 1440 px (Czech and
> Arabic/RTL) and with phone emulation at 390 px.
>
> **Motion, at the founder's request (same day).** The founder asked for a site
> that feels alive and makes visitors want to be on it. In the hero, every country
> border pulses in gold and one light sweeps across all of them. The border
> layer is `world-borders.svg`, the same Natural Earth boundaries as
> `world-map.svg`, written by the same generator. On the podium, the light over
> place 01 breathes and 01's empty frame glows. The hero entry button catches
> a light. This is ambience only: nothing marks a country, a company or an
> event, and nothing counts. That is the master plan's "no fake live
> activity" rule and the line between atmosphere and misleading social proof.
> Every animation sits in a `prefers-reduced-motion: no-preference` block, and
> tests pin that, the borders file's identity with the map, and that it is
> only ever used as a mask.

> **September 30 visual follow-up in PR #52, still awaiting review:** natural-colour
> NASA Blue Marble Earth replaces the stylised map texture. Local static imagery
> remains available during loading, WebGL failure and reduced motion. A small
> translated Earth/Moon/Mars joke adds no destinations or release promises.
> Existing pricing and real-data-only rules remain unchanged.
>
> **Founder-requested glass/metal visual slice (2026-09-29), branch
> `codex/p09-glass-metal-audio`, awaiting review.** Homepage founding offer
> uses the existing approved prices and Founding Ten meaning. Lazy pointer-driven
> WebGL Earth with static/reduced-motion fallback; a skippable, replayable
> planet-birth/population-to-one artistic intro (2024 UN estimate, never member
> activity); clear translated navigation actions; secondary trophy concept;
> opt-in local harp
> audio; actual board/country counts only; shared profile/form materials;
> self-contained social SVG and on-demand 4K PNG export. No live data, auth,
> money, provider or badge-award behavior changes. No P0.9 checkbox is completed
> by this visual pass. Direction and boundaries: `docs/DESIGN_DIRECTION.md`.

## P0.10 — PWA and mobile

- [x] Add valid web app manifest. (Verified 2026-10-25: public/manifest.webmanifest.)
- [x] Add standalone mode + brand theme/background. (Verified 2026-10-25: standalone, #080808.)
- [x] Add OT-branded favicon family. (Verified 2026-10-25: favicon.ico + SVG.)
- [x] Add 192x192 and 512x512 icons. (Verified 2026-10-25: icon-192/512.)
- [x] Add maskable variants. (Verified 2026-10-25: maskable-192/512.)
- [x] Add Apple touch icon. (Verified 2026-10-25: apple-touch-icon.png.)
- [x] Verify Android launcher safe zones. (Verified 2026-10-26: maskable-192/512 content reaches 67% of the half-width, inside the 80% safe zone (measured from the PNGs).)
- [x] Add intentional splash/loading presentation. (Verified 2026-10-26: Android builds the splash from the manifest (name, #080808 background, 512 px icon); iOS runs standalone with `appleWebApp` black-translucent on the same #080808 theme, so there is no white flash.)
- [x] Add install UX only when installation is genuinely available. (Verified 2026-10-25: components/install-app.tsx (beforeinstallprompt).)
- [ ] Test launch-critical flows as installed PWA on mobile.
- [x] Keep brand assets replaceable until final master vector is approved. (Verified 2026-10-26: every icon, maskable icon and favicon is generated by `npm run icons:generate` (scripts/generate-icons.mjs); the manifest and layout only reference the generated files, so a final master vector replaces them with one script change.)
- [ ] Run check/lint/build and commit.

> **October 1, PR #82, awaiting review:** the favicon family is the orbit mark.
> The browser tab has its own SVG drawing (`public/brand/ot-favicon.svg`), which
> fills its tile with heavier lines so it reads at 16 px. `public/favicon.ico`
> carries it at 16/32/48 for browsers without SVG icons. The app, maskable and
> Apple touch icons come from `public/brand/ot-icon.svg` (`npm run
> icons:generate`, `tests/pwa.test.ts`). The founder approved the orbit mark on
> 1 October after seeing it and direction A at real size. The boxes above stay
> open until this PR is reviewed and the installed-PWA checks have run on real
> phones.

## P0.11 — Business legal/trust/customer-support surfaces

- [x] Complete editable Terms page for counsel review. (Verified 2026-10-25: /policies/terms; counsel review still open.)
- [x] Complete Privacy page. (Verified 2026-10-25: /policies/privacy.)
- [x] Complete Sponsored/Commercial Disclosure page. (Verified 2026-10-25: /policies/commercial.)
- [x] Complete Business Pre-season Rules page with exact paid-ranking rule. (Verified 2026-10-25: /policies/preseason.)
- [x] Complete Refund/Cancellation page placeholder based on current configuration and later review. (Verified 2026-10-25: /policies/refunds.)
- [x] Complete Verification explanation page. (Verified 2026-10-25: /policies/verification.)
- [x] Complete Contact/Support flow + confirmation. (Founder decision 2026-10-26: contact by mail to office@origintrophy.com, footer link on every page; chatbot later. All four aliases, support@ included, exist since 2026-09-25 (docs/EMAIL.md).)
- [x] Add cookie/analytics disclosure where required. (Verified 2026-10-25: privacy policy §7; no analytics cookies.)
- [x] Add prohibited Business/category policy placeholder for final review. Published as the fifth policy `/policies/prohibited` (Czech + English in `lib/legal/policies.ts`, translated in all 18 `lib/legal/translations/*.ts`, linked in the footer in all 20 languages). Factual placeholder only: no legal approval is claimed, and counsel still has to finalize the category list (see the open "Finalize prohibited content/category policy" item).
- [x] State that sponsored rank is not an independent quality assessment or official Games result. (Verified 2026-10-25: commercial disclosure, How it works.)
- [x] Never claim final legal/trademark clearance before it exists. (Verified 2026-10-25: no page claims legal or trademark clearance.)
- [ ] Run check/lint/build and commit.

## P0.12 — Share cards and analytics

- [x] Generate share card for new founding Business. (2026-10-26: `/api/share/<slug>?moment=founding` adds "FOUNDING COMPANY NO. n OF 10" only for a confirmed live Founding Ten seat; offered on the company page.)
- [x] Link-preview images (2026-10-26, review of #182, product proposal 1): PNG Open Graph and Twitter images via `next/og` for the home page, `/rankings` (live podium, or the honest empty board) and each company page (name, sponsored position, support), all carrying the sponsored disclosure. `metadataBase` follows the serving host, so the image URLs are absolute.
- [x] Review of #182 product proposals 2–5 (2026-10-26):
  - The top-up offers "↑ #n +amount" first and prefills it.
  - Price tiers show their open places once payments are open.
  - The company profile shows the best position reached.
  - `/rankings` lists the latest real moves (#from → #to).
  - Two short labels were translated into all 20 languages to avoid mixing languages on translated pages.
  - Weekly recap mail: built (lib/email/weekly-recap.ts, migration 0044); Monday, once per ISO week per member, quiet weeks skipped, ranking preference respected. Sitemap.xml and robots.txt from the live board; country boards have their own title and canonical address.
- [x] Generate share card for podium composition/order change. (2026-10-26: `/api/podium-card` draws the live top three in order as a sponsored card. `/rankings` offers it to share once a company is on the board, and it returns 404 while the board is empty.)
- [x] Generate share card for new sponsored #1. (2026-10-26: `?moment=leader` adds "SPONSORED #1" only while the company is #1 on the live board ("NEW" was dropped: review of #182, F4).)
- [x] Generate share card for country/sector milestone when backed by real data. (2026-10-26: `/api/share/<slug>?moment=country|sector` adds "#1 IN <COUNTRY/SECTOR>" only while the company leads its country or sector on the live board. The company page picks #1 overall, then country, then sector, then founding.)
- [x] Do not auto-post externally until credentials/review controls are intentionally enabled. (2026-10-26: sharing is visitor-initiated network links and the system share sheet only (lib/share.ts); nothing posts on its own.)
- [x] Instrument Business funnel: visit -> join -> account -> verified -> draft -> submitted -> approved -> checkout -> paid -> public listing -> top-up/support -> rank change -> podium change -> share. (2026-10-26: `/review/overview` (operator) counts accounts, confirmed, drafts, submitted, approved, checkout opened, paid, listed, topped up, rank and podium changes from stored records (live mode for money). Visit, join click and share are not counted: they would need tracking the privacy policy does not describe.)
- [x] Track ad impressions/clicks. (2026-10-27: daily totals in `ad_stats`, bots excluded.)
- [x] Track key payment/support failure points. (2026-10-26: `/review/overview` shows failed and stuck payment events, failed payment and ranking mail, and the funnel's checkout-opened vs paid gap.)
- [x] Keep analytics configurable/privacy-compatible. (2026-10-26: the funnel uses only records the product already keeps; no analytics cookies, scripts or third parties.)
- [ ] Run check/lint/build and commit.

## P0.13 — Security, reliability and launch QA
- [x] After an automatic approval on the domain basis, write to an address on the company own domain (info@, kontakt@, the applicant mailbox domain) saying the company has been listed and how to have it removed. Independent review of #158: the famous-brand rule only covers famous brands and the duplicate check only helps once the real company is listed, so a 180-day premeditated impersonation of an ordinary foreign SME is only caught if the real company hears about it. (2026-10-26: `lib/email/listing-notice.ts`, migration 0041 `listing_notice_outbox`. Once per company, to `info@<domain>`, or `contact@` when the applicant's own mailbox is `info@`. English, because domain-basis approval is outside the Czech register. It states that approval is not listing and gives support@ for removal. Sent by the mail Worker; suppressed addresses are cancelled. Awaiting independent review.)

> **Preview source integration — 2026-10-07 (pending independent review):** `codex/preview-reviewed-integration` brings current Claude preview UX onto accepted main `870247134e03d16ffe7321c2934912a708d1dacb`. The rule conflict preserves the accepted Business top-up floor and adds only ordinal-tier/campaign display helpers; accepted auth, payment, refund, re-entry, operator-cap and migration files remain intact. Current public UI, sign-in/reset locale slices and their regressions are carried together rather than replaced with older main UI. Full combined gates and exact-source non-author review are required before acceptance. No deployment, remote migration/reset, provider activation, production/DNS or new founder rule is claimed. A scoped independent audit found unsafe country/sector aggregate precision at extreme safe-integer inputs. The grouping now rejects unsafe/invalid minor-unit totals and the actual pages render their existing unavailable state instead of fabricated empty data or a rounded ranking. Exact-boundary, unrelated-failure and real rendered-page regressions cover this correction. Final whole-integration review also found that repeated sector query parameters could crash the ranking page. The public query boundary now consistently uses the first string value (as URLSearchParams.get does), preserving scalar semantics and rejecting non-string input before sector normalization; real rendered-route regressions cover duplicate country/sector, malformed input, escaped labels and unavailable data. Shared Worker/queue routing isolation, real inbox and test-payment end-to-end checks remain separate operational gates.

> **Recovery preparation — 2026-10-07 (pending review):** codex/p013-recovery-rehearsal adds docs/PREVIEW_RECOVERY.md and an isolated migrated-SQLite snapshot/restore exercise. It preserves all tables/schema and demonstrates post-bookmark security/delivery state loss. The runbook requires exact preview target/version evidence, complete write/consumer freeze and audited security/provider reconciliation; no remote restore, automatic export, maintenance tooling, deployment or launch acceptance is implemented. Backup/restore and rollback checklist items stay unchecked until native preview evidence and independent acceptance exist.


> **Current audit integration — 2026-10-06:** the narrow corrections below have independently passed review at their original exact heads: PR #114 `337fe4b8386338c970ede4813d0a47d0d7c6ca4f`, PR #115 `9066a35a729ee2181d0a0a2a0c26e1c76c300e9f`, PR #118 `ca24d7391d76f1d77adc72884d4097c759756ba6`, PR #120 `1ed3b3e07dceb45b7093eb7076417bbc3b2ac032`. Actual CI executed test/check/lint/build successfully at each SHA. Earlier pending-review notes in this section are historical provenance superseded for these individual corrections. `codex/p013-audit-fix-integration` combines only those changes on accepted main `cdfeb29904a1456ff5eb8d3a7060a07e8e5da191`. Overlapping fixture clock setup is installed once, preserving dynamic overrides and native-clock regressions; both audit notes are retained. The combined PR #122 subsequently passed non-author exact-HEAD review and actual CI 37487855048 (840/840 tests, check/lint/build), and founder explicitly authorized merge of c93770d8f84e9f7f2d96b37ab599c72184e06ae1. It is now accepted main 0a985c1f9b9c8072dd4a3938d5a88a6adb20c7ca with an identical source tree. Later main/PR123 CI runs failed before jobs (startup_failure/BuildFailed); these are not successful CI or code-test failures. No deployment or launch checklist completion is claimed.
>
> Preview testing remains gated separately: accepted payment-stack integration, preview-only deployment/resource verification, Stripe-test webhook Access exception, and founder-confirmed inbox/payment/browser smoke. Operator eligibility has migrated-SQLite/source-level D1 evidence; the attempted native Miniflare smoke did not complete and is not claimed as passing. Auth-mail checks protect the final pre-sender checkpoint, not an external request already in flight. Preserve the separate P0.4 mailbox scope and no live payments/payouts.


> **Atomic token-expiry correction (2026-10-06), codex/p013-token-expiry,
> pending independent review and CI; no launch item is marked complete.**
> Reset, generic email verification and Business work-email verification share
> one random transaction permit, won only while the token is single-use/open,
> its account enabled and its expiry strictly after millisecond SQLite execution
> time. Every dependent mutation and final consumption require that same permit;
> expiry cannot split a transaction into partial effects. Successful transactions
> remove the ephemeral permit; failures roll it back. Existing mutation guard
> table is reused, with no migration, secret or provider change. Boundary/native
> delay/concurrent replay/disablement/audit rollback regressions cover the fix;
> legacy synthetic-epoch fixtures explicitly install a test-only SQL clock.
> Preview deployment and inbox verification remain separate gates.

> **Generic verification boundary correction (2026-10-06),
> codex/p013-verification-boundary, pending independent review and CI.**
> Consumption now uses a persistent client-scoped 10/hour budget (the existing
> reset-completion and work-verification budget), with generic 429 on exhaustion
> and 503 on limiter outage before token lookup. CSRF/method/origin guards stay
> ahead of it. The actual bearer-query verification page exports no-referrer
> metadata. Regressions cover the real handler, counter exhaustion, outage,
> forged identity/forwarded-IP headers, CSRF/origin failures and bundled page
> metadata. This branch is independent of the atomic-expiry correction;
> no provider, schema, design/CSS, deployment or launch-completion change.


- [x] Full server-side authorization review. (2026-10-26, no findings. Inventory of all 52 `app/api` routes: every write goes through `guardMutation` (same origin and CSRF). Every company, review and operator write also goes through `requireVerifiedAccount`, the company or role checks inside its service, and a rate limit. The Stripe and Resend webhooks verify their signatures, and the OAuth callback is state-bound. The `/review`, `/operator/*`, `/admin` and `/account` pages resolve the viewer on the server and refuse with 404 or a redirect. Per-company membership and role checks are covered by tests/company-roles.test.ts and platform-roles.test.ts.)
- [x] CSRF protection where applicable. (Verified 2026-10-26: lib/auth/csrf.ts on every cookie-authenticated write; tests/auth-http*.test.ts.)
- [x] Sensitive-write rate limits. (Verified 2026-10-26: persistent `rate_limits` counters used by 28 lib modules (sign-in, sign-up, reset, application, claim, checkout).)
- [x] Webhook signature verification for payment/email providers. (Verified 2026-10-26: Stripe `verifyTestWebhook` (lib/preseason/stripe-test.ts, stripe-webhook.ts); Resend Svix HMAC (tests/resend-webhook.test.ts).)
- [x] Idempotency tests for payment/email/ranking flows. (Verified 2026-10-26: tests/payment-reconcile.test.ts (duplicate events, replays), payment-mail/ranking-mail/application-mail outbox tests, rank-events replay.)
- [x] Upload type/size controls and private handling before asset approval. (Verified 2026-10-26: PNG/JPEG/WebP only, 256 KB, 64-4096 px (lib/business/brand-image.ts); unapproved assets answer 404 to anyone but the company and reviewers (BrandAssetService.content).)
- [x] Verify no secrets/tokens appear in logs or client bundle. (Verified 2026-10-26: 2026-10-26: no Stripe/Resend key patterns or secret env names in dist/client; no console call logs a token, secret or password.)
- [x] Add database backup/restore plan. (2026-10-25: D1 Time Travel, 30 days; restore point printed before every migration by the workflow and by `npm run ship -- --migrate`; `docs/INCIDENT_RESPONSE.md` §3, `docs/DEPLOYMENT.md`. No scheduled off-site export yet.)
- [x] Add rollback/recovery plan. (2026-10-25: `docs/INCIDENT_RESPONSE.md` §2-5.)
- [x] Add monitoring for payment webhook failures, email failures, stale ranking and application backlog. (2026-10-26: see below.)
  - 2026-10-26: `/review/overview` (operator) now shows failed payment events (7 days) and events unprocessed after 15 minutes, beside failed/pending mail and the application backlog that were already there. Stale ranking is also shown since the same day: rank changes the live board owes but were never written (`pendingRankEvents`), which should be 0. Since the same day the founder also gets a daily alert: when something needs attention, the mail Worker mails `office@` at most once per UTC day with the failing signals (lib/email/ops-alert.ts, migration 0040 `ops_alerts`). Needs migration 0040 and mail switched on in production.
- [x] Add basic incident-response/contact procedure. (2026-10-25: `docs/INCIDENT_RESPONSE.md`, including the GDPR 72-hour breach notice.)
- [x] Add provider-degraded/outage handling where practical. (Verified 2026-10-26: board answers an honest 'unavailable' state; mail 503 shows 'delivery not on yet'; checkout without a provider says so; mail outboxes retry with backoff.)
- [x] Accessibility basics. (2026-10-27: automated pass of 16 public pages at 1280 and 375 px: every image has alt text, every link and button a name, every field a label, one h1 per page, no horizontal overflow; focus styles and reduced motion exist; added a "Skip to content" link in 20 languages. A screen-reader pass on a real device is still a human task.)
  - 2026-10-26 automated check (Playwright, 15 public pages, signed out): each page has a `lang`, exactly one `h1`, no image without `alt`, no unnamed button or link, no unlabelled form field. Keyboard pass the same day (Tab through 5 pages): every focused control shows focus. The "try it with your name" button had none and now has an outline. Contrast scan: three greys (footer, credits, table heads) were below 4.5:1 and are raised. Still open: a screen-reader pass.
- [x] Performance basics. (2026-10-27: local build, every public page under 1 s; home 681 KB, mostly the hero images (sky 151 KB, globe 138 KB, all WebP); others 6-69 KB.)
  - 2026-10-26 (local build, 375 px phone): server response 20-50 ms on every page. The home page dropped from 4.5 MB to 2.8 MB: phones and data-saver connections no longer fetch the 2.1 MB 4K Earth (the globe and the intro use the 2K one; 4K only where the globe is over ~1200 device pixels wide). Still open: three.js (539 KB) loads on pages whose globe is decorative, and nobody has measured on a real device.
- [ ] Manual desktop QA.
- [ ] Manual mobile QA.
- [ ] Installed PWA QA.
- [x] Test anonymous, unverified, applicant, Owner, Admin, Viewer, reviewer/operator roles. (Verified 2026-10-26: tests/company-roles.test.ts, platform-roles.test.ts, admin-overview.test.ts, auth-http-capabilities.test.ts.)
- [x] Test zero businesses, one business, top three, ties and larger board. (Verified 2026-10-26: tests/rules.test.ts (ties, refunds, podium), board-view.test.ts, rank-events.test.ts.)
- [x] Test payment success/cancel/failure/duplicate webhook/refund/chargeback. (Verified 2026-10-26: tests/payment-reconcile.test.ts and payment-mail.test.ts.)
- [x] Test missing/rejected logo. (Verified 2026-10-26: tests/business-brand-assets.test.ts, public-company-logo.test.ts, brand-storage-d1.test.ts.)
- [x] Test expired session/verification/reset tokens and permission denial. (Verified 2026-10-26: tests/auth-token-consumption-expiry.test.ts, company-roles.test.ts.)
- [ ] Final check/lint/build clean.

> **Two Workers runtime incompatibilities found 2026-09-29 by running the
> gate-5 smoke tests against the deployed preview, both invisible to the test
> suite because the Node runtime is more permissive than the deployed one.**
>
> 1. **PBKDF2 above 100k iterations is refused on Workers** - through WebCrypto
>    and through node:crypto alike, confirmed on the edge with an isolated
>    Worker that called each primitive and nothing else - and the floor here was
>    210k, so every sign-up and sign-in threw. Fixed by moving to scrypt, the
>    standard memory-hard password KDF the same runtime does run (PR #49). The
>    cost gained a ceiling as well as a floor, in code and as a CHECK, because
>    scrypt's memory and time are both linear in N. Independent review then
>    caught that the first ceiling was itself unrunnable: N=2^20 at r=8 is a
>    1 GiB working set against a 128 MiB isolate, so a mistyped row would have
>    passed both checks and failed inside the runtime. The bound is now the
>    working set v1 deploys with, 16 MiB at N=2^14, which for v1 is the floor as
>    well - a costlier configuration is a scrypt-v2 with its own measurement.
>    **A limit is only a guard if the runtime can reach it.**
> 2. **`fetch` rejects `redirect: "error"` at the edge**, throwing before the
>    request is built, so no transactional mail ever reached the provider. Fixed
>    by asking for `"manual"` and refusing the 3xx explicitly (PR #50). A test
>    had pinned the broken value, which is how it stayed hidden.
>
> **Any future assumption about a platform capability needs a test that asserts
> the limit, and a smoke run against the deployed preview: behaviour that
> happens to work locally proves nothing about the edge.**

> Oct 6 independent review found page metadata can arrive after early asset requests. The follow-up applies document-response Referrer-Policy: no-referrer to all existing bearer-query verification/reset/work-email pages via next.config. A real headless browser with streamed late metadata reproduces the leak in a negative control and verifies the response header prevents it. Earlier metadata-only protection claims are superseded by this execution evidence. Re-review and new exact-HEAD CI remain required; no merge/deployment.

> Pending Oct 6 audit correction, codex/p04-auth-mail-handoff: auth mail revalidates the current pending outbox, purpose/account/request-bound token, enabled active account, generic verification state and authoritative SQL expiry after asynchronous envelope opening, before the sender handoff. Immutable sealed payload and provider idempotency keys remain unchanged. Native-clock and lifecycle-race tests supplement explicit clocks for historical fixtures. Independent exact-HEAD review, real CI, private deployment and actual inbox proof remain required; no P0.4/P0.13 checklist is marked complete. No credentials/provider configuration or production change.

## P0.14 — Production cutover

External founder/provider tasks may block only final production enablement, not safe implementation above.

- [ ] Choose production DB provider/runtime.
- [ ] Choose final hosting: current managed deployment or later VPS/friend server.
- [ ] Configure production secret store.
- [ ] Define secret rotation/deployment config procedure.
- [ ] Google Workspace for `office@origintrophy.com` (the one account, verified 2026-09-24). Done:
  - Gmail is active on the apex: `MX @ smtp.google.com`, priority 1, set 2026-09-24 with the founder's approval.
  - Receive and send tests passed; details in issue #39.

  Still open:
  - SPF is live since 2026-09-25: `TXT @ "v=spf1 include:_spf.google.com ~all"`, added after a full record audit.
  - The aliases `hello@`, `support@`, `billing@` and `legal@` exist since 2026-09-25; their inbound and reply test passed the same day (all four delivered to `office@`, no bounce; the reply from `office@` reached an outside inbox, not spam), so `COMPANY_EMAIL_READY=true` may be set in the reviewed change that switches mail on.
  - DKIM (`google._domainkey`, 2048-bit) and DMARC (`p=none`, reports to `office@`) are live since 2026-09-25, approved by the founder, read back from the authoritative server; DKIM authentication is started in the Admin console. Tightening DMARC to `quarantine`/`reject` waits for clean reports.
- [ ] Create/verify Resend account + `mail.origintrophy.com` DNS/SPF/DKIM/DMARC.
  Done 2026-09-29: the domain is **Verified**, its three sending records are live on the `mail` subdomain, apex DKIM and DMARC are live, both Resend secrets are in the Worker secret stores, and the webhook is registered behind an exact-path Access bypass. Mail is switched on in the founder-only preview (PR #48, `3a1b64a`), deployed consumer-first; the gate check passes and the Worker's cron drain runs clean. Open: the gate 5 user journeys, which need a founder-authenticated Access session. The preview no longer shares production's database (PR #51), so new test data lands in `origin-trophy-preview`; the three accounts written before the split are still in production data and still want removing. Production `MAIL_ENABLED` stays `false`. Details: `docs/EMAIL.md` gates 1-5.
- [ ] Configure separate marketing provider/subdomain when newsletter is enabled.
- [ ] Finish payment-provider onboarding.
- [ ] Final Business payment terms. 2026-10-25 (`claude/payment-terms-final`): full text `2026-10-25-v4` written in `lib/business/payment-terms.ts` (parties, service, tiers €25/€50/€100, top-up ≥ €10 and ≤ 3/24h, neutral tax wording, Stripe confirmation, no consumer withdrawal, refunds, chargebacks and founding place, liability, changes, Czech law, contact). `BUSINESS_PAYMENT_TERMS_FINAL` is still `false`: waits for founder approval and the VAT decision.
- [ ] Confirm VAT/tax/invoicing/refund handling with accountant/legal review.
- [ ] Apply final reviewed Business legal copy.
- [ ] Complete trademark/name review to required launch standard.
- [ ] Production DB migration.
- [ ] Production smoke test.
- [ ] Explicitly enable real Business applications.
- [ ] Explicitly enable live Business payments only after approval.
- [ ] Onboard first real Business participant with monitoring.
- [ ] Verify first real application/payment/rank/email/support path end-to-end.

> **Phase 0 of the Cloudflare move: deployment prepared, nothing executed
> (2026-09-23; revised after the independent review of PR #33).** One Worker and
> one D1 database on the founder's account, deployed in two phases, each with a
> committed descriptor: a founder-only **preview** on the Worker's own
> `https://origin-trophy.petrko63.workers.dev` (`deploy/cloudflare.preview.json`,
> `npm run cf:preview:deploy`) and **production** on `https://origintrophy.com`
> (`deploy/cloudflare.production.json`, no workers.dev address). Each phase's
> `APP_BASE_URL` is exactly the origin it is served on; the overlay fails closed
> on a placeholder database id, a secret-like variable, a descriptor for the
> other phase, a preview address other than exactly this Worker on the pinned
> account subdomain (`workersDevSubdomain`, `petrko63`), or a production address
> on workers.dev. Order: Zero Trust, then Access for all Workers (All traffic,
> founder-only policy) before any Worker exists, then an unreachable bootstrap
> deploy, then `AUTH_CSRF_SECRET` at once, then the preview, checked from outside
> with `npm run cf:verify-gate -- <origin> --team <team>` (only a redirect into
> the founder's own Access team passes). DNS, nameservers and the domain wait until the founder has accepted
> the preview. `.github/workflows/deploy-cloudflare.yml` deploys the production
> phase of `main` only, only when started by hand, only once
> `CLOUDFLARE_DEPLOY_ENABLED` is `true` (set in the domain phase), reruns the
> gates, refuses to ship without `AUTH_CSRF_SECRET`, logs a D1 Time Travel
> restore point, migrates, then deploys, and gives the API token to the Wrangler
> steps only; tests pin all of that. The runbook, with the founder-only steps, is
> `docs/DEPLOYMENT.md`.
>
> **Executed 2026-09-24, with the founder's explicit approval, ahead of the final
> review of PR #33:** Workers Paid (founder), Zero Trust Free (team
> `origintrophy`), Access for all Workers (All traffic, policy "Founder only":
> petrko63@gmail.com, One-time PIN), Wrangler login, D1
> `origin-trophy-production` (`c15f5004-18a3-4c14-a93e-66c2dde446a4`, EU
> jurisdiction) with migrations 0000-0018 applied, an unreachable bootstrap
> deploy, `AUTH_CSRF_SECRET` set through the pipe, and the founder preview on
> `https://origin-trophy.petrko63.workers.dev` with the gate check passing on
> every path. Deployed code: `main` `6f7f388`. No DNS, nameserver, domain or
> live-site change. The boxes above stay unchecked until the independent review
> accepts #33 and the founder accepts the preview.

---

# P1 — People foundation, identity, trust and discovery

Do not start this phase at the expense of incomplete Business P0.

## P1.1 — People onboarding and profile ownership
- [ ] Build Person profile flow on canonical participant model.
- [ ] Support ordinary individuals, creators, musicians, athletes and public figures.
- [ ] Implement profile ownership verification.
- [ ] Implement authorized-representative/management path where appropriate.
- [ ] Implement approved portrait/avatar handling and publicity-rights controls.
- [ ] Add country/category selection.
- [ ] Add age/jurisdiction eligibility state.
- [ ] Default monetized payout eligibility to 18+ unless reviewed rules intentionally support another model.
- [ ] Do not present unclaimed public figures as active/endorsing participants.
- [ ] Add duplicate-profile detection and claim/dispute workflow.
- [ ] Add Person profile deactivation/delete-request lifecycle.
- [ ] Run check/lint/build and commit.

## P1.2 — People sponsored rankings and discovery

- [ ] Add People Global ranking.
- [ ] Add People Country ranking.
- [ ] Add People Category ranking.
- [ ] Reuse canonical support/tie-break engine but scope universe to `person`.
- [ ] Ensure People and Business never share one ranking.
- [ ] Add People podium/history/highest-rank/rivalry UX.
- [ ] Add search by profile/display name.
- [ ] Add country/category filtering.
- [ ] Add Verified view.
- [ ] Add Rising view using a clearly defined non-sponsored discovery rule.
- [ ] Add New profiles view.
- [ ] Keep sponsored placements clearly labeled.
- [ ] Keep paid position disclosed as promotional visibility, not objective fame/talent/worth.
- [ ] Run check/lint/build and commit.

## P1.2M — Places on the Moon and Mars (founder decision, 2026-10-18; after launch)

See docs/MOON_MARS_PLACES.md. Second wave, with the coin collection; not P0.

- [x] Founder decisions (2026-10-18): everyone can buy; rising published price ladder from Moon €1,000 / Mars €2,000 (ladder awaiting confirmation); buyer chooses the spot; Moon 127 places, Mars 73.
- [ ] Spot picker on the 3D surface with non-overlapping spots held during checkout and released unless confirmed.
- [ ] Consumer (individual) purchases: explicit request to start at once and withdrawal acknowledgement before payment; refund terms updated.
- [ ] Separate product and ledger entries with the price-ladder step fixed at checkout; never board support.
- [ ] Places pinned to the 3D Moon/Mars in lib/sky/scene.ts with name and approved logo.
- [ ] "Symbolic place, not ownership of land" disclosure on every selling and display surface.
- [ ] Confirmed-payment-only holding; full refund or lost dispute releases the place; audited, idempotent events.
- [ ] Share card per place.
- [ ] Run check/lint/build and commit.

## P1.3 — Non-paid achievements and retention

- [ ] Add achievement framework separate from sponsored-rank calculation.
- [ ] Add Verified achievement/status.
- [ ] Add Longest #1 Reign record.
- [ ] Add Highest Rank Achieved record.
- [ ] Add Most Supporters achievement where appropriate.
- [ ] Add Country/Category milestone badges.
- [ ] Add early/founding participant badge only if rules are defined and truthful.
- [ ] Ensure achievements do not silently create paid rank credit.
- [ ] Add share cards for achievement milestones.
- [ ] Run check/lint/build and commit.

## P1.4 — People moderation, reporting and appeals

- [ ] Implement report-profile/content flow.
- [ ] Add impersonation/fake-celebrity report reason.
- [ ] Add harassment/hate/threat policy handling.
- [ ] Add sexual/explicit-content policy handling.
- [ ] Add scam/fraud report handling.
- [ ] Add prohibited goods/services/category controls.
- [ ] Add moderation case queue/detail.
- [ ] Add hide/restrict/suspend/remove actions with audit trail.
- [ ] Add appeal/review workflow.
- [ ] Add repeat-abuse handling.
- [ ] Add public-figure/profile ownership dispute workflow.
- [ ] Add moderation backlog monitoring.
- [ ] Run check/lint/build and commit.

## P1.5 — Notifications and preferences

- [ ] Add optional ranking notification preferences.
- [ ] Add overtaken notification.
- [ ] Add entered/left top 3 notification.
- [ ] Add new #1 notification.
- [ ] Add verification/moderation/account-status notifications.
- [ ] Dedupe/rate-limit optional notifications.
- [ ] Keep marketing consent independent from service/security/payment notifications.
- [ ] Add preferences UI.
- [ ] Run check/lint/build and commit.

## P1.6 — People legal/trust launch gate

- [ ] Review identity/publicity-rights terms.
- [ ] Review public-figure/representative claim terms.
- [ ] Finalize age/consent rules by launch jurisdiction.
- [ ] Finalize prohibited content/category policy.
- [ ] Finalize moderation/appeal policy.
- [ ] Finalize People sponsored-ranking disclosure.
- [ ] Confirm image/profile rights model.
- [ ] Do not enable People public launch until required legal/trust gates are satisfied.

## P1.7 — People seeding and launch

- [ ] Decide waitlist/pre-registration model.
- [ ] Decide invite/referral model; do not ship incentives without abuse/economics review.
- [ ] Define first category/country seed strategy.
- [ ] Directly onboard initial verified creators/public figures only with permission/representation.
- [ ] Add launch share loops.
- [ ] Never fabricate celebrity participation or fake activity.
- [ ] Monitor first real People cohort before scaling acquisition.

---

# P2 — Shared support/reward economy

## P2.1 — Third-party supporter flow

- [ ] Allow supporter to choose an eligible Person or Business participant.
- [ ] Show gross support amount, ranking rule, recipient-reward disclosure and refund terms before payment.
- [ ] Persist supporter, recipient, source type, gross amount and eligible rank credit separately.
- [ ] Add supporter receipts/history where appropriate.
- [ ] Add support-confirmed/refunded notifications.
- [ ] Add share loops after confirmed support.
- [ ] Add self-support and linked-account/payment-risk hooks.
- [ ] Run check/lint/build and commit.

## P2.2 — Reward configuration and accounting

- [ ] Implement configurable reward share; **50% remains only a hypothesis**.
- [ ] Support different rates by participant type/campaign/jurisdiction/program.
- [ ] Keep gross payment, rank credit, reward, platform revenue, processor fee, reserve and refund separately auditable.
- [ ] Version reward configuration used by each support transaction.
- [ ] Add minimum payout threshold configuration.
- [ ] Add settlement/hold configuration.
- [ ] Add reserve configuration.
- [ ] Run accounting invariants/idempotency tests.

## P2.3 — Marketplace payouts

- [ ] Add Stripe Connect or equivalent provider adapter.
- [ ] Implement Person KYC / Business KYB where required.
- [ ] Implement payout-account onboarding and eligibility state.
- [ ] Implement supported-jurisdiction/currency gates.
- [ ] Implement settlement/hold periods.
- [ ] Implement reserve rules.
- [ ] Implement recipient earnings dashboard.
- [ ] Implement payout history.
- [ ] Implement payout/reversal/refund/chargeback reconciliation.
- [ ] Ensure refund/chargeback reduces rank credit and reward liability consistently.
- [ ] Implement provider webhook verification and idempotency.
- [ ] Add payout failure/retry/hold states.
- [ ] Do not implement an internal stored-value wallet as a shortcut.

## P2.4 — Anti-fraud and ranking-integrity controls

- [ ] Detect duplicate/multi-account patterns where feasible.
- [ ] Detect prohibited self-support through linked accounts.
- [ ] Add linked-payment-instrument/risk signals where provider data permits.
- [ ] Add stolen-card/provider-fraud response hooks.
- [ ] Add bot/automation abuse controls.
- [ ] Add suspicious rapid-top-up rules.
- [ ] Add coordinated manipulation review hooks.
- [ ] Add chargeback-abuse controls.
- [ ] Add payout-risk holds/reserves/clawbacks.
- [ ] Add operator fraud review and audit trail.
- [ ] Add fraud/risk monitoring dashboard/alerts.

## P2.5 — Tax/legal/reporting gate

- [ ] Review marketplace/platform-payment terms.
- [ ] Review payout tax/reporting obligations by jurisdiction.
- [ ] Review creator/business reward treatment.
- [ ] Review platform fee disclosure requirements.
- [ ] Review sanctions/prohibited-country constraints.
- [ ] Finalize refund/chargeback/reserve policy.
- [ ] Enable live payouts only after provider/legal/tax gates are satisfied.

---

# P3 — Origin Games

Games stay separate from sponsored support/ranking.

## P3.1 — First discipline MVP

- [ ] Select one first real discipline instead of building many at once.
- [ ] Define eligibility and rules.
- [ ] Implement verified challenge/match lifecycle.
- [ ] Support People and/or Business participants through separate Games identity boundary.
- [ ] Add scheduling and challenge expiry.
- [ ] Add captain/player/team roles where relevant.
- [ ] Add roster lock where relevant.
- [ ] Add immutable results and confirmations.
- [ ] Add disputes/moderation.
- [ ] Add separate Games rating/standings.
- [ ] Prove sponsored support cannot change result/rating/Trophy winner.
- [ ] Add Games sponsorship/production records separately from result data.
- [ ] No betting/wager/stake framing.
- [ ] Run first-discipline QA and monitored pilot.

## P3.2 — Games expansion

- [ ] Add more disciplines only after first discipline proves demand/operations.
- [ ] Candidate formats: chess, knowledge battles, original tactical games, employee/team challenges, AI-agent battles, hybrid formats.
- [ ] Add richer match history/profile integration.
- [ ] Add Games achievements separate from sponsored rank.
- [ ] Add live/hybrid-event operations only when justified.

---

# P4 — Growth, media and commercial expansion

- [ ] Richer People/Business share-story system.
- [ ] Country/category rivalry campaigns.
- [ ] Referral/invite program after abuse/economics controls.
- [ ] Premium sponsor packages.
- [ ] Cinematic visual bible.
- [ ] Provider-agnostic AI-video pipeline.
- [ ] Hero film + teaser/vertical formats.
- [ ] Reviewed external social automation.
- [ ] Deeper funnel/unit-economics analytics.
- [ ] Controlled A/B/feature experiments.
- [ ] Internationalization/localization when justified.
- [ ] Country-specific legal/payment/payout rollout controls.

---

# P5 — Native and physical ecosystem

- [ ] Native iOS/Android apps when push/device/Games usage justifies them.
- [ ] Push notification integration.
- [ ] Physical Origin Trophy.
- [ ] NFC/QR verification.
- [ ] Annual champion certificates.
- [ ] Hall of Fame.
- [ ] Live/hybrid events.
- [ ] Mature Games production tooling.

---

# P6 — Mature platform operations

- [ ] Multi-region/provider resilience when scale requires it.
- [ ] Formal incident response/on-call process.
- [ ] Provider outage/degraded-mode playbooks.
- [ ] Provider migration playbooks.
- [ ] Secret rotation and access-review process.
- [ ] Periodic security review/penetration testing when warranted.
- [ ] Mature moderation operations and SLAs.
- [ ] Mature fraud/risk operations and review queues.
- [ ] Automated data-retention/deletion workflows.
- [ ] Account/profile/business ownership-transfer tooling.
- [ ] Deceased/public-figure lifecycle process if public-data profiles exist.
- [ ] Mature BI/unit-economics dashboards.
- [ ] Governance for ranking-rule/pricing/reward-policy changes.
- [ ] Audit/version history for materially changed public rules.
- [ ] Compliance/tax expansion by jurisdiction.
- [ ] Controlled feature-flag/experiment governance.
- [ ] Documented export/shutdown path if any vertical is retired.

---

## Open founder/external decisions — do not hard-code

- **Independent review of PR #182 (2026-10-26, docs/REVIEW_PR182.md): APPROVED WITH FOLLOW-UP, no blocker or major finding.**
  - Fixed on the branch:
    - F1: a gain mail is no longer swallowed by an earlier loss mail.
    - F2: one follow-up alert a day for a new payment or ranking problem.
    - F4: "SPONSORED #1" instead of "NEW", and the card picks #1, then founding, then country, then sector.
    - F6: the listing notice is cancelled if the approval was undone, and needs an explicit domain basis.
  - Open:
    - F3: ranking mail is in CS and EN only, and 18 locales get English, per the founder's English-only rule.
    - F5: the legal changes are AI-reviewed only (founder decision); a native-speaker check of CS and DE is still advised.
    - F7: before the first real ownership transfer, run one refused transfer against a remote D1 copy to prove it writes nothing.
    - F8 and F9: NITs.
- **People entry price: from EUR 10 (founder decision 2026-10-26).**
- **Market assessment decisions (2026-10-26, docs/MARKET_ASSESSMENT.md):**
  - People stays open.
  - All 20 site languages stay, and campaigns start in EN and CS.
  - EUR 50 stays through company #100.
  - The home page leads with one line and then the Companies and People doors; Games stays below, marked as next.
  - Done in PR #182: the amount needed to pass the company above is shown on the board, and sharing is offered right after payment.
  - Seasons that reset are not adopted: they conflict with the permanent Founding entry.
  - No dark patterns: scarcity, social proof and activity are only ever real.
- **New copy is English only (founder decision 2026-10-26).** Text added from now on is written in English and not translated into the other 19 languages. To keep languages from mixing, new English text goes into its own block, or into surfaces that are already English (operator and review pages, founder mail). It is never inserted into the middle of a fully translated page. Translation comes later, in one pass.
- **Pre-launch legal and VAT check (founder decision 2026-10-26, required before live payments).**
  1. An AI review agent goes through the participation terms, payment terms (PR #176), privacy, refunds, prohibited policy and `docs/VAT_AND_INVOICING.md` against Czech civil and consumer law, GDPR, the DSA and EU VAT (reverse charge, OSS, VAT ID checks, invoice contents). It returns a list of issues, and the fixes are applied.
  2. A Czech lawyer and an accountant then review the corrected texts with a short list of questions.
  The AI review is recorded as "AI review", never as legal or tax approval.
  - 2026-10-26: AI review done (docs/LEGAL_VAT_AI_REVIEW.md; 6 blockers). **Founder decision the same day: no lawyer and no accountant review for now (time and cost). The texts are AI-reviewed only, not legally approved.**
  - Fixed in PR #182 (all 20 languages, policies 2026-10-26, participation terms `business-participation-terms-2026-10-26`):
    - B1: the rules, participation terms and privacy now say approval can be automatic, a rejection is always decided by a person, and anyone can ask for human review.
    - B6: no refund after removal for a breach, except a part of the service not yet provided where the law requires it.
    - Privacy:
      - ranking notices are service mail under the contract, with opt-out, not marketing;
      - the info@ domain notice is listed;
      - the ranking and audit retention is a fixed 10 years.
    - DSA: office@ is named as the single point of contact, with what a notice must contain, a confirmation of receipt, reasons given to the company, and reconsideration on request.
    - The operator is shown as registered in the Trade Register.
  - B3 is mitigated by design: only a member of an approved company, with a verified mailbox on its domain and its registration number, can reach checkout.
  - Still open:
    - B2 VAT: the founder is not a VAT payer and must decide on identified-person registration.
    - B4/B5 done on PR #176 (2026-10-26): VAT stated up front, support counts ex-VAT, one prevailing-language rule, and Czech payment terms for Czech visitors.
    - DSA statement of reasons automated (migration 0042 `moderation_notice_outbox`, `lib/email/moderation-notice.ts`): hiding or restoring a profile mails the company's verified owners and admins once, with the reviewer's reason and how to ask for reconsideration.
- Final OT master logo/vector.
- Final payment-provider approval.
- Platform payout/Connect provider approval.
- Final hosting and production DB provider.
- Exact Business standard pricing after launch experiment.
- People onboarding/pricing model.
- Exact public support display metric/amount.
- Whether support/top-ups remain uncapped.
- Recipient reward percentage; 50% is only a hypothesis.
- Minimum payout amount.
- Payout settlement/hold/reserve policy.
- Final ad packages/prices.
- Currencies beyond EUR.
- VAT/tax/invoice/refund details.
- People payout/tax/reporting obligations by jurisdiction.
- Eligible/prohibited participant categories.
- People minimum age/consent rules.
- Supported payout countries/currencies.
- KYC/KYB provider + thresholds.
- Final moderation/prohibited-content policy.
- Final counsel-approved legal copy/trademark path.
- Exact Origin Games launch date/first discipline.
- Physical Trophy design.

## Definition of done

A task is not complete because a page renders or looks polished. It is complete only when the real journey works, state persists where required, authorization is server-enforced, normal error/empty/permission states exist, financial/audit state is correct where relevant, tests/check/lint/build pass, and the UI is usable on required devices.

## Resume point

### Current state — verified against the code on 2026-10-25

The older resume blocks below are history. The checkboxes in P0.4–P0.14 were
not kept up to date; this table is the current picture, built from the merged
PRs (up to #167), the migrations (up to `0037`) and the presence of the code.
P0.3 checkboxes were ticked on 2026-10-25 from the merged slices (#13–#25).
Other blocks keep their boxes until each item is checked against the code.

| Block | State | Evidence |
|---|---|---|
| P0.0–P0.2 | done | #8–#12 |
| P0.3 Business onboarding | done except ownership/admin transfer (founder decision) | #13–#25, #148 ARES, #150/#153/#155/#156/#158 auto-review, #152 profile |
| P0.3P People at launch | partly: `/people`, name reservation and release, world switch | #132, #137, #165, #166 |
| P0.4 Email | mostly done: Resend adapter, outbox, 23 templates × 20 locales, webhook, delivery events; newsletter/unsubscribe not verified | #43–#45, #92–#94, `lib/email` |
| P0.5 Payments | done (verified item by item 2026-10-25): Stripe checkout, webhooks incl. refunds and disputes, idempotency, top-ups, re-entry and top-up caps, live key gated | #125, #162, `lib/preseason/stripe-test.ts`, migrations 0029–0032 |
| P0.6 Board and podium | done except a configurable tie-break rule (it is fixed in `calculateBoard`: earlier total first, then id); rank, top-3/top-10, new #1, podium, overtaken and highest-rank events written after each applied payment (`lib/preseason/rank-events.ts`) | #136, #137, `lib/preseason/rules.ts` |
| P0.7 Operator workspace | 8 of 19 verified 2026-10-25 (see the note under P0.7); partly: `/review`, `/review/overview`, `/operator/reentry`, `/operator/topup-caps`, `/admin`, role and name CLIs | #131, #134, #159, #164, #166 |
| P0.8 Advertising | not started | — |
| P0.9 Website UX | largely done; full click-through audit not recorded | #128, #135, #137–#139, #160 |
| P0.10 PWA | manifest, icons, service worker, shortcuts; installed-PWA QA not recorded | `public/manifest.webmanifest`, #142 |
| P0.11 Legal | policies published incl. refunds and verification; counsel review open | #130, #141 |
| P0.12 Share and analytics | share cards exist (`lib/share.ts`); funnel analytics not verified | — |
| P0.13 Security and QA | Turnstile, CSRF, rate limits, gates (`npm run gates`); manual QA and backup/rollback plan not recorded | #143, #161, #164 |
| P0.14 Cutover | domain and production mail done; live payments gated on final payment terms | #140, #162 |

**Next task:** P0.5, P0.6 and P0.7 are verified (2026-10-25). The P0.7 gap
that matters first at launch is a safe resend of failed mail; then a
per-company view of payments, refunds and disputes for the operator. P0.8 advertising is not started and does not block
the company launch. Founder decisions still open: Business ownership/admin transfer
(P0.3), final payment terms and VAT (P0.14).

### Original instructions

When a Codex run stops because of usage/context limits, update this section with:

- last completed task;
- current branch/commit if relevant;
- exact next unchecked task;
- blockers requiring founder/provider action.

Current resume point (2026-09-22): **P0.0, P0.1 and the whole of P0.2 are
complete, independently accepted and merged to `main`; PR #12 landed as
`d947b026add0e025d6044e0188c075c688ab0f80`, whose tree is byte-identical to the
reviewed HEAD `7eb81a7`. P0.3 slice 1 - the usable account and Business claim
journey - was independently accepted at exact HEAD
`29a804523cce8a1a4920d594f62ef0a9daf403b0` and merged as
`5ab62a9e71ec5559089610f4ab4935d9474eb3e9`, verified byte-identical to that
reviewed tree. P0.3 slice 2 - submission and materialisation - was independently
accepted at exact code HEAD `f41a5d7198fd6ea6bf3f8f9d525ef5db00393ba9` and
merged as `e8d0d5bdb0b5cd9b57d64be4275377ec9c27b0a0`, verified byte-identical to
that reviewed tree. P0.3 slice 3 - reviewer change-requests and applicant
resubmission - was independently accepted at exact code HEAD
`eb9af90b6a34f676b573626c5187a0e0df8bf587` on `claude/p03-review-changes`
(PR #15), after two review rounds, with no remaining code blockers, and merged
to `main` as `ba2abec`.**

Both things the previous resume point told slice 2 to resolve are resolved: the
registration number is collected by the draft and covered by the attestation,
and Business standing is company-scoped in `business_work_email_claims` rather
than the single `accounts.work_email_verified_at` timestamp. See the P0.3 status
block for the detail and the known limitations.

**P0.3 is NOT finished. Ten slices are accepted and merged; the block is
not.** The Business participation terms and explicit, versioned acceptance
were accepted at exact HEAD `331cf07022a7c836d25f144fba00be5f4116cfe2`
and merged in PR #25 as `a8e87f588a06f3d0893ad6f7bd79a9ea4089ace7`.
The next P0.3 decisions are ownership transfer and public website display;
do not invent those rules or begin P0.4/P0.5.

**The P0.3 Business participation-terms slice (accepted, 2026-09-22).**
Branched from `main` at `58e55e9e97e9732dea1e0011f489bbbc8131fa2b` (the merge of
PR #24). It implements the founder decision on participation terms: a canonical
versioned document in `lib/business/participation-terms.ts` published at
`/policies/terms`, a distinct unticked acceptance checkbox immediately before
submit/resubmit, a server that fails closed on a missing, false, malformed or
stale version, and an append-only `application_terms_acceptances` row written
atomically with the winning submission (migration `0018`). It takes no payment,
opens no checkout, changes no ranking or review rule, and claims no counsel
review - that stays a P0.11 launch gate. It checks no P0.3 item. Full detail,
including what the document deliberately does not say, is in the
participation-terms slice block of the P0.3 status section above.

**Slice 4 (logo/brand-asset submission and approval status) was independently
accepted at exact code HEAD `f0f8098fb468d5fdd0cce75276f7127bf812c587` on
`claude/p03-brand-assets` (PR #17) and merged to `main` as
`cf873b923621e4142973cfc8e59dcbd0252fef91`, with post-merge CI (`test / check /
lint / build`) passing.** It is step 9 of the master plan's `/join` workflow:
the applicant's submission path into `brand_assets`, the approval state the
applicant can see, and the invariant that only an approved asset renders
publicly. Nothing commercial moved: no money, pricing, support, ranking or role
code is in scope. The detail, including the fail-closed approval switch, the
founder's publication-gate decision (2026-09-21) and the narrower founder/legal
question still open behind it, is in the slice 4 block of the P0.3 status
section above; that question is posted to issue #6 and does not block review
of the code.

**The Owner/Admin/Viewer role/capability boundary - consolidating the
already-approved minimum roles into one canonical server-side boundary - was
independently accepted at exact code HEAD
`62288a9db01213626636314767a9947573564d50` (PR #18) and merged to `main` as
`d6ed35706535a17ae9639270b3ba4dcbe3a66b5d`, with post-merge CI run
[35641703890](https://github.com/Petrkostal63/origin-trophy/actions/runs/35641703890)
passing.** It does not add invitation, member-management, ownership-transfer,
HTTP UI, payment, payout or live-provider behavior; see the roles-slice block
of the P0.3 status section above for what it does, and the ownership-transfer
design/invariant note recorded there for what it deliberately defers.

**The canonical `companies.website` column - closing the gap where the
already-validated draft website was discarded at materialisation - is merged to
`main` as `2b06653` (PR #19).** See the website-slice block of the P0.3 status
section above for the schema, materialisation/resubmission and read-exposure
detail, and the founder decision posted to issue #6 on whether/how it should
ever render publicly.

**The server-side payment-step boundary - master-plan step 16, "approved
business unlocks payment step" - was independently accepted at exact
implementation HEAD `3d6e3928c53b827555e40cc8168829c71d3c84d2` on
`claude/p03-payment-unlock` (PR #20), with exact-SHA PR CI run
[35688054932](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688054932)
passing 357 tests plus `check / lint / build`, and merged to `main` as
`c1cbfec7cdd3a5bf98c46fe563f9eea1d2cf7727`, with post-merge `main` CI run
[35688240255](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688240255)
passing.** It makes the unlock a server-derived state with a reusable SQL guard
and an honest `/join/business` panel; it builds no checkout and creates no
payment order, support record, rank credit, Founding Ten status or provider
event. See the payment-step slice block of the P0.3 status section above.

**The onboarding-UX audit slice was independently accepted at exact reviewed
HEAD `db1d3e3305d42dc44a3baa3987e3ec8f4eb83d41` on
`claude/p03-onboarding-ux-audit` (PR #22), with exact-SHA PR CI run
[35692910590](https://github.com/Petrkostal63/origin-trophy/actions/runs/35692910590)
passing, and merged to `main` as
`4b5feda6ad08a85ef3c15d28a93db8dc2f789c3f`, with post-merge `main` CI run
[35708133980](https://github.com/Petrkostal63/origin-trophy/actions/runs/35708133980)
passing.** It corrects seven provable defects in how the existing journey
surfaces present themselves, changes no product rule, and checks off no P0.3
item. See the onboarding-UX slice block of the P0.3 status section above.

**The public-logo rendering slice was independently accepted at exact reviewed
HEAD `bbb990c79516a4d2311ec1792208bdb63c87c860` on
`claude/p03-public-logo-rendering` (PR #23), with exact-SHA PR CI run
[35711654811](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711654811)
passing and independent approval recorded at
https://github.com/Petrkostal63/origin-trophy/pull/23#issuecomment-5774342314,
and merged to `main` as `1e89ace38a4daa55f8cf1f43be4ca8f0558be3c1`, with
post-merge `main` CI run
[35711961035](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711961035)
passing.** It renders a company's approved logo on its public profile and
nothing else - no board or podium logo (P0.6), no stored website, no rule,
schema, authorization, review, payment, ranking, mail or legal change. See the
public-logo slice block of the P0.3 status section above.

The real terms/disclosure record is accepted and merged in PR #25: a canonical
document, versioned acceptance per submission round, an append-only
`application_terms_acceptances` table and a published `/policies/terms` page.
Counsel review of the whole legal surface remains a P0.11 launch gate.
The terms handoff in PR #26 was independently accepted at
`b6cc503674f23c859e4f546d2a168dd3720d08ac` and merged to `main` as
`c0e5fb51c63e13a574097b3765a984d5ba356278`; exact-SHA PR CI run
`35775731613` and post-merge main CI run `35816246561` passed test, check,
lint and build. The locale-boundary correction for the published terms page
(PR #27) was independently accepted at
`a04ef0017809969be0df42433e8ca36a1889d3be` and merged to `main` as
`f4dd28c2e831921ace0a761866b397aef31b9d4f`; exact-SHA PR CI run
`35816970516` and post-merge main CI run `35817171471` passed. It changed no
accepted wording or legal status. P0.3 remains open: the ownership-transfer
and public website display founder decisions are still pending, and counsel
review remains a P0.11 launch gate.

Still open inside P0.3 is **ownership transfer** (design/invariants recorded, not implemented, and still
waiting on the founder decisions named in the design note above - see it and
issue `#6`). The **actual checkout and payment** is not a P0.3 item at all: P0.3
owns only the unlock boundary, which is now accepted, and taking money remains
P0.5. The P0.3 block is checked only when all of that is accepted.

A reviewer UI is also still missing: slices 3 and 4 give the reviewer working,
authorized HTTP routes - application review and now brand-asset review - but no
screen, because the admin workspace is later work.
Whether that belongs in P0.3 or in the admin phase is a founder call recorded in
issue #6. Carried with it, non-blocking: the reviewer queue currently lists
`changes_requested` applications, which are waiting on the applicant rather than
on the reviewer, so the eventual queue should separate "waiting on reviewer" from
"waiting on applicant" rather than present one undifferentiated list. Two further
known limits of slice 3 stay open as well: there is no `changes_requested ->
rejected` edge, so a reviewer who wants to reject must do it before asking for
changes, and there is no notification to the applicant that changes were
requested until P0.4 owns mail.

Nothing on `claude/p03-review-changes` may be merged by the implementation
agent.

**Blockers for founder end-to-end acceptance, by environment (status
2026-09-24).** Two deployments exist and must not be confused:

- the **old managed site** on ChatGPT Sites (`origintrophy.com`, owner-only),
  still serving version 5 from commit `05914fe` of 2026-09-15, whose D1 holds
  only `0000`-`0002`. It is being retired, not migrated, and nothing below is
  fixed there; it predates every auth route anyway.
- the **Cloudflare founder preview** (`https://origin-trophy.petrko63.workers.dev`,
  behind the founder-only Access policy), the target of P0.14.

1. **`AUTH_CSRF_SECRET`** - resolved for the Cloudflare preview: set on
   2026-09-24 in the Worker's secret store, piped straight from the generator
   (`docs/DEPLOYMENT.md` step 7), never displayed or stored elsewhere. Without it
   `authContext()` refuses to build and every auth route answers 503. It is never
   in the repository; `.env.example` documents it.
2. **The D1 migration chain** - resolved for the Cloudflare preview:
   `npm run cf:migrate` (`wrangler d1 migrations apply --remote`, each file one
   transaction) applied `0000`-`0018` to `origin-trophy-production` on
   2026-09-24, including the D1-compatible `0016` (see the 0016 notes in P0.3).
   Later production migrations are applied the same way before each deployment.
   The founder preview now has its own database and its own command,
   `npm run cf:preview:migrate`; `cf:migrate` is the production one and must not
   be used to update the preview.
   **Done 2026-09-25:** `0019`, then `0020` and `0021` after the mail stack
   merged (bookmark before the last two
   `00000005-00000002-000050f1-4f1041f2e8378ef25c8a8cbdb081a674`), and the
   preview redeployed from `main` `1a6447d` as Worker version
   `bea73436-cfc0-4d15-b0e3-27fbed5a6022`. The gate check passed on all four
   paths both times.
3. **Real transactional verification delivery, or an explicitly staging-only
   mechanism** - still open in both environments; P0.4, issue #39. Every slice
   is merged, and the preview now has the queues `origin-trophy-mail` and
   `origin-trophy-mail-dlq`, the mail Worker `origin-trophy-mail` deployed
   switched off, and its envelope key in the secret store. The apex SPF is
   live. Every gate in `docs/EMAIL.md` except the smoke tests is met, and
   the founder-only preview sends since 2026-09-29 (PR #48): the verified
   Resend domain and its DNS on `mail.origintrophy.com`, the aliases and their
   passing inbound/reply test, apex SPF/DKIM/DMARC, both Resend secrets in the
   Worker secret stores, and the webhook behind an exact-path Access bypass.
   What is left is gate 5, the user journeys themselves, which need a
   founder-authenticated Access session. Until they pass, production stays
   switched off. A new account
   cannot pass the generic account-email gate while no provider exists, and
   manual work-email review does NOT bypass that earlier gate, so the whole
   journey is not walkable end to end until P0.4 lands delivery or a
   staging-only path is provided. **A production verification bypass must not
   be added.**

Repository state:

- `main` = `1e89ace38a4daa55f8cf1f43be4ca8f0558be3c1`, the merge of PR #23
  (`claude/p03-public-logo-rendering`, P0.3 public-logo rendering slice,
  accepted at exact reviewed HEAD
  `bbb990c79516a4d2311ec1792208bdb63c87c860`, with exact-SHA PR CI run
  [35711654811](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711654811)
  passing and independent approval recorded at
  https://github.com/Petrkostal63/origin-trophy/pull/23#issuecomment-5774342314),
  with post-merge `main` CI run
  [35711961035](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711961035)
  passing. Before it: PR #22 (`claude/p03-onboarding-ux-audit`, P0.3
  onboarding-UX audit slice, accepted at exact reviewed HEAD
  `db1d3e3305d42dc44a3baa3987e3ec8f4eb83d41`, with exact-SHA PR CI run
  [35692910590](https://github.com/Petrkostal63/origin-trophy/actions/runs/35692910590)
  passing) as `4b5feda6ad08a85ef3c15d28a93db8dc2f789c3f`, with post-merge
  `main` CI run
  [35708133980](https://github.com/Petrkostal63/origin-trophy/actions/runs/35708133980)
  passing, PR #21 (`claude/p03-payment-handoff`, tip
  `8190a52ba8794a39b855f1f4585afcf2b601405a`, a docs-only pull request that
  records the PR #20 acceptance and CI facts in this file and touches nothing
  but `TASKS.md`) as `c8d87fd64de9f2f25f2b075bedcc67d26cb163c9`, PR #20
  (P0.3 payment-step boundary slice, accepted at
  `3d6e3928c53b827555e40cc8168829c71d3c84d2`) as
  `c1cbfec7cdd3a5bf98c46fe563f9eea1d2cf7727`, with post-merge CI run
  [35688240255](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688240255)
  passing, PR #19 (P0.3 website slice, accepted at `7f0181eb`) as
  `2b06653aed049a1868e726eb4db901c4655889a4`, PR #18 (P0.3 roles slice, accepted
  at `62288a9db01213626636314767a9947573564d50`) as
  `d6ed35706535a17ae9639270b3ba4dcbe3a66b5d`, PR #17 (P0.3 slice 4, accepted at `f0f8098`) as
  `cf873b923621e4142973cfc8e59dcbd0252fef91`, PR #16 (CI quality gates) as
  `8ca0197`, PR #15 (P0.3 slice 3, accepted at `eb9af90`) as `ba2abec`, PR #14
  (P0.3 slice 2, accepted at `f41a5d7`) as `e8d0d5bdb0b5cd9b57d64be4275377ec9c27b0a0`,
  PR #13 (P0.3 slice 1, accepted at `29a8045`) as
  `5ab62a9e71ec5559089610f4ab4935d9474eb3e9`, and PR #12 (P0.2C slice 2) as
  `d947b026add0e025d6044e0188c075c688ab0f80`.
- `claude/p02c-account-lifecycle-notifications` = P0.2C slice 2, accepted at
  `7eb81a7` and merged as PR #12.
- `claude/p03-business-onboarding` = P0.3 slice 1, accepted at `29a8045` and
  merged as PR #13 (`5ab62a9`).
- `claude/p03-business-submission` = P0.3 slice 2 (submission/materialisation),
  accepted at `f41a5d7` and merged as PR #14 (`e8d0d5b`).
- `claude/p03-review-changes` = P0.3 slice 3 (reviewer change-requests and
  applicant resubmission), branched from that merge. Code independently accepted
  at `eb9af90` (PR #15); this docs-only finalization commit sits on top of that
  accepted code HEAD. Merged as PR #15.
- `claude/p03-brand-assets` = P0.3 slice 4 (logo/brand-asset submission and
  approval), branched from `main` at `8ca0197` (the merge of PR #16, the CI
  quality gates). Code independently accepted at `f0f8098` (PR #17); merged as
  PR #17 (`cf873b9`).
- `claude/p03-company-roles` = P0.3 roles slice (Owner/Admin/Viewer
  consolidation), branched from `main` at `cf873b923621e4142973cfc8e59dcbd0252fef91`
  (the merge of PR #17). Code independently accepted at
  `62288a9db01213626636314767a9947573564d50` (PR #18); merged as PR #18
  (`d6ed357`).
- `claude/p03-business-website` = P0.3 website slice (canonical
  `companies.website` column), branched from `main` at
  `d6ed35706535a17ae9639270b3ba4dcbe3a66b5d` (the merge of PR #18). Merged to
  `main` as `2b06653aed049a1868e726eb4db901c4655889a4` (PR #19).
- `claude/p03-payment-unlock` = P0.3 payment-step boundary slice (master-plan
  step 16), branched from `main` at
  `2b06653aed049a1868e726eb4db901c4655889a4` (the merge of PR #19). Code
  independently accepted at `3d6e3928c53b827555e40cc8168829c71d3c84d2` (PR #20),
  with exact-SHA PR CI run
  [35688054932](https://github.com/Petrkostal63/origin-trophy/actions/runs/35688054932)
  passing 357 tests plus `check / lint / build`; merged as PR #20
  (`c1cbfec7cdd3a5bf98c46fe563f9eea1d2cf7727`).
- `claude/p03-payment-handoff` = the docs-only review branch for the PR #20
  acceptance, branched from `main` at
  `c1cbfec7cdd3a5bf98c46fe563f9eea1d2cf7727` (the merge of PR #20). It records
  the PR #20 acceptance/CI facts in this file and changes no code, test, schema
  or product rule. It went through independent review as a pull request and is
  merged to `main` as `c8d87fd64de9f2f25f2b075bedcc67d26cb163c9` (PR #21).
- `claude/p03-onboarding-ux-audit` = P0.3 onboarding-UX audit slice, branched
  from `main` at `c8d87fd64de9f2f25f2b075bedcc67d26cb163c9` (the merge of
  PR #21). Code independently accepted at exact reviewed HEAD
  `db1d3e3305d42dc44a3baa3987e3ec8f4eb83d41` (PR #22), with exact-SHA PR CI
  run
  [35692910590](https://github.com/Petrkostal63/origin-trophy/actions/runs/35692910590)
  passing; merged as PR #22 (`4b5feda6ad08a85ef3c15d28a93db8dc2f789c3f`), with
  post-merge `main` CI run
  [35708133980](https://github.com/Petrkostal63/origin-trophy/actions/runs/35708133980)
  passing.
- `claude/p03-public-logo-rendering` = P0.3 public-logo rendering slice (ninth
  slice), branched from `main` at
  `4b5feda6ad08a85ef3c15d28a93db8dc2f789c3f` (the merge of PR #22). Code
  independently accepted at exact reviewed HEAD
  `bbb990c79516a4d2311ec1792208bdb63c87c860` (PR #23), with exact-SHA PR CI
  run
  [35711654811](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711654811)
  passing and independent approval recorded at
  https://github.com/Petrkostal63/origin-trophy/pull/23#issuecomment-5774342314;
  merged as PR #23 (`1e89ace38a4daa55f8cf1f43be4ca8f0558be3c1`), with
  post-merge `main` CI run
  [35711961035](https://github.com/Petrkostal63/origin-trophy/actions/runs/35711961035)
  passing.
- `claude/p03-business-participation-terms` = P0.3 Business participation-terms
  slice (tenth slice), branched from `main` at
  `58e55e9e97e9732dea1e0011f489bbbc8131fa2b` (the merge of PR #24).
  **Accepted at exact HEAD `331cf07022a7c836d25f144fba00be5f4116cfe2`,
  with exact-SHA CI run 35774652638 passing, and merged as PR #25 at
  `a8e87f588a06f3d0893ad6f7bd79a9ea4089ace7`.** It
  publishes the canonical Business participation terms, requires an explicit
  unticked acceptance of the current version at submission and resubmission, and
  records it in the new append-only `application_terms_acceptances` table
  (migration `0018`) atomically with the winning submission. Final gate:
  414/414 full suite, 240/240 localized HTTP pages plus cookie override,
  `check` clean, `lint` 0 errors (the same 3 pre-existing warnings),
  `build` complete, `db:generate` reporting no schema drift.
- `codex/p04-email-outbox` = P0.4 outbox/delivery/suppression slice stacked on
  P0.1, kept on its own branch so P0.1 stays reviewable alone. Superseded in part
  by the transactional `auth_mail_outbox` that P0.2B/P0.2C landed on `main`; it
  needs reconciling rather than merging as-is.
- `wip/preserved-main-worktree-2026-09-16` = snapshot of uncommitted homepage/
  branding edits found loose in the `main` worktree at handover; preserved
  verbatim, not merged, still needs a founder decision on whether to keep it.
- `origin/codex/preseason-p0`, `codex/p01-foundation`,
  `integration/p01-on-current-docs` and
  `integration/business-p0-foundation-to-main` are historical: their content
  reached `main` through PR #8 and they are kept only as provenance.

All branches above are pushed to origin. `git push` works from the repository
directory; the earlier block was a sandbox policy that applied while the session
was rooted outside the repository, not a credential problem.

**Standing blocker, RESOLVED 2026-09-21:** the `gh` CLI in the implementation
environment is now authenticated as `Petrkostal63` with `repo` scope, so the
agent can read this private repository's pull requests and post PR comments
directly. PR #15's review rounds were read that way rather than relayed by hand.
`git push` works. Reading and commenting is not approving: merge and review
acceptance stay with the independent reviewer.

Agreed merge path (reviewer decision, 2026-09-16) — **completed**:

1. ~~Finish and independently accept PR #7.~~ **Done** — accepted at `398e245`.
2. `origin/codex/preseason-p0` is **not** merged into `main` directly.
3. ~~Open a separate integration PR after P0.1 acceptance.~~ **Done** — PR #8,
   `integration/business-p0-foundation-to-main` -> `main`.
4. ~~Before merging PR #8: review the full implementation diff; preserve the
   current MASTER_PLAN/TASKS/AGENTS; run test/check/lint/build; audit the older
   preseason implementation; fix any findings.~~ **Done** — PR #8 was
   independently approved and merged, and every P0.2 slice since has branched
   from `main`.

Integration-audit findings left open by choice, scheduled rather than fixed:

- `lib/preseason/runtime.ts` hardcodes campaign `preseason`, mode `live` and
  currency EUR while `lib/platform/config.ts` validates `CAMPAIGN_ID`,
  `RANKING_MODE` and `RANKING_CURRENCY` that nothing consumes. Wiring them
  naively is more dangerous than the gap: `RANKING_MODE` defaults to `test`, so a
  deployment missing `APP_ENV` would flip the public board to test mode. Close
  this together with production configuration in P0.14.
- `/rankings/promotion` is currently a bare re-export of `/rankings`; P0.9.
- `companies.ranking_eligible` and `participants.ranking_eligible` are kept in
  step only by `setEligibility` and the backfill, with no database-level tie;
  P0.6.
- eligible support is computed twice, by `calculateBoard` for the public board
  and by the ledger ceiling. Both now use the same policy, but P0.6 should make
  the board read the ledger instead of recomputing.

Open items requiring founder or reviewer action:

- Merging and review acceptance stay with the independent reviewer/founder. The
  `gh` CLI is authenticated here now, so the agent reads PR review threads and
  posts PR and issue `#6` comments itself, but it does not approve, merge or
  self-accept its own work.
- The primary Google Workspace mailbox is **`office@origintrophy.com`**: the one
  user that exists (Admin console, read 2026-09-24), confirmed by the founder the
  same day. An earlier plan here named `petr@origintrophy.com`, which was never
  created; `lib/email/config.ts` uses `office@`. On that date there were no
  aliases and no groups. The founder then approved `hello@`, `support@`,
  `billing@` and `legal@` as aliases of `office@`. They are not created yet,
  because the Admin console asked for the founder's password again. Gmail went
  live on the apex MX the same day (issue #39). Code never provisions
  Workspace.

> **Pending review — mail replay repair (2026-10-01).** Branch
> codex/mail-delivery-replay, based on PR #84 exact fc16c747f8ade77334bdd3de477788bfa4693a21.
> Repairs deployment retries with an encrypted, immutable provider-request store
> before network I/O, including preserved pending v1 outboxes, and repairs the
> founder browser/export mark. Existing auth consumption guards are unchanged.
> No P0.4 checkbox is completed and no sending/deployment is enabled.
> docs/MAIL_PROVIDER_REPLAY.md defines rollout, TTL, archive provenance and tests.
> Needs independent exact-SHA review; this is not acceptance of the stacked
> mail foundation or the separate Business reviewer/admin integration.
## Resume point — Business final-review workspace (2026-10-01, pending independent review)

Founder authorized completing the Business approval/rejection journey while
customer mail remains with the founder and Claude. Branch
codex/business-final-review starts from accepted main
fe46b65d0dae16f7e53a6ad00eb3d7d5fe1cbbbd; it does not stack on unreviewed #54.

The narrow slice adds /review, an authorized /account link, real application
review evidence, and final approval/rejection HTTP endpoints over the accepted
CompanyWorkflow transaction. Existing start/change-request actions work on the
screen; pending applicant corrections are visibly waiting rather than actionable.
No new role grant, schema, mail transport, payment, ranking credit or product rule.
Approval unlocks the existing readiness boundary; checkout remains P0.5.

Regression coverage includes single-winner/replay behavior, reviewer-role and
membership/disabled-account TOCTOU, audit rollback, literal checks, CSRF/session/
Origin/rate guards, real persisted applicant/payment state and UI safety/states.
Details and explicit remaining limits: docs/BUSINESS_REVIEW_WORKSPACE.md.

P0.3/P0.7 checklist items remain unchecked until independent acceptance and
required integration. Reviewer provisioning/admin integration, full operator
workspace, browser QA, mail projection and checkout remain separate work.
Exact HEAD/PR/command results are recorded in the AI REVIEW REQUEST and issue #6.
Do not merge or deploy this authorization-sensitive slice before independent review.
---

## Platform roles, `admin-origin` and `guest`

> Historical implementation/resume snapshots follow. Their branch, review and release status is superseded by “Current private deployment handoff — 2026-10-01” at the end of this file; earlier pending-acceptance and migration-collision instructions are not current rollout guidance.

Branch `claude/p0-admin-guest-roles`, rebased onto `main` at `fe46b65`.
Requested by the founder so they and a tester can walk the real product from a
real session without being able to change anything.

Implemented and gated on the branch (check pass, lint 0 errors, 546 tests pass,
build pass):

- [x] `platform_role` of `user` / `admin` / `guest`, one source of truth in
      `lib/auth/roles.ts`, with database triggers refusing any other value.
- [x] A login name, so the two operational accounts sign in as `admin-origin`
      and `guest` on the ordinary `/sign-in` page rather than as an address.
- [x] `/admin`, which answers 404 to everyone who is not an administrator so the
      surface cannot be enumerated. It renders no operational tools yet: those
      are their own reviewed slices.
- [x] The guest read-only guarantee at `guardMutation`, the single gate every
      state-changing endpoint already passes through, so a mutation written later
      is refused for a guest without anyone remembering to add a check.
      Sign-out is the one named exception.
- [x] A required TOTP second factor for the administrator, the secret sealed with
      the deployment's envelope key so a database read alone yields nothing.
- [x] Per-account sign-in rate limiting in addition to the per-client limit.
- [x] `scripts/bootstrap-operational-account.ts` and
      `docs/OPERATIONAL_ACCOUNTS.md` — the password is typed at a terminal with
      echo off, hashed locally, and only the hash is written. It is never in the
      repository, an argument, a file, a log or a GitHub Secret.
- [x] Authorization tests for all three roles, and the bootstrap SQL exercised
      against the real migrated schema.

Not done, and not claimed:

- Nothing from this branch is deployed anywhere, and the bootstrap has never
  been run against a real database. It is runnable now - the ordering blocker
  was #49, which is merged, so the bootstrap hashes with scrypt at the cost the
  deployed runtime accepts.
- `/admin` deliberately renders no operational tools. The Business review
  queue, delivery and suppression state and the support ledger are their own
  reviewed slices.

Next: independent review, merge, apply `0024` to the preview database with
`npm run cf:preview:migrate`, deploy, and only then ask the founder to run the
two bootstrap commands - the passwords are theirs to choose and nobody else
ever sees them.

### Operational administrator security correction — 2026-10-01

- Original PR #54 HEAD c14b7d2f7c90506b228d8eab7e810a5b052100d1 has actual
  passing CI 36675062398: 555 tests and check/lint/build. Independent inspection
  reproduced security failures; green CI is not acceptance.
- Correction branch: `codex/admin-auth-hardening`, based on that exact #54 HEAD.
  It requires independent review and is not deployed or accepted.
- Administrator login requires an intact sealed second factor. The bootstrap
  CLI and SQL builder refuse password-only administrator provisioning.
- A successful TOTP step is consumed once in the same atomic batch as the
  fresh session and success audit. Replays/concurrent losers create no session
  or success audit. Higher accepted steps exclude older accepted-window codes.
- Session creation rechecks enabled state, verified credential, platform role
  and exact enrollment inside that batch. Disable/password/role/factor changes
  between inspection and commit fail closed. Audit failure rolls back the
  session and factor consumption.
- Migration `0025_totp_replay.sql` adds the consumed-step column and has not
  been applied remotely. Pending mail replay PR #86 has a conflicting `0024`:
  reconcile numbering on the accepted integration branch before combining
  these migrations; do not apply pending branches blindly together.
- PR #85 remains unaccepted. Operational admin does not automatically satisfy
  the existing Business reviewer role/work-domain guard. Do not invent proof.
- Independent Claude review attempt returned HTTP 429, weekly limit resetting
  2026-10-03 19:00 Europe/Prague; no independent approval was produced.
  Review #85/#86 exact HEADs and this correction when a reviewer is available.
  No production mail, payment, role provisioning or merge occurred.

Local correction gates: targeted admin tests 28/28; full suite 573/573; check
PASS; lint PASS with the three existing warnings; build PASS. This is
implementation validation, not independent acceptance or production readiness.

Accepted-main update: Claude sign-in timing PR #53 was independently reviewed
by Codex at 4fcab4ba362599eec1147169bd6569a5a314631c (22 targeted tests; actual
CI 36632932540: 546/546 and all gates) and exact-SHA merged as
5279dea37c8be43784ccd7cc18ef063e0ccbfbb7. Before final acceptance of #54/#88,
integrate that main and preserve the awaited bucketed rejection audit. This
correction still uses the original #54 base. #53's nonblocking test follow-up:
record actual statement execution rather than only prepare() calls.
## Sign-in timing oracle — found and fixed 2026-09-29

Found while producing the preview smoke evidence for the scrypt ceiling fix,
not by a test: every unit test passed, because the difference only exists where
a database write costs a network round trip.

`signIn` answered every failure with the same `401 invalid_credentials` and
spent the same derivation on every path. But only a rejection for an account
that **exists** had an audit row to write, so that path awaited a D1 write the
others did not.

First noticed in a noisy run (wrong password 483, 357, 314, 342 ms against
unknown 266, 280, 290 ms). Re-measured properly on the deployed preview, four
samples each after a warm-up request so no cold isolate lands in the data:

- wrong password, known address: 328, 340, 307, 360 ms — median **334**
- unknown address: 302, 307, 298, 317 ms — median **304**

Thirty milliseconds on a ~300 ms request, not the 60-80 the first run
suggested. Small, but consistent in every pairing, and consistent is all an
account-existence oracle needs — which is exactly what answering sign-up and
sign-in neutrally is meant to prevent.

Fixed by making every rejection run the same bucketed audit statement
(one row per subject per hour, subject `unknown-identifier` and `actor_id` NULL
when there is no account). The bucket is what makes the paths identical rather
than similar: an unknown identifier has no per-attempt subject to name, so a
per-attempt row was only ever possible where the account exists. It also stops
an unauthenticated caller growing `audit_events` without limit by guessing at a
known address. The attempted address is never stored.

Measured again after the fix, same protocol on the same preview: wrong password
379 ms against unknown 429 ms (pooled across the evening's samples, 460 against
483). The sign reversed and the difference is inside the spread, so the
systematic disadvantage for an address that exists is gone.

**The timing is evidence, not the guarantee.** Edge latency varies far too much
to prove the absence of a small gap — one sample in this run came back at
1672 ms — so the regression test counts the statements each path executes.
That is the invariant. **And a comment claiming two paths do comparable work is
not a guarantee either:** this one was already there, and was already wrong.

### Admin foundation accepted-base reconciliation — 2026-10-01

The correction now includes accepted main `5279dea37c8be43784ccd7cc18ef063e0ccbfbb7`. The awaited bucketed rejected-sign-in audit from PR #53 is preserved alongside guarded session creation and TOTP replay prevention. Full foundation review against current main is still required; no approval, remote migration or deployment is implied by this integration. Independent subagent review is now available at the founder's request, so Claude's weekly limit need not delay that review.
### Sign-in audit test follow-up — 2026-10-01

- Accepted PR #53 was merged at main 5279dea37c8be43784ccd7cc18ef063e0ccbfbb7
  after independent exact-SHA review and actual CI 36632932540 (546/546 and
  check/lint/build). Main post-merge CI 36835412191 is SUCCESS.
- Separate safe branch `codex/signin-audit-execution` implements its nonblocking
  test-only follow-up: the SQL recorder counts completed first()/all() calls,
  including bound statements, rather than merely prepare(). An unused prepared
  statement no longer satisfies the rejected-signin work-path assertion.
- Added a regression that preparation/binding records no operation and actual
  completed reads record one each. No production auth, schema, HTTP, provider,
  money or product behavior is changed. This follow-up is not accepted or merged.

### Business final-review accepted-base reconciliation — 2026-10-01

PR #85 was independently reviewed at `72289e2418ed218f5c3aeba6eaca48d4c70afb2e` by a fresh review subagent: APPROVED WITH FOLLOW-UP. The branch now includes accepted main `a2843ad17deb4841438fd0ee972456c4485c6245`, preserving PR #53 rejection-audit behavior and PR #89 executed-query tests. Re-review and exact-HEAD CI are required before merge. Outstanding follow-ups: real reviewer provisioning/browser smoke; refuse suspension overwrite before moderation integration; paginate/separate waiting applications beyond the current 50-row queue. Operational admin role alone must not manufacture Business reviewer standing or work-domain verification.

### Mail replay accepted-base integration — 2026-10-01

Independent agent Peirce reviewed the complete technical mail parent at `fc16c747f8ade77334bdd3de477788bfa4693a21` and replay repairs at `a01dbcd8d7a2ae559a97af6ad17d071042e8f856`: APPROVED WITH FOLLOW-UP. The branch now includes accepted main `26fb4de694cf779748f969f8841560ab1f0175bd`, preserving accepted sign-in enumeration protection, executed-query regression and Business final-review workspace. The unapplied mail migration is renumbered from0024 to0027 so it cannot collide with pending admin0024/TOTP0025/mutation0026. Those auth changes are not implicitly accepted by this mail integration. Fresh/upgraded chain and exact-head gates/re-review remain required before merge. No remote migration, delivery enablement or production-provider configuration occurred. Preserve known original sending lineage/configuration and quiesce both queue/scheduled drains before the first worker rollout; actual inbox/browser and language quality remain launch gates.

### Independent admin foundation review corrections — 2026-10-01

PR #88 review at `ac1959ba3a14bd62d48eda6c1d513a4f8fe89cb9` returned CHANGES REQUIRED: shell argument splitting on Windows, bytewise Unicode password corruption, missing provisioning audit and guest demotion/revocation during browser writes. Corrections remain under independent re-review; they are not deployed or accepted. The branch includes accepted main `26fb4de694cf779748f969f8841560ab1f0175bd` (Business final-review PR #85 accepted at exact `fbe3f2fbf736a8be7a92453ed99c0cd59bae3388`, actual CI36839445339:561/561 plus check/lint/build). PR #89 executed-query tests were accepted at `2814b6e607a7275c1189144fbaae46e9cc4b3f06`.

Authenticated browser mutation contexts now carry a request-local database capability that rechecks enabled/current nonguest standing and the original active unexpired session in the same atomic D1 batch as every write. Migration0026 provides a named CHECK assertion; its transient row is removed before commit, and rejection rolls the entire batch back. Existing domain/ownership/revision guards remain necessary. Anonymous credential/token paths and the explicitly permitted guest sign-out retain their semantics. Rate-limit/session telemetry is not a claim that guest Business data may mutate. MFA rejection audits use the accepted hourly bucket.

Remote schema migration, secure envelope-key configuration, real reviewer-role/work-domain provisioning, private deployment/browser smoke and mail-worker rollout remain separate operational gates. Do not fabricate proof or enable payments/email to make a green screenshot.

### Draft creation audit atomicity follow-up — 2026-10-01

The admin integration review also identified an inherited split between creating a Business draft and writing its creation audit. These now share one transaction, with the dependent audit bound to the fresh winning draft ID. Audit failure rolls back the draft and the mutation permit; unrelated SQL failures still propagate. Regression coverage exercises the real endpoint and migrated SQLite schema. Independent exact-HEAD review remains required; no remote migration, provisioning or deployment has occurred.

### Admin final re-review corrections — 2026-10-01

Independent review of cd2ec647 required two further corrections: session expiry now uses the authoritative SQL execution clock rather than a pre-submission binding, and typed authorization loss passes through inner brand-upload/registration catches to403. Native delayed-batch, millisecond-equality, and actual endpoint demotion/revocation regressions were added. No new role grant, provider configuration or product rule. New exact-HEAD review/CI still required; not merged/deployed.

### Accepted admin/mail foundation integration — 2026-10-01

PR88 independently accepted exactda4b5c969435cda2f4991f5db709004c17a21179 (83/83 independent targeted tests, Miniflare D1 delayed-expiry rollback probe, actualCI36869157730:635/635+allgates), merged asmainda9f36edbc2b0ea70b9a02e47ddcae75a6646033. All reported admin code blockers resolved; private migration/key/provisioning/browser gates remain operational work. This mail branch now integrates ONLY that acceptedmain, preserving its platform-role schema and mutation assertion alongside the accepted mail snapshot table0027. Full fresh/upgraded migration checks, complete tests/gates and independent exact-HEAD integration-delta review still required; not merged/deployed or sending mail. Prior pending statements above are historical resume snapshots superseded by this entry.

### Historical pre-deployment private release resume — 2026-10-01

- PR #88 accepted exact da4b5c969435cda2f4991f5db709004c17a21179; merged main da9f36edbc2b0ea70b9a02e47ddcae75a6646033. PR #86 accepted exact 75be0a42530f76339afb91316c30fbf55e2e5489; merged main 53f8b0b597fccb11633434946cf16a7192cee0ad. Mail uses 0027; admin 0024–0026 are retained and the numbering collision is resolved locally.
- PR #90 on codex/private-reviewed-release integrates only this accepted main. Its seven lifecycle regressions and exact final integration remain pending Turing’s independent review. Parent combined gates: 736 tests passed; check passed; lint 0 errors/3 existing warnings; build passed. This records parent results, not independent acceptance.
- Sites remains version 6 from source 0774eebbdc590a3bd42005ace8760cf00141d8bc, private to its single owner. PR #90 is not deployed. The founder authorizes deployment after review; retain version 6 for rollback and verify exact source/audience after publication.
- Remote migrations 0024–0027, internal MFA key/key-ID configuration, genuine account/reviewer provisioning and browser operational checks remain open. /admin is a placeholder; Business reviewer standing and work-domain proof remain separate. Preserve CSRF/session protection and keep live providers, mail, payments and queue/scheduled drains disabled.
- The 460-sample static email preview is inert and uses the painted-ring PNG; it proves neither actual delivery nor the new outbound mark. docs/PRIVATE_SITE_UPDATE.md and docs/ADMIN_SESSION_SECURITY.md carry current guidance. Earlier release/resume statuses above are superseded historical provenance; no new product rules or launch completion is claimed.

### Current private deployment handoff — 2026-10-01

- PR #90: Turing independently APPROVED WITH FOLLOW-UP exact f72a53048c7f96a0499426bdccd93d770f132d57, including seven lifecycle regressions; actual CI 36878096497 passed 736 tests/check/lint/build (0 lint errors, 3 existing warnings), tree 6850de24885bdf91aa9b52477272822803628033. Merged main bf966c0e65cb2f0fcf2e6181749e851dedef4d57; actual main CI 36880024373 SUCCESS. Accepted PR #88/#86 references and admin 0024–0026/mail 0027 numbering above remain valid.
- Verified full-foundation rollout: Sites version 7 deployed exact f72a53048c7f96a0499426bdccd93d770f132d57: SUCCEEDED appgdep_6abea27785f881918c977aedb68f9579; opaque version appgprj_6aa811cd63e4819184f7ddd6908add59~appgver_0dc634d72cac819195ec83db04d41a52; environment revision 6. Policy revision 3 remains single-owner private, with no external viewers/groups.
- Required account role/TOTP fields and mutation_authorization_guards/mail_provider_requests were verified post-deployment. Internal MFA base64-encoded 32-byte AES key/key ID sites-private-k1 configured with DPAPI-protected backup; no key value recorded. CSRF preserved. There are 0 application accounts: no app-admin/TOTP or Business reviewer/work-domain proof yet. /admin remains a placeholder; real provisioning and authenticated operational browser checks are next gates.
- Owner-browser homepage/real empty board (0 companies), desktop 1280/mobile 390 without overflow, and the inert 460-sample viewer (Czech welcome HTML, English reset plaintext/mobile-390 toggle) were verified with a clean console. Standard OAI-Sites-Authorization Bearer owner GET /, /sign-in and /api/auth/csrf returned 200; CSRF token field present, no value recorded. Anonymous homepage/sign-in/CSRF/brand-mark/email-preview GETs remained 401. The earlier raw-header 401 is superseded. Positive owner API reads do not prove an app session, successful sign-in or full Business end-to-end behavior.
- Live providers/mail delivery/queues/scheduled drains/Stripe remain disabled. Dynamic OS reduced-motion and real GPU context-loss browser certification remain follow-ups, with seven runtime cases as current evidence. CAPTCHA remains a separate public-launch follow-up. Preserve approved art/prices/ranking/privacy and single-owner access.
- This codex/private-release-handoff slice changes only release documentation and the stale banner in the viewer/importer, with no authentication or provider behavior changes. Private banner publication requires its own independent exact-source review and passing CI. It may publish as a later Sites version; none is claimed here. Record the actual subsequent deployment/version and access checks in master issue #6 without another doc commit solely to advance the version label. Earlier pending-review/version-6/schema/key snapshots are superseded by this entry; version 6 remains a saved rollback point. Current details: docs/PRIVATE_SITE_UPDATE.md and docs/ADMIN_SESSION_SECURITY.md.

### Mail recovery actions and complete Czech copy — 2026-10-01

Founder-requested narrow copy follow-up on codex/mail-retry-actions, based on accepted main a10f7275777855bc3c009a1d43d0ba74536eadaf; this explicitly includes the seven Czech fallback translations without advancing unrelated launch work.

- payment_failed now says “Zkusit platbu znovu” / “Try payment again”; application_changes_requested says “Upravit přihlášku” / “Edit your application”; brand_asset_rejected says “Nahrát nové logo” / “Upload a new logo”. Only these three CTA labels change across the existing 20 locales. Supplied trusted app links remain unchanged. /join/business supports reopened application editing and replacement logo upload; its payment panel still reports checkout_not_implemented. The payment CTA returns to the safe app entry for a future attempt; it creates no GET money mutation, reuses no old Stripe session and promises no live checkout. Success/refund actions remain unchanged.
- All 23 templates now have complete authored Czech messages. The four ranking notices, support_request_received and two newsletter templates add Czech subject/body/action/after and the appropriate footer, including a Czech marketing footer. These seven catalog entries support en+cs only; the other 18 requested locales still receive an explicitly English whole-message fallback. Sponsored positions retain their confirmed-eligible-support/refund meaning, not quality or purchase guarantees. This is copy coverage, not a claim of marketing transport readiness or independent final acceptance.
- Only those ten changed templates advance from v2 to v3. Legacy-v1 assets and the sealed provider-request pipeline are unchanged. A real migrated-SQLite regression verifies a pending encrypted v2 body/envelope is replayed unchanged without rerendering, while a fresh request uses v3.
- Regenerate with node scripts/import-mail-preview.mjs: the existing canonical scripts/preview-email-templates.ts writes a temporary sample viewer and the importer reuses the approved painted PNG. Czech demo review notes are Czech-only, English demos use English notes, and actual reviewer/user notes remain verbatim data. The 460 samples retain sandboxing, example.invalid links and unchanged viewer executable code. Repeat generation is byte-identical; the 13 untouched templates (260 samples) remain unchanged.
- Targeted renderer/catalog/replay/preview/layout/application-mail tests: 61/61 passed. TypeScript (no emit, incremental disabled), scoped lint (0 errors/warnings) and git diff --check passed. Parent full gates, exact-source CI and independent review remain required before acceptance/publication. No commit, push, deployment, provider configuration, auth, finance, schema, pricing or ranking-rule change occurred.

### Complete remaining email locales — 2026-10-02

Founder-authorized translation-only follow-up on codex/mail-complete-locales, based on accepted adecbab262671161ee456e847e7d953baadc9536. Implemented the seven remaining purposes (four sponsored-ranking notices, support_request_received, newsletter_confirmation and newsletter_welcome) in de/fr/es/pt/it/pl/uk/ru/ar/hi/bn/zh/ja/ko/id/tr/vi/nl, including localized marketing footers. All 23 templates now cover the 20 product locales; unknown locale tags still resolve to a whole English message. Only the seven changed purposes advance from v3 to v4. The accepted English/Czech wording, all 16 launch-critical template translations and legacy-v1 assets remain intact.

The canonical 460-sample preview was regenerated with scripts/import-mail-preview.mjs. Only the two fixed DEMO review notes are localized for each selected locale; real reviewer notes and customer/company names remain verbatim input. The viewer UI/scripts remain Czech and unchanged, links remain example.invalid, sandboxing and the approved painted PNG are retained, and regeneration is byte-identical. Preservation comparison passed for 334 accepted rendered records after normalizing only intended version metadata and the 36 authorized demo-note substitutions. An aggregate rendering regression also pins the accepted English/Czech subject/body/actions/after/footer exactly.

Targeted mail regressions: 69/69 passed. Coverage includes the complete locale matrix, UTC single-use expiry, Arabic RTL, localized unsubscribe/consent wording, sponsored-support/no-quality-verdict semantics, caller-link and interpolation safety, demo-only localization, and unchanged encrypted v3 provider replay with fresh v4 requests. Local full suite passed 753/753 before a final test-only explicit note-narrowing assertion; the affected preview tests then passed 6/6, the complete TypeScript check passed, and affected-test lint passed. Full lint passed with 0 errors and 3 pre-existing warnings; build passed before that test-only repair, with no product source or preview changes afterward. These are local implementation gates, not final-commit CI or independent acceptance.

Copy is a natural, faithful best-effort translation, not a native-editor certification. No auth, sender, queue, schema, provider/configuration, finance, product-rule, company-name or real-reviewer-note behavior changed. Marketing/service classification and immutable provider payload behavior are preserved; translation completion does not enable marketing transport. Independent exact-source review and actual CI remain required before acceptance/publication. No commit, push or deployment performed; parent owns the review/release workflow.


## Resume point — recipient locale propagation (2026-10-03, pending independent review)

PR #93 independently accepted exact 39b7c74 with actual CI 36952886803 (753 tests),
then merged as accepted main 9cb301404958e3377ea8eea8769823940d002336. This supersedes
the translation entry's historical pending-review status; no publication is claimed here.
Branch codex/mail-recipient-locale is rebased onto that accepted main, preserving
both translation and recipient-locale provider-request regressions. Migration 0028 adds account language
preference and snapshots to the two existing mail outboxes. New signup uses the
site resolver without changing a duplicate account; authenticated picker and
successful sign-in sync through a CSRF/rate/session/role guarded own-account endpoint.
Anonymous/shared guest selection stays cookie-only. Existing verification/reset/
work-email fulfilment and application projection carry the snapshot into the immutable
provider-request render callback; v1 lineage keeps the archived renderer and original
sender locale. Password-reset scheduling remains lookup-free and intents unchanged.

No welcome/security triggers, translations, provider configuration/activation,
production migration, secrets or live email. The coherent local commit remains
pending independent critical review, actual CI and parent-managed push. Pre-rebase
gates passed: 763/763 tests, check, lint (0 errors/3 existing warnings), and build.
No P0.4 checklist is marked done. Design and coverage:
docs/MAIL_RECIPIENT_LOCALE.md. Frozen diff and gate results will be reported to parent.


### Third-party support information/discovery — 2026-10-04 (pending independent review)

Founder-authorized read-only slice on codex/third-party-support-info, based on accepted
main 8586c1191a9e25f16c65ab9b3f3c6f1f742e8fbb. /support and
/companies/[slug]/support share standalone copy in all 20 site languages. A visible
company-profile information CTA binds the exact persisted live public Business board
row; unavailable remains distinct from not found with native retry and ranking
links. Only that row's ID reaches the existing approved-logo reader; company names are escaped and isolated with bdi.
SponsoredDisclosure links to the general explanation. No existing locale catalogs,
global styles, schemas, authentication, financial behavior or product rules change.

The approved ranking rule is stated plainly: higher confirmed eligible commercial
support means a higher sponsored position; refunds/chargebacks reduce eligible
support. Third-party checkout remains explicitly planned/unavailable, with no payment
control, guaranteed position/quality/Games result or payout promise. The information
page does not claim the canonical support ledger already feeds the legacy public
board. People support is not enabled. P0.5 and P2.1 remain unchecked.

Actual esbuild-rendered route tests cover recipient/query binding, encoded slugs,
unavailable/404, approved-logo wiring, escaped names/bdi, discovery CTAs and all 20
locales. A migrated-SQLite regression drives the existing live board and proves no
writes on GET; the unchanged foundation suite covers recipient/order/source/refund
safeguards. Local gates passed: targeted 48/48, full 777/777, check, lint
(0 errors/3 existing warnings), build and diff-check. Exact-source independent
review remains pending; parent owns push, actual CI and deployment. No production
activation or deployed screenshot acceptance is claimed.

## Resume point — Flows localisation (2026-10-06, pending independent review)

Branch `claude/localize-flows`. Reported by the founder: switching the site to
Czech left every account/onboarding form in English.

**Done (code, tests and gates; not yet independently reviewed or merged):**

- [x] Per-language catalogues for all account and Business onboarding copy:
  `lib/i18n/flows-<locale>.ts` for the 19 non-English languages, `flows-en.ts`
  stays the typed source (232 keys), `lib/i18n/flows.ts` gathers them as
  `flowCatalogs` / `flowsFor(locale)` (English for any unknown locale),
  `parseFlows` in `lib/i18n/parse.ts` refuses a missing, duplicate, unknown or
  empty key at import time, and `getLanguage()` now also returns `f`, the
  visitor's flows catalogue.
- [x] Every importer uses the visitor's language: server pages read `f` from
  `getLanguage()`; client components take a `messages` prop (default English, so
  no existing caller changed) - the browser never receives all twenty languages.
  `credentialProblem` / `authErrorMessage` take an optional catalogue. Covered:
  sign-up, sign-in, forgot/reset password, verify e-mail, account, join,
  join/business (+ verify), site header sign-out, auth form, password forms, token
  consumer, verify panel, application form, logo panel, payment step panel.
  Strings that were hard-coded English in `AuthForm` and the raw field keys in the
  "still needed" line are now catalogue copy / on-screen labels. There is no
  `checkout-form` component in the repository yet and `/review` does not use this
  catalogue, so neither needed changing.
- [x] Application form: format placeholders (`example.com`,
  `https://www.example.com`, `name@example.com`, `CZ`) and hints; domain and
  website tidied on blur and when saved, on the client and - authoritatively - on
  the server (`lib/business/input-normalization.ts`, applied by the draft schemas
  before the unchanged strict rules); a confirmed work e-mail is not asked for
  again; editing a confirmed domain/work e-mail disables submit and sending until
  saved and confirmed again; field-specific refusal messages.
- [x] Tests: `tests/flows-i18n.test.ts` (completeness for 20 languages,
  placeholder/number/URL/product-name parity, not-English and script checks,
  rendered Czech/English pages), `tests/business-input-normalization.test.ts`,
  `tests/business-application-form-interactive.test.ts`. Two existing tests that
  asserted "a bare domain is a refused website" now assert the new behaviour
  (completed to `https://`), and two source-shape assertions follow the pages.

**Honest limits - not claimed done:**

- [ ] The 19 translations were written without a native reviewer. Czech was
  written with the most care (informal "ty", gender-neutral where possible);
  the rest are competent but unreviewed. The legal-adjacent strings (attestation,
  terms prompts, payment/refund disclosures, logo and role copy) should get a
  native/legal read before launch.
- [ ] Versioned legal wording stays English: `BUSINESS_PARTICIPATION_TERMS`
  (statement, summary, document) and the logo permission statement/disclosure,
  each recorded against a version. Translating them needs counsel-reviewed text
  and a new version, not a catalogue edit. They render verbatim, `lang="en"`.
- [ ] Mail templates, the review workspace and the policy pages are outside this
  slice (they have their own catalogues).
- Review required before merge: authorization/verification/claim flows and the
  server-side normalisation of the claim identity (a domain pasted as a full
  address must not roll the claim generation when it is the same domain).
- Gates on this branch: `npm run check`, `npm run lint` (0 errors, 3 existing
  warnings), `npm test` and `npm run build` pass.

## Resume point — marketing home, Founding Ten counter and empty-board invitation (2026-10-05, pending review)

Branch `claude/marketing-home` (from `origin/main` @ cdfeb29). Implements slices 1, 2
and 7 of the conversion/copy audit, plus the copy-table rows for the home page, the
"Kam patříš?" fork, Founding Ten and the empty board/podium. Marketing copy and
public UI only: no money, ranking, auth or database change. It still touches the
public Founding Ten count and the "payments open" decision, so it asks for an
independent read before it counts as accepted.

- [x] One primary gold CTA "Získat místo na pódiu" / "Claim your place" to `/join`
  with a text link "Podívat se na žebříček" to `/rankings`; the duplicate hero-bottom
  link is gone; the home CTAs (hero, Founding Ten strip, entry section, phone card)
  all use the same label.
- [x] Concrete hero headline and lede, eyebrow "ZAKLADATELSKÁ SEZÓNA". New keys
  `homeTitleA/B` and `homeLede` so the People page, which shares `titleA/titleB`,
  keeps its own headline.
- [x] Honest pre-launch trust line (`preparing`): payments are not taken yet, rules
  are shown first. No Stripe or refund claim anywhere; the Stripe/refund trust line
  stays blocked on live checkout and the final refund policy.
- [x] Founding Ten strip directly under the hero, price in its headline
  ("Prvních 10 firem od 25 EUR. Pak 50, pak 100.").
- [x] Founding Ten counter and next-tier price (`lib/founding-counter.ts`,
  `components/founding-counter.tsx`) on the home page and in the `/join` header,
  from the confirmed count and the active tier configuration only
  (`foundingPlaces()` now also returns the tiers). Hidden when the data is unreadable
  or inconsistent; states "Místo se počítá po potvrzené platbě."; no timers, no
  invented counts. Sold-out says "Nově 50 EUR" and deliberately gives no remaining
  count for the later tiers (founder approval for showing it is still open).
- [x] Fork copy: company "Obsaď místo na žebříčku firem. Od 25 EUR.", individual
  "Vlastní žebříček, oddělený od firem. Od 10 EUR." (the EUR 10 minimum is the
  founder answer of 2026-09-23).
- [x] Empty board and podium invite: "Pódium je prázdné. První místo je volné." and
  "Zveřejníme tě až po schválení a platbě." The CTA shows a price only when payments
  are open (`lib/preseason/payments-open.ts`, derived from `PAYMENT_PLATFORM_GAPS`,
  so it is false today); otherwise "Vytvořit účet" (or the entry page for a signed-in
  visitor). No fake rows.
- [x] `/join` People badge no longer says "Coming later": "Opening soon", with text
  that says an account can be created now and profile onboarding is not open.
- [x] All new and changed keys exist in all 20 locales (Czech and English written
  carefully; the other 18 translated, each in the register that catalog already uses).
  Tests: `tests/founding-counter.test.ts` (hidden when unreadable or inconsistent,
  open/next-tier text from config, sold-out text, rule line, all 20 locales,
  placeholder parity, empty-board action, payments closed), voice test extended,
  entry-choice order test updated for the new section order.
- [ ] Not in this slice (audit slices 3-6, 8, 9): top-up panel, outbid mail, join and
  checkout copy localisation, share/badge loops, rank-gap cues, FAQ. The board's
  "Způsobilá podpora" label rename and the 20-locale `/join` flow copy remain open.
- [ ] Native review of the 18 non-cs/en translations is still outstanding.

Local gates: check, lint (0 errors, 3 existing warnings), full test suite 788/788,
build. Independent review pending; no push to `main`, no deployment, no production
activation and no live-activity claim.


## Resume point — launch waitlist and milestones (2026-10-05, branch claude/launch-waitlist, pending independent review)

Founder decisions (issue #6, 2026-10-05): payments open as a launch event after the
announcement; a real, consented waitlist on the site; milestones generated from real
data as ready-to-post texts in the admin area, copied with one click. No social
network API, no keys.

Built on origin/main (migration 0032). Migration **0033** follows main's last one (0032, top-up cap exceptions).

Done (local gates only; not independently reviewed, not deployed):

- [x] Waitlist form on the home page (below the Founding Ten strip) and on `/join`: email,
  company or individual, optional company name, an unticked consent checkbox with the
  wording "Pošlete mi e-mail, až se otevře Founding Ten." / "Email me when Founding Ten
  opens." and a link to the privacy text. Public copy in all 20 locales.
- [x] `POST /api/waitlist`: Origin + session-bound CSRF gate, persistent per-client and
  per-address rate limits, consent must be exactly `true`, one 202 answer for new,
  pending, confirmed and unsubscribed addresses (no account/list enumeration).
- [x] `waitlist_signups` (one row per normalized address; consent moment, consent text
  version `waitlist-consent.v1`, locale shown; status pending/confirmed/unsubscribed;
  confirmation secret stored as a hash; stable unsubscribe token). An existing row is never
  rewritten by a repeat request; a fresh confirmation can be requested at most once a day.
- [x] Double opt-in: confirmation mail projected from committed rows into a sealed
  `waitlist_mail_outbox`, rendered with the existing `newsletter_confirmation` template (all
  20 locales), sent through the existing provider boundary by the mail Worker's scheduled
  drain; waits unsent while mail is switched off. Confirm and unsubscribe are buttons on
  `/waitlist/confirm` and `/waitlist/unsubscribe` (a mail scanner opening the link changes
  nothing). Unsubscribe is idempotent, cancels waiting mail, and an old confirmation link
  cannot undo it. Delivery events (bounce, suppression) are matched to waitlist mail.
- [x] No public waitlist count anywhere (TODO(founder decision, issue #6) comments at both
  placements). The count exists only on the operator milestone page.
- [x] `lib/launch/milestones.ts`: pure computation of reached milestones (Founding Ten full
  at 10, 50 and 100 companies, the price change after company 10 and after company 100
  taken from the pricing tiers, waitlist 100/500/1000) and honest Czech + English texts for
  LinkedIn, X and Instagram. Tested at every boundary, for forbidden words, the paid-visibility
  sentence, and X length.
- [x] `/admin/milestones` (administrator only, `notFound()` for everyone else) with loading,
  error-with-retry and empty states, a copy button per text, Czech/English operator copy.
  `POST /api/admin/milestones` authorises on the server (active account, platform role
  `admin`, CSRF, Origin, rate limit), records each reached milestone once
  (`launch_milestones`, `INSERT OR IGNORE`, audit event with a fixed id, SQL re-check that the
  actor is an enabled administrator). `reached_at` is the real confirmation time of the Nth
  company or sign-up.
- [x] Tier change: `launchPricing` early-founders `throughOrdinal` 50 to 100, master plan and
  all 20 `prices` strings updated; boundaries company 10 = EUR 25, 11 = EUR 50, 100 = EUR 50,
  101 = EUR 100 tested.
- [x] Review fixes on PR #111 (pending re-review): waitlist mail drain re-reads outbox row,
  signup (`pending`, same `confirm_requested_at`, token hash present) and the database clock
  in one query just before `sender.send`, cancelling stale rows and expiring against the
  stored `confirm_expires_at` and `handoffNow`, as the auth drain does. An unsubscribed
  address re-requested by a stranger keeps its stored consent; the requested values wait in
  `pending_*` columns (migration 0033) and are applied only by the confirmation link. A
  recorded milestone whose live count is below its threshold shows as "no longer reached"
  with a do-not-repost note (Czech and English).

Not done / open (nothing here is claimed):

- [ ] No launch announcement is sent to confirmed sign-ups. That needs the marketing
  transport, which `MARKETING_ENABLED` keeps off, a sender identity, and the founder's
  go-ahead. Only the double opt-in confirmation is sent.
- [ ] The confirmation uses the transactional mail stream. The catalogue classes
  `newsletter_confirmation` as marketing; founder/reviewer to confirm that sending a
  user-requested confirmation on `mail.origintrophy.com` is acceptable.
- [ ] Privacy text: `waitlistPolicy` is a draft paragraph on the draft privacy page. Controller
  identity, retention period and the legal basis wording need legal review before launch.
  The page is still marked as a pre-launch draft.
- [ ] Milestones are recorded when an operator opens the page. A scheduled recording is not
  built; the stored `reached_at` is still the real time, so nothing is lost by waiting.
- [ ] Company milestones read `founding_entries` (live mode). Its writer belongs to P0.5 and is
  not on main yet; until then no company milestone can be reached, which is the truth. If a
  refund should un-count an entry, that rule belongs to P0.5 and the recorded milestone is
  deliberately never removed.
- [ ] Migration 0033 has not been applied to any remote database.

## Resume point — People name reservation (2026-10-14, founder decision)

The founder chose to keep individuals engaged from day one: they reserve their
public name now, and payments for individuals open 1–2 weeks after the company
launch.

Done (local gates and a local browser run):
- [x] Migration `0034_person_name_reservations`:
  - one active reservation per account and per folded name (case, diacritics
    and punctuation ignored);
  - adult (18+) attestation recorded;
  - the first 100 get the non-ranking Founding Member ordinal, never reissued;
  - an audit event per reservation.
- [x] `lib/people/name-reservation.ts`: cleaning and folding, blocked platform
  names, the concurrency-safe ordinal. `/api/people/reservation`: GET, and POST
  with CSRF, a verified e-mail and a rate limit.
- [x] `/people/reserve`, the People hero CTA with a real reservation count, and
  the reservation with its badge on `/account`. Copy in all 20 locales
  (`lib/i18n/people-reserve.ts`; Czech and English by hand, the rest
  unreviewed).
- [x] Tests: `tests/name-reservation.test.ts`.

Open:
- [x] Releasing a reservation (impersonation reports): the trusted manual CLI
  `npm run people:release-name` (`lib/people/reservation-release.ts`), with an
  operator, a reason and a `person.name_released` audit event in one atomic
  import; the ordinal is kept. Documented in `docs/OPERATIONAL_ACCOUNTS.md`,
  tested in `tests/reservation-release.test.ts`. A reviewer UI is not built.
- [ ] Individuals' payments, public profiles and moderation: the second wave.
- [x] The account page split by world: an individual with a name reservation
  sees the company application only as a secondary link, and the work-email
  row only once a work e-mail is verified. No new copy was needed.
