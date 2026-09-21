# Brand/PWA state

This file is about Origin Trophy's OWN mark, icons and PWA assets. A
participating company's logo is a different thing entirely: it is uploaded,
reviewed and published through `lib/business/brand-assets.ts` and the
`brand_assets` table, and only an approved one renders publicly.
The final handwritten Origin Trophy signature is still awaiting custom artwork/approval. Existing earlier local design work remains in the original checkout.
public/brand/ot-mark.svg is a clean vector interpretation of the founder's third supplied OT reference: tapered circular O, serif T and origin dot, with a restrained champagne-metal gradient. It is a presentation asset, not a claim of final trademark clearance or final artwork approval. A tracked uppercase wordmark replaces the temporary italic serif signature; bespoke calligraphy remains future work.
scripts/generate-icons.mjs produces 192/512 standard and maskable icons plus 180 Apple touch icon from that master. The mask-safe-zone test checks every foreground pixel against the central 80%-diameter circle.
Manifest and opt-in install UI are implemented. Service worker caches only explicitly allowlisted icon paths; it never caches account, payment, API, HTML or board responses.
Real-device Android/iOS install/open/update testing and final approved icon regeneration remain launch gates.
The presentation revision regenerates all icons, passes the mask-safe-circle test and increments the icon cache to v2. The subsequent localization revision replaces the brief session-only intro with an SSR-visible 3.8-second logo drawing/name/map sequence, skip and replay. It runs per homepage mount; reduced-motion users receive a brief static mark. The homepage uses an attributed Natural Earth geographic asset, with no simulated company activity.
The SVG share template is downloadable from approved live profiles. Raster/social-channel derivatives, approved logos and podium-triggered generation await asset/ledger integration.
