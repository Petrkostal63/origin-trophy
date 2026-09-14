# Decision log

## D-007 — Pre-season supersedes D-002, D-004, D-005 and D-006

Accepted from founder handoff and issue #2, 2026-09-14. Sponsored Founding Board is explicitly pay-to-rank. No normalization. Immutable payment history remains mandatory; support changes need not wait for weekly publication. Games/annual Trophy are separate. Domains are already public. Signature/map presentation supersedes dashboard-first hero.

## D-008 — D1 and provider boundaries

Platform D1 with Drizzle migrations and prepared statements. Work-email verification and company authority are separate from ChatGPT contact headers. Supported public identity/email setup and payment onboarding remain integration gates, not reasons to skip independent work.

## D-009 — Preserve local design work

Issue #2 starts from origin/main in codex/preseason-p0. Earlier uncommitted design edits and handwritten-logo correction remain in the original checkout, untouched.

Entries below are historical; supersession above wins where inconsistent.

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
