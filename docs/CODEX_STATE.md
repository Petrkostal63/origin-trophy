# Resume state

Branch: codex/preseason-p0. Resume this branch, not the original older checkout.
Issue: https://github.com/Petrkostal63/origin-trophy/issues/2

Completed: reconciled specifications; 15-table D1 schema and generated migration; prepared payment repository; configurable pricing parser; deterministic scoped support board; permission/application rules; nine passing rule/SQLite integration tests. Type check, lint and Worker build pass.
Public slice: all ranking/profile/country/sector routes now use persisted live-mode support. Home shows top-three text podium and true empty/unavailable states; no sample paid entries. Six draft policy routes are linked in footer. No approved logos exist, so logo rendering is still pending.
Latest slice: 17 tables and migrations 0000/0001/0002; internal CompanyWorkflow creates drafts, applies audited optimistic-revision transitions and enforces explicit reviewer/operator roles. It is not exposed through browser auth yet.
Test-only Stripe adapter and signed inbox endpoint are implemented; no ledger credit from inbox until reconciliation. PWA manifest/icons/install UI and safe-zone tests exist with a provisional mark. Eligible profiles can download an escaped sponsored SVG card.

## Exact next run

Presentation update 2026-09-15: founder authorized finishing and publishing the presentation release. Refined third-reference OT vector and regenerated safe-zone-tested icons; tracked uppercase wordmark; short first-session intro respecting reduced motion; actual Natural Earth map geometry; explicit registration-in-preparation CTA. Test/check/lint/build pass. Deployment outcome will be recorded below after confirmation. This is not a paid-launch completion.

1. Fetch and check out `codex/preseason-p0`; preserve the original checkout's unrelated visual edits.
2. Run npm run test/check/lint/build. Tests require Node 24 as used in this run (native TS stripping and node:sqlite).
3. Read PAYMENTS_INTEGRATION.md. If no credentials are supplied, continue provider-neutral CompanyWorkflow draft editing/resumption and audited pricing/ad administration with SQLite tests; do not replace missing auth with trusted browser fields.
4. Configure/confirm supported public work-email identity and transactional email. This is the primary external gate for registration, recovery, real application UI and operator workspace.
5. Complete immutable quotes and concurrent founding-slot semantics before exposing checkout. Implement leased canonical Stripe reconciliation, refunds/disputes, atomic initial ordinal/badge and podium outbox processing. Then run actual test-mode provider end-to-end tests.
6. Add approved asset delivery/logo podium, analytics activation, raster share derivatives and real-device PWA QA. Keep future Games out of P0.

## Known incomplete work

- No public work-email signup/session/recovery, company application form or admin console is live.
- No provider-backed confirmed payment has been processed. Stripe success redirect is never proof of payment.
- No atomic founding cohort reservation/ordinal allocation or permanent badge assignment is implemented.
- Ad inventory and analytics are schema boundaries, not complete operational features.
- Brand mark is a vector interpretation of reference 3 with tracked uppercase name, not finished custom calligraphy or trademark clearance.
- World-map/intro presentation is complete; real device install/open/update QA remains.
- Pricing configuration parser exists but admin editing and runtime checkout activation remain.

## Verification and stop

14 tests cover actual SQLite migrations/repositories, pricing boundaries, permission transitions, payment replay/reversal rules, SDK webhook signatures, icon safe zones and escaped share rendering.
Final validation passed: npm run test (14/14), npm run check, npm run lint and npm run build. Generated Worker entry and hosting metadata are present. Migrations 0001/0002 pass SQLite integration tests but are not yet applied to the local preview DB or production.
This run stops before exhausting the usage window (last measured 86% used) so verified source and continuation instructions can be pushed safely. No bypass/reset was attempted.
Tooling: original lockfile missed optional @emnapi entries; npm install repaired it. Sites build/install helper resolves npm incorrectly on this Windows environment; equivalent npm scripts succeed. Node 24 runs TypeScript/SQLite tests.

Core is not a completed checkout/webhook integration. appendVerifiedPaymentState is internal-only and requires an authenticated provider adapter with canonical cumulative state and monotonic revision. No public event-write route exists.
Integration gates: supported public work-email identity/email delivery; payment test credentials/onboarding; operator identities; reviewed commercial/tax/refund terms; approved final brand assets.
Verified hosting environment variables on 2026-09-14: zero configured keys, revision 0. Local D1 migration 0000 applied once in this checkout; do not replay it. Production status for the presentation release is recorded in the subsequent deployment checkpoint.
Original uncommitted visual work is preserved in ../origin-trophy.
