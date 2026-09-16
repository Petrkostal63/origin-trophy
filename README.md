# Origin Trophy

Origin Trophy is building a premium global company-competition platform.

The **current launch product** is a paid pre-season called the **Sponsored Founding Board**: approved companies can buy clearly disclosed promotional support/visibility, and the board ranks them by total confirmed eligible support. This sponsored ranking is commercial and is **not** the future official competitive Trophy.

The future **Origin Games** layer will let verified companies compete directly through skill/strategy formats. Games results and the official Trophy cannot be bought.

## Single source of truth

There are only two active planning files contributors/Codex should use:

1. [`docs/MASTER_PLAN.md`](docs/MASTER_PLAN.md) — authoritative product, architecture, launch and acceptance specification.
2. [`TASKS.md`](TASKS.md) — ordered execution checklist derived from the master plan.

If an old commit, issue, comment or historical document conflicts with the master plan, **the master plan wins**.

Do not create parallel product specs unless the founder explicitly asks for one. Update the master plan instead.

## Current implementation status

The repository contains a polished responsive frontend scaffold with routes for homepage, rankings, Sponsored Founding Board, countries, sectors, company profiles, joining and a future Games teaser.

However, the product is **not yet production-ready for real paying companies**:

- public company/ranking reads use persisted live-mode records and honest empty states, not fictional participants;
- canonical participant, 27-table persistence and internal workflow/payment foundations exist but do not constitute end-to-end launch readiness;
- authentication, company verification, application review, payments, real sponsored ranking, admin operations and production email must be completed end-to-end;
- every visible button/control must be audited and made functional or honestly marked as future/non-interactive.

The active implementation issue is [#6](https://github.com/Petrkostal63/origin-trophy/issues/6).
Google Workspace human-mailbox setup, transactional/marketing separation and deployment configuration are specified in MASTER_PLAN Phase 4. The repository does not create the Workspace account or enable email sending. Validate non-secret email configuration with `npm run email:check`.

Implemented persistence boundaries are documented in [`docs/PERSISTENCE_ARCHITECTURE.md`](docs/PERSISTENCE_ARCHITECTURE.md). This is implementation documentation, not a competing product specification.

Follow `TASKS.md` from the top. Do not skip ahead to Games, native apps, cinematic AI video or hosting migration while P0 launch-critical work remains.

## Core launch rules

- Sponsored Founding Board rank = descending total confirmed eligible promotional support.
- Default tie-break = earlier timestamp at which the tied total became confirmed, then deterministic fallback.
- Launch minimums: Founding Ten EUR 25, Early Founders EUR 50, Standard EUR 100; all configurable.
- Founding Ten is a permanent non-ranking badge only.
- Top 3 is the main public promotional podium.
- Ranking support, advertising purchases and future Games payments/results remain separate.
- Refunds/chargebacks remove ineligible rank credit and trigger deterministic recalculation.
- Only approved logos/assets may appear publicly.
- Sponsored visibility must be clearly disclosed as commercial.
- Never call paid #1 the official/world champion or imply independent quality leadership.
- The official future competitive Trophy cannot be bought.

## Local development

Requirements: Node.js 22.13 or newer.

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`.

Quality gate after every coherent implementation slice:

```bash
npm run check
npm run lint
npm run build
```

## Codex workflow

1. Read `docs/MASTER_PLAN.md`.
2. Read `TASKS.md`.
3. Take the first unchecked item in the highest-priority phase.
4. Implement a complete vertical slice, not a visual placeholder.
5. Test success/error/permission states where applicable.
6. Run check/lint/build.
7. Update `TASKS.md` truthfully.
8. Commit completed work and continue while safe work remains.

If blocked by provider credentials, legal/accounting review or usage limits, save exact state and continue independent safe tasks rather than inventing credentials or stopping the whole project.

## Deployment

`origintrophy.com` and `www.origintrophy.com` are connected to the current public deployment.

Final production hosting/database may remain on the managed runtime or move later to a VPS/server. Do not migrate infrastructure merely for its own sake before launch-critical product behavior is complete.
