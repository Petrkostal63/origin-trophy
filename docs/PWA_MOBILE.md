# Origin Trophy mobile / PWA direction

Status: founder-approved, 2026-09-14.

## Immediate launch direction

Ship Origin Trophy as an installable Progressive Web App alongside the responsive website. Do not delay the paid pre-season MVP for native iOS/Android store apps.

The installed experience must feel like a real premium Origin Trophy app, not like a browser shortcut.

## Required PWA brand assets

- Use the approved Origin Trophy **OT mark/logo as the app icon**.
- Provide a complete icon set from the same master artwork, including at least standard PWA sizes (192x192 and 512x512) plus maskable variants.
- Provide Apple touch icon(s) and favicon variants from the same OT mark.
- Use a dark premium background consistent with the Origin Trophy brand for maskable/safe-area rendering.
- Do not use a generic letter tile, browser-generated placeholder, trophy clip-art, crown, sword, controller, or unrelated icon.
- When the final custom OT mark replaces the placeholder, all generated PWA/app-icon assets must be regenerated from the same source artwork so the identity stays consistent.

## Installation and launch experience

- Add a valid web app manifest with `name` = `Origin Trophy`, an appropriate short name, icons, theme color, background color, start URL and standalone display mode.
- Installed launch should open in standalone/app-like mode where supported.
- Use an Origin Trophy branded splash/loading treatment that matches the website intro: dark field, OT mark, restrained motion only where the platform permits it.
- Mobile installation UI should be elegant and on-brand; avoid intrusive repeated install prompts.
- A lightweight on-site install CTA may use the product concept `KEEP ORIGIN CLOSE` / `Add Origin Trophy to your phone`, but final copy remains a later brand/copy decision.
- Respect platform differences between Android and iOS installation flows.

## Quality requirements

- The icon must remain legible at small launcher sizes.
- Maskable icon safe zones must be tested so the mark is not clipped by circular/squircle launchers.
- Test install/open/update behavior on current Android Chrome and iOS Safari/PWA support.
- Preserve responsive layouts and accessibility in standalone mode.
- Avoid aggressive offline behavior around payments, authentication or ranking data. Sensitive/live data should fail safely rather than displaying stale misleading state.

## Native apps later

Native App Store / Google Play apps are a later milestone, likely before or alongside Origin Games, when push notifications, challenges, match scheduling, richer device integration and store distribution justify the extra release overhead.

The web backend/API and account model should remain app-ready so a future React Native/Expo or equivalent client can reuse the same identity, company, payment, ranking, notification and Games services.
