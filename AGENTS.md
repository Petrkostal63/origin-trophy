# Origin Trophy — agent operating instructions

Before changing the repository, read only these active planning sources:

1. `docs/MASTER_PLAN.md` — authoritative product/architecture/launch specification.
2. `TASKS.md` — ordered execution queue.
3. `docs/AI_REVIEW_PROTOCOL.md` — durable Claude/ChatGPT/Codex handoff and review workflow.

If any old commit, issue, comment or historical assumption conflicts with `docs/MASTER_PLAN.md`, the master plan wins.

## Working rule

Work autonomously from the first unchecked item in the highest-priority section of `TASKS.md`.

Implement the smallest **complete vertical slice**. Do not mark work done because UI renders. Where applicable, the slice must include persistence, authorization, loading/error/empty states, audit behavior and functional next actions.

Do not skip launch-critical P0 work to build Origin Games, native apps, cinematic AI video, speculative hosting migration or nonessential visual experiments.

## Preserve these invariants

- Sponsored Founding Board rank is based on descending total confirmed eligible promotional support.
- Paid sponsored position is commercial visibility, not independent quality or official competitive achievement.
- Future official Games/Trophy results cannot be bought.
- Ranking-support payments, ads and future Games ledgers remain distinct.
- Refunds/chargebacks remove ineligible sponsored-rank credit.
- Demo/fixture values are never presented as real participation.
- Only approved company brand assets render publicly.
- Money/ranking/provider events are idempotent and auditable.
- Security-sensitive mutations use server-side authorization.
- Do not fabricate credentials, payment success, company participation, legal approval or live activity.

## GitHub handoff / independent review

GitHub is the durable communication layer between implementation and independent review. Local agent-chat history is not sufficient as the only record of completed work.

For every coherent implementation slice:

1. Work on a dedicated branch/worktree, not directly on `main`.
2. Keep the change small enough for a complete diff review.
3. Add/update relevant tests and run the required quality gates.
4. Push the branch and open a pull request.
5. Add the structured `AI REVIEW REQUEST` report defined in `docs/AI_REVIEW_PROTOCOL.md`.
6. Use master issue `#6` for blockers, founder decisions, cross-cutting architecture questions, review queue and resume points.
7. Read and resolve independent PR review feedback before treating critical work as accepted.

Database participant architecture, migrations, auth/security, authorization/ownership, money, payments/webhooks, support ledger, Sponsored Ranking, refunds/chargebacks, verification/claim flows and future payout-liability structures require explicit independent review before final merge/acceptance.

While review is pending, continue other safe independent work on a separate branch when possible rather than idling. Do not stack additional critical changes on an unreviewed critical base if doing so makes review or rollback unsafe.

## After each coherent slice

1. Run `npm run check`.
2. Run `npm run lint`.
3. Run `npm run build`.
4. Fix failures before marking the slice complete.
5. Update `TASKS.md` truthfully.
6. Commit completed work.
7. Push the branch and request review according to `docs/AI_REVIEW_PROTOCOL.md`.
8. Continue while safe independent work remains.

If a credential/provider/legal/accounting/usage-limit blocker appears, record the exact blocker and resume point in `TASKS.md` and master issue `#6`, save all safe work, and continue other independent tasks where possible.
