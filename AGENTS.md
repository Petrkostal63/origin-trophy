# Origin Trophy — agent operating instructions

Before changing the repository, read only these active planning sources:

1. `docs/MASTER_PLAN.md` — authoritative product/architecture/launch specification.
2. `TASKS.md` — ordered execution queue.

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

## After each coherent slice

1. Run `npm run check`.
2. Run `npm run lint`.
3. Run `npm run build`.
4. Fix failures before marking the slice complete.
5. Update `TASKS.md` truthfully.
6. Commit completed work.
7. Continue while safe independent work remains.

If a credential/provider/legal/accounting/usage-limit blocker appears, record the exact blocker and resume point in `TASKS.md`, save all safe work, and continue other independent tasks where possible.
