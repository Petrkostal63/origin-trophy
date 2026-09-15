# Resume state

Branch: codex/preseason-p0. Resume this branch, not the original older checkout.
Issue: https://github.com/Petrkostal63/origin-trophy/issues/2

Completed: reconciled specifications; 15-table D1 schema and generated migration; prepared payment repository; configurable pricing parser; deterministic scoped support board; permission/application rules; nine passing rule/SQLite integration tests. Type check, lint and Worker build pass.
Public slice: all ranking/profile/country/sector routes now use persisted live-mode support. Home shows top-three text podium and true empty/unavailable states; no sample paid entries. Six draft policy routes are linked in footer. No approved logos exist, so logo rendering is still pending.
Latest slice: 17 tables and migrations 0000/0001/0002; internal CompanyWorkflow creates drafts, applies audited optimistic-revision transitions and enforces explicit reviewer/operator roles. It is not exposed through browser auth yet.
Test-only Stripe adapter and signed inbox endpoint are implemented; no ledger credit from inbox until reconciliation. PWA manifest/icons/install UI and safe-zone tests exist with a provisional mark. Eligible profiles can download an escaped sponsored SVG card.

## Exact next run

Latest deployment checkpoint: version 5 succeeded on 2026-09-15 at 11:59:32 UTC. Exact deployed source: 05914fea7634cae3bfbc5dcc2529927610f38cf5. Sites version: appgprj_6aa811cd63e4819184f7ddd6908add59~appgver_8c00f6569120819185f76980030d1e4e. Deployment: appgdep_6aa9330432808191b495a078bc83d06e. Public site https://origintrophy.com was reopened and confirmed with the latest Czech presentation. Intro geography and gentle map pulse are published. Validation: 19/19 tests, TypeScript, ESLint and production build passed; preview browser checked visible map, intro replay/skip, participation CTA and Countries navigation. Email groundwork is committed but disabled, with no production caller or credentials (runtime environment revision 0). Registration and payments remain closed. Await mailbox/provider confirmation, never secrets in chat. This checkpoint is documentation-only; preserve the exact app source above.

Latest request: map visible behind opening logo and softly pulsing on homepage; implemented as decorative brightness animation, not live activity, with reduced-motion override. Transactional email groundwork is now in lib/email/delivery.ts, disabled unless explicitly configured. Three mock-only tests verify disabled/configuration behavior, stable idempotency and redacted failures. No public sender route, no real mail sent, no mailbox created. Read EMAIL_SETUP.md; awaiting founder confirmation of company mailbox/provider. Work-email identity and outbox remain separate gates. Map/copy version 4 was published successfully as af9a97878fea8e314cb5e061793421cded92627d before this follow-up.

Map/copy follow-up 2026-09-15: removed negative stacking and opaque text scrim from world geography. Homepage uses a visible right-hand map panel on desktop and map-first stacked layout below 850px. Map links to /countries. Refined Czech homepage, empty board, participation copy and English hero/CTA without changing money rules. Browser confirmed the user's open production tab still contained the original scaffold until reload; refreshed successfully. Local screenshot verified visible geography, and main participation CTA and Countries navigation were clicked successfully. Other languages retain their complete existing catalogs.

Current work 2026-09-15: public copy localized into 20 complete catalogs; request-local cookie/Accept-Language negotiation, native-name selector, RTL and locale number formatting. Intro replaced with SSR-visible 3.8-second drawing/name/map sequence and skip/replay. See LOCALIZATION.md. Local 240-page language integration checks and preference override pass after a fresh dev start (Vite HMR briefly retained the old two-language catalog). Payment/auth gates remain unchanged.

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

## Deployment checkpoint — 2026-09-15

Presentation version 2 successfully published. Deployment reported succeeded at 04:46:24 UTC.
Exact deployed source: 0c6dff6175a07fbb8d36ce4f3765fac01a4d1818.
Sites version: appgprj_6aa811cd63e4819184f7ddd6908add59~appgver_0bad09d89520819196db2f34adabcee9.
Deployment: appgdep_6aa8cd8687448191b073b756d5c7ab05.
Public URL: https://origintrophy.com (default origin https://origin-trophy.aglow-tick-4910.chatgpt.site).
Archive includes the Worker, static assets, hosting configuration and migrations 0000–0002. Runtime environment revision remains 0: no identity/payment secrets activated. Registration and payments remain closed.
Validation: 14 tests, TypeScript check, ESLint and production build passed; local homepage returned HTTP 200.
Windows packaging fallback: use Git Bash with /c/... paths for package-site.sh; the .mjs launcher cannot find bash on the current PATH, and tar interprets C: as a remote archive. No plugin files were edited.
This checkpoint is a documentation-only follow-up commit; the source above remains the exact deployed app. Continue P0 from the integration gates, not from branding. Preserve the original dirty checkout.

## Localization deployment checkpoint — 2026-09-15

Version 3 successfully published at 07:00:47 UTC.
Exact deployed source: 3c29c094df8639f4ff8fd1947e377391eccaf9df.
Sites version: appgprj_6aa811cd63e4819184f7ddd6908add59~appgver_2c7252694bb88191ae988ff323f0cee2.
Deployment: appgdep_6aa8ecfebc388191b0b7d92f1dcb7819.
Confirmed live at https://origintrophy.com: all 240 localized HTTP page checks plus saved-language override passed, matching the local verification. 16 unit/integration tests, typecheck, lint and production build passed.
20 full public message catalogs, header language picker, localized draft policies/closed registration, Arabic RTL, localized monetary formatting, SSR-visible logo drawing and skip/replay are deployed. No browser/device visual QA was requested or claimed. Native editorial/legal review and share-asset localization remain documented follow-ups.
Runtime environment revision remains 0; registration and payments stay closed. This checkpoint is a documentation-only follow-up to the deployed source.
