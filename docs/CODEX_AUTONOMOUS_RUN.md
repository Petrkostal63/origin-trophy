# Codex autonomous continuation runbook

Use this as the default instruction for Codex when continuing Origin Trophy work.

## Start instruction

Continue on the Origin Trophy project from the latest state of `Petrkostal63/origin-trophy`.

Read first:
- `docs/CODEX_HANDOFF_PRESEASON.md`
- `TASKS.md`
- the current product/architecture/decision docs referenced there

Treat the latest repository documentation as the source of truth. Work autonomously through the highest-priority P0 items from top to bottom.

Do not wait for founder confirmation after every step. Implement each safe, coherent slice completely, validate it, fix regressions, record decisions, and continue while useful work remains.

After each coherent slice:
1. run all available checks/build/tests appropriate to the repo,
2. fix regressions before moving on,
3. update `TASKS.md` and relevant docs with what is complete,
4. record any important decision or assumption,
5. commit safe completed work.

## Usage / credit limit behavior

If a usage, context, credit, or execution limit is approaching or reached:
- do not attempt to bypass platform limits,
- preserve all safe work already completed,
- commit completed changes,
- write the exact current state, blockers, and next concrete action into the repo,
- stop cleanly rather than leaving ambiguous partial work.

At the next available run:
- read the saved repo state first,
- resume exactly from the recorded next action,
- do not repeat completed work,
- continue autonomously again until blocked or until no safe priority work remains.

A single blocker must not stop the whole project. If one task is blocked by credentials, external approval, payment-provider onboarding, legal review, missing founder decision, or unavailable third-party access, document that blocker precisely and continue with independent tasks that can be completed safely.

Never fabricate credentials, approvals, payment success, company participation, legal clearance, or live activity.

## Current launch objective

The immediate objective is a production-capable paid pre-season MVP that can launch quickly and begin validating demand/revenue.

Prioritize:
- company registration, authentication and verification,
- configurable founding pricing,
- payment checkout/webhook/audit ledger,
- Sponsored Founding Board ranked directly by total confirmed eligible paid promotional support,
- top-three podium with approved company logos,
- support top-ups and deterministic rank recalculation,
- separate configurable paid advertising inventory,
- admin/reviewer tools,
- premium restrained web/mobile UX,
- PWA foundation with Origin Trophy icon/branding,
- basic share/social-card generation and analytics.

Do not let future Origin Games, cinematic AI-video automation, native App Store/Google Play apps, large-scale KYC automation, or other later modules delay the pre-season launch.

## Founder intent

The product should remain premium, exclusive, globally relevant and transparent. Sponsored ranking is intentionally commercial/pay-to-rank and must be clearly disclosed. Future competitive Games results and the annual Trophy must remain separate from payment amount.

Continue now from the latest saved state and keep progressing without waiting for step-by-step confirmation unless a genuinely irreversible or founder-only decision is required.
