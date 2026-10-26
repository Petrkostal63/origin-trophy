# Origin Trophy — AI engineering handoff and review protocol

This protocol keeps development moving when Claude Code is the active implementation agent and ChatGPT/Codex are used as independent reviewers/orchestrators.

## Shared communication channels

Use GitHub as the durable communication layer. Do not rely on local chat history as the only record of work.

- `TASKS.md` remains the ordered execution queue and truth for completion state.
- Pull requests are the primary code-review channel.
- Master issue `#6` is the coordination mailbox for blockers, founder decisions, cross-cutting questions and resume points.
- `docs/MASTER_PLAN.md` remains the authoritative product/architecture/launch specification.

## Claude Code implementation workflow

For every coherent implementation slice:

1. Pull the latest accepted base branch and inspect `git status`.
2. Work on a dedicated branch/worktree; never implement directly on `main`.
3. Keep the slice narrow enough to review completely.
4. Add/update relevant tests.
5. Run targeted tests, then `npm run check`, `npm run lint`, and `npm run build` before requesting review.
6. Commit with a clear message and push the branch.
7. Open a pull request before treating the slice as accepted.
8. In the PR body or first PR comment, include an `AI REVIEW REQUEST` report using the template below.
9. Do not mark the corresponding `TASKS.md` item complete until the implementation is genuinely complete and review comments are resolved.
10. For critical architecture/financial/security changes, do not merge until an independent review has explicitly accepted the block.

Claude may continue on a different, independent branch while a review is pending. Do not stack unreviewed critical changes on top of each other if doing so would make rollback or review difficult.

## AI REVIEW REQUEST template

```text
AI REVIEW REQUEST

TASKS section/items:

Branch:
PR:
Commit SHA(s):

Goal:

Files changed:

Behavior implemented:

Schema/migration/API changes:

Tests added/changed:

Commands and results:
- targeted tests:
- npm run check:
- npm run lint:
- npm run build:

Security/authorization impact:

Money/ranking/data-integrity impact:

Assumptions made:

Known limitations or risks:

Questions for reviewer/founder:

Suggested next safe task while review is pending:
```

## Automatic independent review (founder decision 2026-10-26)

For every PR opened, the implementing agent starts an independent review agent itself, without waiting to be asked: a fresh agent that did not write the change, given the diff and these invariants, reports BLOCKING / SHOULD-FIX / NIT findings and a verdict. The report is saved as `docs/REVIEW_PR<n>.md` on the PR's branch, BLOCKING and SHOULD-FIX findings are fixed on the same PR, and the outcome is summarised on the PR. This is an AI review: it never counts as legal approval, and the founder still merges.

## Independent reviewer workflow

The reviewer must inspect the actual GitHub diff and not rely only on Claude's summary.

For every review:

1. Read the current `docs/MASTER_PLAN.md` and relevant `TASKS.md` requirements.
2. Inspect every changed file in the PR/diff.
3. Check for unrelated edits and accidental scope expansion.
4. Verify tests cover the intended behavior and important failure cases.
5. Verify no fixtures/demo data can be mistaken for real production participation.
6. Verify server-side authorization for sensitive writes.
7. Verify money uses integer minor units + currency and no floating-point financial accounting.
8. Verify payment/provider/ranking events are idempotent where required.
9. Verify Business and People ranking universes cannot leak into each other.
10. Verify refunds/chargebacks/reversals cannot leave stale sponsored-rank credit.
11. Verify no founder-approved product rule was silently changed.
12. Leave explicit `APPROVED`, `APPROVED WITH FOLLOW-UP`, or `CHANGES REQUIRED` feedback on the PR.

When changes are required, the reviewer should identify the exact file/behavior/risk and the acceptance condition for the correction.

## Critical-review gate

The following areas require explicit independent review before merge:

- database participant architecture and migrations;
- authentication/session/security boundaries;
- authorization/roles/ownership;
- payments/webhooks/idempotency;
- support ledger and financial accounting;
- Sponsored Ranking calculation/recalculation/tie-breaks;
- refunds/chargebacks/reversals;
- verification/claim/ownership flows;
- future payout/reward liability structures;
- production-secret or provider integration boundaries.

For these areas, Claude may implement and test but must keep the change reviewable and must not treat it as finally accepted until the review gate is satisfied.

## Master issue #6 mailbox

Use issue #6 for messages that are broader than one PR, for example:

- `BLOCKER:` external credential/provider/legal dependency;
- `FOUNDER DECISION REQUIRED:` product decision that cannot be inferred from the master plan;
- `ARCHITECTURE QUESTION:` cross-cutting design concern;
- `RESUME POINT:` exact branch/commit/task state when work must stop;
- `REVIEW QUEUE:` links/identifiers of PRs awaiting independent review.

Do not use issue #6 as a substitute for PR-specific diff review.

## Quality and speed rule

The goal is not to make Claude wait for every routine decision. Keep safe independent work moving in parallel, but preserve hard review gates around money, ranking correctness, auth/security and participant architecture.

No task is complete merely because the UI renders or a model reports success. Completion requires implemented behavior, relevant persistence/authorization, tests, quality gates, truthful `TASKS.md` state and required independent review.
