# Brand/PWA state
The final handwritten Origin Trophy signature is still awaiting custom artwork/approval. Existing earlier local design work remains in the original checkout.
public/brand/ot-mark.svg is a provisional abstract interlaced OT master, not a claim of final founder approval. It replaces the unrelated starter icon only in the development branch.
scripts/generate-icons.mjs produces 192/512 standard and maskable icons plus 180 Apple touch icon from that master. The mask-safe-zone test checks every foreground pixel against the central 80%-diameter circle.
Manifest and opt-in install UI are implemented. Service worker caches only explicitly allowlisted icon paths; it never caches account, payment, API, HTML or board responses.
Real-device Android/iOS install/open/update testing and final approved icon regeneration remain launch gates.
The SVG share template is downloadable from approved live profiles. Raster/social-channel derivatives, approved logos and podium-triggered generation await asset/ledger integration.
