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

## Editing and checks

en.ts defines the complete key set. Every locale must provide all keys; parseCatalog rejects missing, unknown or duplicate entries. Keep paid placement, tied-total ordering, refunds, future competition separation and closed registration consistent.

Run npm run test/check/lint/build. Run node --experimental-strip-types scripts/check-localization.mjs http://localhost:5174 against a running preview: 240 HTTP page checks cover 20 locales × 12 routes plus saved-language override. The English-only canonical Business participation terms are checked in every locale; the surrounding page retains the selected locale. This is SSR/integration verification, not browser/device visual QA.

## Intro revision

The previous 1.1-second session-only fade was easy to miss. The homepage now includes the initial overlay in server HTML, with a 3.8-second outline → filled mark → name → map sequence on each homepage mount. Skip and replay are available. No sessionStorage gate. CSS completion hides the overlay even without JavaScript; reduced-motion users receive a brief static mark instead of drawing. Navigation/registration/payment behavior is unchanged.

Follow-up: visible geographic map behind intro mark; separate unoccluded map panel on homepage with a slow decorative brightness pulse. Reduced motion disables the pulse. Czech core presentation copy and English hero/CTA received an editorial pass; other complete catalogs retain equivalent existing wording.
