# Origin Trophy

## Current entry point

Read [autonomous runbook](docs/CODEX_AUTONOMOUS_RUN.md), [handoff](docs/CODEX_HANDOFF_PRESEASON.md), [resume state](docs/CODEX_STATE.md), then TASKS.md.
The paid pre-season pivot supersedes the historical scaffold description below. Sponsored rank reflects confirmed eligible support; Games and the annual Trophy are separate.

Current release (2026-09-15): presentation-only pre-season with a refined OT monogram, geographic homepage, persisted public board and honest empty states. Registration, work-email authentication, payments and Games are not open. The older scaffold sections below are historical; use the runbook and resume state for implementation status.

The global sponsored company championship: one world table, country and sector rankings, verified promotional support, and one annual champion.

This repository is the single source of truth for the product and its MVP implementation. The current app is a polished, responsive product scaffold with fictional demonstration data. It is ready for the first real backend milestone.

## Start here

If you are Codex or another contributor:

1. Read this file completely.
2. Open [TASKS.md](TASKS.md) and take the first unchecked item in **Now (P0)**.
3. Read only the linked product or architecture section needed for that item.
4. Implement the smallest complete vertical slice.
5. Run `npm run check`, `npm run lint`, and `npm run build`.
6. Update `TASKS.md` and any decision or specification affected by the change.

Do not wait for clarification when a safe, reversible decision is covered by the specification. Record consequential assumptions in [docs/DECISIONS.md](docs/DECISIONS.md).

## Current product

- Premium black, white, and metal championship interface
- World ranking and promotional-spend ranking
- Country and sector standings
- Company profile pages
- Founding Season entry page
- Future Origin Games route with an explicit module boundary
- Responsive layouts and product-specific metadata
- Fictional seed data, clearly labelled in the interface

The scaffold intentionally does not yet accept applications, store evidence, authenticate company owners, or calculate production scores.

## Product map

| Route | Purpose | State |
| --- | --- | --- |
| `/` | Live championship overview and top five | Scaffold complete |
| `/rankings` | Full world ranking by Origin Score | Scaffold complete |
| `/rankings/promotion` | Ranking by verified promotional support | Scaffold complete |
| `/countries` | Country standings | Scaffold complete |
| `/sectors` | Sector standings | Scaffold complete |
| `/companies/[slug]` | Public company profile and season metrics | Scaffold complete |
| `/join` | Founding Season entry flow | Informational; workflow is M2 |
| `/games` | Reserved future Origin Games surface | Boundary only |

## Local development

Requirements: Node.js 22.13 or newer.

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`.

Quality checks:

```bash
npm run check
npm run lint
npm run build
```

## Architecture at a glance

The web app uses Next-compatible React, TypeScript, Vinext, and Tailwind. The current deployable slice reads typed fixtures. The production architecture adds a service layer, Drizzle-managed persistence, append-only promotion evidence, versioned score snapshots, and reviewer workflows without changing public route contracts.

Read:

- [Product specification](docs/PRODUCT.md)
- [Architecture plan](docs/ARCHITECTURE.md)
- [Complete platform map](docs/PLATFORM_MAP.md)
- [Milestone roadmap](docs/ROADMAP.md)
- [Decision log](docs/DECISIONS.md)
- [Execution queue](TASKS.md)

## Product rules

- Never present fictional or unverified values as real company facts.
- Ranking outputs must be reproducible from versioned inputs and a versioned score formula.
- Promotional support influences the championship but does not silently buy the title.
- Corrections never erase audit history.
- Origin Games shares verified company identity with the Trophy, but keeps results and ratings in a separate immutable ledger.
- Playing and issuing challenges require a verified work email and company membership; public viewing does not.
- `origintrophy.com` and `www.origintrophy.com` are connected to the public deployment.

## Definition of done

A task is complete when the user-facing flow works, states and copy are honest, responsive behavior is preserved, relevant documentation is updated, and all three quality commands pass.
