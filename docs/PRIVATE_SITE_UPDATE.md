# Founder-private website update, 2026-10-01

This is release guidance, not a new product specification. The founder approved the current branding and authorizes deployment after independent review. PR #90 on codex/private-reviewed-release is still awaiting Turing’s independent review of the exact final source, including the seven lifecycle regressions. It is not deployed.

The existing Sites project is appgprj_6aa811cd63e4819184f7ddd6908add59, with origintrophy.com live. Its current saved version is 6, sourced from 0774eebbdc590a3bd42005ace8760cf00141d8bc. Access remains private to its single owner, with no other viewers or groups. This existing version is not evidence that PR #90 has been published.

## Accepted base and current evidence

- PR #88 was independently accepted at exact da4b5c969435cda2f4991f5db709004c17a21179 and merged as main da9f36edbc2b0ea70b9a02e47ddcae75a6646033.
- PR #86 was independently accepted at exact 75be0a42530f76339afb91316c30fbf55e2e5489 and merged as main 53f8b0b597fccb11633434946cf16a7192cee0ad.
- PR #90 integrates only this accepted main foundation. The mail numbering collision is resolved locally: administrator migrations 0024–0026 are retained and mail uses 0027.
- The parent reports final combined gates: 736 tests passed, check passed, lint passed with 0 errors and 3 existing warnings, and build passed. These results do not replace Turing’s pending exact-final-source review or operational verification.

Remote migrations 0024–0027, secure internal MFA envelope-key and key-ID configuration, real operational account/reviewer provisioning, and browser operational checks remain outstanding. /admin is a placeholder without operational tools. A Business reviewer needs separate work-domain proof and reviewer standing; an administrator role does not confer either.

CSRF and session protections remain required. This integration does not enable live providers, mail delivery, payments, payouts or queue/scheduled drains. Sites publication is not a Cloudflare mail-worker rollout.

## Artwork and static preview

The approved painted-ring assets came from Claude’s uncommitted p09 worktree without editing that worktree. The intro uses that exact artwork and retains the favicon/app mask safe area. The service-worker icon cache advances to v5; no navigation/auth/payment/ranking caching is added. Windows paths in the generator use fileURLToPath.

The Founding Ten decoration is capped to 40 proportional segments without changing the configurable limit or confirmed counts printed beside it. Invalid inputs omit the decoration. Artwork, pricing, ranking, privacy and the owner-only audience remain unchanged.

/email-preview/index.html is an inert static preview of 23 sample templates across 20 locales (460 samples). Its embedded mark is the painted-ring PNG. scripts/import-mail-preview.mjs records the historical import from PR #86 at a01dbcd8d7a2ae559a97af6ad17d071042e8f856. This is neither actual mail delivery nor proof of the accepted mail implementation’s new outbound mark or full fallback-family localization.

## Lifecycle corrections pending independent review

The arrival pause control freezes elapsed time, count, camera approach and origin timeline, including the CSS opening fallback. Resume continues from the held point without counting paused wall time. Skip and reduced motion can land immediately; disabling reduced motion subsequently does not replay the arrival.

Live reduced-motion changes stop automatic scene animation. Disabling the preference resumes the ambient orbit only when visible and not manually paused. Manual pause survives preference changes. Context loss stops drawing and clears host readiness, restoring the static fallback. Readiness returns only after a successful opening/textured-sky draw; late texture completion alone cannot hide fallback. Context restoration redraws after Three.js restores GL state and follows the current pause, motion and visibility policy. Failed recovery retains fallback.

Seven lifecycle regressions execute the scene, component effect/event handlers and broker with deterministic frame/platform boundaries. They cover pause/resume, preference toggles, failed/successful recovery, late texture readiness and host handoff. GPU calls and hook scheduling are simulated.

The parent also observed the real intro in the in-app browser at localhost:5192/?skydebug: replay and pause clicked within one tool call held arrival-birth/count 8.2b across a subsequent tooling read; resume returned landed/count 1. A 390×844 mobile screenshot rendered Earth and the choices, with document scrollWidth 390 and no horizontal overflow; the viewport was reset afterward. Dynamic OS reduced-motion changes and actual GPU context loss were unavailable through the documented browser controls and are not browser-certified; the seven runtime cases remain their evidence. The local board was unavailable because the local database was unmigrated, so this is not full Business end-to-end proof. Real browser/phone recovery and operational account flows remain checks.

The parent’s audit found no CAPTCHA, Turnstile or honeypot in current lib/app/docs. Persistent atomic authentication rate limiting and CSRF protections exist. CAPTCHA is a separate public-launch follow-up; it is not implemented or required as a new PR #90 product rule.

## Resume after review

After Turing accepts the exact final source and the parent completes the handoff, the founder’s deployment authorization applies. Publish only that committed/pushed source with its matching dist archive through the private Sites operation. Retain version 6 for rollback and verify exact provenance, single-owner access, homepage and static preview afterward. Preserve the existing audience, secrets and production domain/DNS. Any operational authentication rollout must first satisfy its remote schema, secure key/key-ID, provisioning and browser gates; no provider or drain is enabled by this guidance.

## Superseded historical provenance

The initial codex/private-web-update preparation was based on PR #82 at 620f217823883fc22c1857e95fd909a2d85d4e36 and accepted main fe46b65d0dae16f7e53a6ad00eb3d7d5fe1cbbbd. Earlier Sites source 05914fea7634cae3bfbc5dcc2529927610f38cf5 and preparation-time review/CLI-authentication statements are historical, superseded by the current version and accepted-base status above. They are not current release instructions.
