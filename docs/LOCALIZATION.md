# Public localization

2026-09-15: 20 owned message catalogs in lib/i18n. Selected for broad company-audience coverage plus the founder's Czech language, not as a claim to be the exact statistical top twenty.

English, Czech, German, French, Spanish, Portuguese, Italian, Polish, Ukrainian, Russian, Arabic, Hindi, Bengali, Simplified Chinese, Japanese, Korean, Indonesian, Turkish, Vietnamese and Dutch.

## Runtime

- Server-rendered request-local language: valid ot-language preference cookie, then weighted Accept-Language, then English.
- Selector uses native language names, supports keyboard navigation, retains current route/query and reloads after storing a one-year SameSite=Lax preference cookie (Secure on HTTPS).
- HTML lang, Arabic RTL, metadata, navigation, public page copy, empty/unavailable states, draft policy text and install prompts are localized. Currency formatting uses Intl.
- Dictionaries remain server-side; the selector receives the locale and install UI receives only needed labels.
- Registered names and company-supplied country/sector/summary records are not automatically rewritten or represented as professionally translated. Downloadable company share assets retain their existing English template pending the separate share-template milestone. There are no approved live company records yet.
- Google notranslate metadata discourages double translation; the site does not rely on DOM rewriting or a third-party translation service.
- Cookie locale pages are dynamic/no-store. Do not introduce shared HTML caching without locale separation.
- Message catalogs are authored translations, not professionally certified translations. Business participation terms are published in English; the other policy pages remain visibly pre-launch drafts. Native-speaker editorial review and legal review are required before accepting payments.


## Legal localization

Legal acceptance copy is a separate system from ordinary message catalogs.

The canonical English sources are versioned in the Business domain modules:
- representative attestation: `lib/business/representative-attestation.ts`;
- Business participation terms: `lib/business/participation-terms.ts`;
- brand/logo confirmation: `lib/business/brand-assets.ts`.

`lib/i18n/legal-presentations.ts` is the only registry for reviewed legal translations. A translation is eligible only when:
- it names the exact current canonical source version;
- its registry key and declared locale agree;
- review provenance is non-empty and dated;
- all required legal fields are present;
- structured participation terms preserve the canonical section IDs, section/point counts, summary count and outside-document count.

Any mismatch fails closed to canonical English. Marketing/UI translations never count as legal review.

Translated legal presentations are currently hard-disabled in production even if a reviewed entry is added to the registry. Before that switch may be enabled, durable acceptance evidence must record the locale that was actually shown for every versioned acceptance surface. This prevents a version-only record from becoming ambiguous once multiple language presentations exist.

Until that evidence migration and legal review are complete, non-English visitors continue to see the canonical English legal acceptance text while the surrounding product UI may use their selected locale. The legal document wrapper sets its own `lang`/direction so assistive technology reads the fallback correctly.

Changing canonical legal wording requires a new canonical version. A translation reviewed against an older version must never be silently carried forward.

## Editing and checks

en.ts defines the complete key set. Every locale must provide all keys; parseCatalog rejects missing, unknown or duplicate entries. Keep paid placement, tied-total ordering, refunds, future competition separation and closed registration consistent.

Run npm run test/check/lint/build. Run node --experimental-strip-types scripts/check-localization.mjs http://localhost:5174 against a running preview: 240 HTTP page checks cover 20 locales × 12 routes plus saved-language override. The English-only canonical Business participation terms are checked in every locale; the surrounding page retains the selected locale. This is SSR/integration verification, not browser/device visual QA.

## Intro revision

The previous 1.1-second session-only fade was easy to miss. The homepage now includes the initial overlay in server HTML, with a 3.8-second outline → filled mark → name → map sequence on each homepage mount. Skip and replay are available. No sessionStorage gate. CSS completion hides the overlay even without JavaScript; reduced-motion users receive a brief static mark instead of drawing. Navigation/registration/payment behavior is unchanged.

Follow-up: visible geographic map behind intro mark; separate unoccluded map panel on homepage with a slow decorative brightness pulse. Reduced motion disables the pulse. Czech core presentation copy and English hero/CTA received an editorial pass; other complete catalogs retain equivalent existing wording.
