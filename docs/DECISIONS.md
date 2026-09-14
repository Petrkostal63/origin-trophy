# Decision log

## D-001 — Modular monolith first

Status: accepted, 2026-09-14.

Use one repository and application until ranking operations demonstrate a concrete scaling or isolation need. Origin Games is a module boundary from day one but not a separate service yet.

## D-002 — Tables are the primary product surface

Status: accepted, 2026-09-14.

The first viewport presents the championship leader and ranking context. Marketing copy remains secondary.

## D-003 — Demo data must identify itself

Status: accepted, 2026-09-14.

The scaffold uses fictional companies and values. Public ranking surfaces label the dataset until verified production records replace it.

## D-004 — Immutable published snapshots

Status: accepted, 2026-09-14.

Weekly ranking publication points all public views to one complete snapshot. Corrections create later snapshots and audit events; they do not rewrite prior tables.

## D-005 — Overall score cannot equal raw spend

Status: provisional, 2026-09-14.

Promotional support is visible and material, but raw budget alone must not silently determine the champion. Final normalization, caps, weights, and non-spend inputs require founder approval.

## D-006 — Current deployment is a private preview

Status: accepted, 2026-09-14.

The scaffold may be privately deployed for review. Connecting `origintrophy.com` and opening public access belong to the launch milestone.
