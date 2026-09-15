# Decision log

## D-007 — Pre-season supersedes D-002, D-004, D-005 and D-006

Accepted from founder handoff and issue #2, 2026-09-14. Sponsored Founding Board is explicitly pay-to-rank. No normalization. Immutable payment history remains mandatory; support changes need not wait for weekly publication. Games/annual Trophy are separate. Domains are already public. Signature/map presentation supersedes dashboard-first hero.

## D-008 — D1 and provider boundaries

Platform D1 with Drizzle migrations and prepared statements. Work-email verification and company authority are separate from ChatGPT contact headers. Supported public identity/email setup and payment onboarding remain integration gates, not reasons to skip independent work.

## D-009 — Preserve local design work

Issue #2 starts from origin/main in codex/preseason-p0. Earlier uncommitted design edits and handwritten-logo correction remain in the original checkout, untouched.

Entries below are historical; supersession above wins where inconsistent.

## D-010 — Test payment inbox is not settlement

Stripe SDK verifies raw signed test bodies. Endpoint persists provider object references idempotently, without giving ranking credit. Canonical refund/dispute reconciliation with a per-order lease and monotonic internal sequence is required before event credit. Live keys/events are rejected by the test adapter. Partial reversals conservatively remove support allocation first; future changes need an explicit policy version.

## D-011 — No fake launch completion

The development branch is safe to review but not a production-capable paid launch yet. Public identity/email, Stripe credentials, terms/tax/refund approval and verified operator provisioning remain gates. Provider-free unit tests do not establish processor onboarding or end-to-end payment success.

## D-012 — Provisional PWA artwork

The abstract OT master is provisional. All install icons derive from it and pass a central safe-circle check. Final handwritten signature/mark approval and actual Android/iOS tests remain outstanding. Service worker caches icon assets only; all financial and identity data remains network-only.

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

## D-007 — Presentation release, not paid launch

Accepted 2026-09-15 following founder direction. Publish the restrained presentation release on the existing public domain while registration and payments remain explicitly closed. Do not treat deployment as evidence of end-to-end P0 completion. The current pre-season handoff supersedes historical D-002/D-005 ranking assumptions; paid support determines sponsored pre-season position only, never future Games results.

The third supplied logo reference informs the vector OT mark and tracked uppercase name. Custom calligraphy remains separate. Use genuine Natural Earth geography rather than invented country outlines; no simulated activity or unauthorised company logos. Intro is cosmetic, brief, session-local and skipped for reduced motion.

## D-008 — Owned translations and visible introduction

Accepted 2026-09-15 following founder request. Select 20 languages for broad business reach, including Czech, without claiming a statistical ranking. Render catalog text on the server, prefer an explicit language cookie over browser preferences, preserve route contracts, and support Arabic RTL. Do not silently substitute English for missing selected-language content. Policies are translated drafts, not a claim of legal clearance.

Supersedes D-007's session-only intro behavior: show an initial server-rendered mark drawing, name and map reveal on homepage mount, with skip/replay and a short static reduced-motion alternative. No session-storage suppression, because the founder could not see the prior brief introduction.
