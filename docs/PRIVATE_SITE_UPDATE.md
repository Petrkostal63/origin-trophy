# Founder-private website update, 2026-10-01

This is release guidance, not a new product specification. Turing independently approved PR #90 WITH FOLLOW-UP at exact f72a53048c7f96a0499426bdccd93d770f132d57, including the seven lifecycle regressions. It merged as main bf966c0e65cb2f0fcf2e6181749e851dedef4d57 and that exact reviewed source is now deployed privately. This handoff branch, codex/private-release-handoff, updates release records and the preview banner without authentication or provider behavior changes. Private banner publication requires its own independent review of the exact source and passing CI.

The existing Sites project is appgprj_6aa811cd63e4819184f7ddd6908add59, with origintrophy.com live. The verified full-foundation rollout, Sites version 7, was sourced from f72a53048c7f96a0499426bdccd93d770f132d57. Deployment appgdep_6abea27785f881918c977aedb68f9579 SUCCEEDED; its opaque version is appgprj_6aa811cd63e4819184f7ddd6908add59~appgver_0dc634d72cac819195ec83db04d41a52, environment revision 6. Policy revision 3 remains private to its single owner, with no external viewers or groups.

## Accepted base and current evidence

- PR #88 was independently accepted at exact da4b5c969435cda2f4991f5db709004c17a21179 and merged as main da9f36edbc2b0ea70b9a02e47ddcae75a6646033.
- PR #86 was independently accepted at exact 75be0a42530f76339afb91316c30fbf55e2e5489 and merged as main 53f8b0b597fccb11633434946cf16a7192cee0ad.
- PR #90 integrates only this accepted main foundation. The mail numbering collision is resolved locally: administrator migrations 0024–0026 are retained and mail uses 0027.
- PR #90 actual CI 36878096497 passed 736 tests and check/lint/build (lint: 0 errors, 3 existing warnings). The accepted tree is 6850de24885bdf91aa9b52477272822803628033; post-merge main CI 36880024373 is SUCCESS. Turing’s approval is independent of implementation. These gates do not establish operational account or provider readiness.

Post-deployment schema checks verified the required account role/TOTP fields and mutation_authorization_guards/mail_provider_requests tables. The internal MFA envelope key is configured as a base64-encoded 32-byte AES key with key ID sites-private-k1 and a DPAPI-protected backup; no key value is recorded here. CSRF protection is preserved. There are 0 application accounts. Genuine admin/TOTP and Business reviewer provisioning and authenticated operational browser proof remain outstanding. /admin is a placeholder without operational tools. A Business reviewer needs separate work-domain proof and reviewer standing; an administrator role does not confer either.

CSRF and session protections remain required. This integration does not enable live providers, mail delivery, payments, payouts or queue/scheduled drains. Sites publication is not a Cloudflare mail-worker rollout.

## Artwork and static preview

The approved painted-ring assets came from Claude’s uncommitted p09 worktree without editing that worktree. The intro uses that exact artwork and retains the favicon/app mask safe area. The service-worker icon cache advances to v5; no navigation/auth/payment/ranking caching is added. Windows paths in the generator use fileURLToPath.

The Founding Ten decoration is capped to 40 proportional segments without changing the configurable limit or confirmed counts printed beside it. Invalid inputs omit the decoration. Artwork, pricing, ranking, privacy and the owner-only audience remain unchanged.

/email-preview/index.html is an inert static preview of 23 sample templates across 20 locales (460 samples). Its embedded mark is the painted-ring PNG. scripts/import-mail-preview.mjs records the historical import from PR #86 at a01dbcd8d7a2ae559a97af6ad17d071042e8f856. This is neither actual mail delivery nor proof of the accepted mail implementation’s new outbound mark or full fallback-family localization.

## Accepted lifecycle corrections and evidence limits

The arrival pause control freezes elapsed time, count, camera approach and origin timeline, including the CSS opening fallback. Resume continues from the held point without counting paused wall time. Skip and reduced motion can land immediately; disabling reduced motion subsequently does not replay the arrival.

Live reduced-motion changes stop automatic scene animation. Disabling the preference resumes the ambient orbit only when visible and not manually paused. Manual pause survives preference changes. Context loss stops drawing and clears host readiness, restoring the static fallback. Readiness returns only after a successful opening/textured-sky draw; late texture completion alone cannot hide fallback. Context restoration redraws after Three.js restores GL state and follows the current pause, motion and visibility policy. Failed recovery retains fallback.

Seven lifecycle regressions execute the scene, component effect/event handlers and broker with deterministic frame/platform boundaries. They cover pause/resume, preference toggles, failed/successful recovery, late texture readiness and host handoff. GPU calls and hook scheduling are simulated.

Historical pre-release local evidence: the parent observed the real intro in the in-app browser at localhost:5192/?skydebug: replay and pause clicked within one tool call held arrival-birth/count 8.2b across a subsequent tooling read; resume returned landed/count 1. A 390×844 mobile screenshot rendered Earth and the choices, with document scrollWidth 390 and no horizontal overflow; the viewport was reset afterward. Dynamic OS reduced-motion changes and actual GPU context loss were unavailable through the documented browser controls and are not browser-certified; the seven runtime cases remain their evidence. The local board was unavailable because the local database was unmigrated, so this is not full Business end-to-end proof. Real browser/phone recovery and operational account flows remain checks.

The parent’s audit found no CAPTCHA, Turnstile or honeypot in current lib/app/docs. Persistent atomic authentication rate limiting and CSRF protections exist. CAPTCHA is a separate public-launch follow-up; it is not implemented or required as a new PR #90 product rule.

## Private deployment verification and next gates

Post-deployment owner-browser checks rendered the homepage and the real empty board (0 companies). Desktop width 1280 and mobile width 390 had no horizontal overflow. The 460-sample email viewer was checked with Czech welcome HTML, English password-reset plaintext and the mobile-390 toggle; the browser console was clean. This verifies the private surface and inert samples, not app-admin/reviewer workflows, actual delivery or full Business end-to-end behavior.

Using the standard OAI-Sites-Authorization Bearer format, owner-dispatch GET /, /sign-in and /api/auth/csrf returned 200; the CSRF response had a token field, with no token value recorded. Anonymous GETs for /, /sign-in, /api/auth/csrf, the brand mark and the email preview all remained 401. This is positive owner API-read proof, not an application session or successful sign-in. The earlier raw-header-format 401 probe was superseded by the correctly formatted check. Single-owner policy remained unchanged.

Keep live providers, mail delivery, queue/scheduled drains and Stripe disabled. Next operational work is genuine account provisioning, admin/TOTP proof, separate Business reviewer/work-domain proof and their browser checks. Dynamic OS reduced-motion changes and actual GPU context-loss recovery remain uncertified browser follow-ups; their current evidence is the seven runtime regressions. CAPTCHA remains a separate public-launch follow-up. Preserve CSRF, pricing, ranking, privacy, artwork and the owner-only audience.

Retain saved version 6 for rollback of the full-foundation rollout. This banner/documentation handoff has no authentication or provider behavior changes. Its private publication requires its own independent exact-source review, passing CI and matching artifact. It may be published as a later Sites version; none is claimed here. Record the actual subsequent deployment/version and access verification in master issue #6, without another documentation commit solely to advance the version label. Version 7 above records the verified full-foundation rollout.

## Superseded historical provenance

The initial codex/private-web-update preparation was based on PR #82 at 620f217823883fc22c1857e95fd909a2d85d4e36 and accepted main fe46b65d0dae16f7e53a6ad00eb3d7d5fe1cbbbd. Earlier Sites source 05914fea7634cae3bfbc5dcc2529927610f38cf5 and preparation-time review/CLI-authentication statements are historical, superseded by the verified full-foundation rollout and accepted-base status above. They are not current release instructions.

Version 6 from 0774eebbdc590a3bd42005ace8760cf00141d8bc and the earlier pending-review/migration/key statements were pre-release snapshots, superseded by the verified full-foundation rollout at version 7 and its post-deployment evidence above. Verified schema presence and configured secrets do not imply account provisioning or live delivery.
