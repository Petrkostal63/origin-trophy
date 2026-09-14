# Resume state

Branch: codex/preseason-p0. Resume this branch, not the original older checkout.
Issue: https://github.com/Petrkostal63/origin-trophy/issues/2

Completed: reconciled specifications; 15-table D1 schema and generated migration; prepared payment repository; configurable pricing parser; deterministic scoped support board; permission/application rules; nine passing rule/SQLite integration tests. Type check, lint and Worker build pass.
Public slice: all ranking/profile/country/sector routes now use persisted live-mode support. Home shows top-three text podium and true empty/unavailable states; no sample paid entries. Six draft policy routes are linked in footer. No approved logos exist, so logo rendering is still pending.
Next: run all checks on public slice, commit, then continue safe provider-neutral workflow and commercial services.
Tooling: original lockfile missed optional @emnapi entries; npm install repaired it. Sites build/install helper resolves npm incorrectly on this Windows environment; equivalent npm scripts succeed. Node 24 runs TypeScript/SQLite tests.

Core is not a completed checkout/webhook integration. appendVerifiedPaymentState is internal-only and requires an authenticated provider adapter with canonical cumulative state and monotonic revision. No public event-write route exists.
Integration gates: supported public work-email identity/email delivery; payment test credentials/onboarding; operator identities; reviewed commercial/tax/refund terms; approved final brand assets.
Verified hosting environment variables on 2026-09-14: zero configured keys, revision 0. Local D1 migration 0000 applied once in this checkout; do not replay it. No production migration/publication has occurred.
Original uncommitted visual work is preserved in ../origin-trophy.
