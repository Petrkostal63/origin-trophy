/**
 * Presentation constants for the business top-up form, kept free of imports so
 * the browser bundle does not pull in the pricing schema. The server validates
 * every amount whatever the form offers (lib/business/topup.ts); the presets
 * must stay at or above BUSINESS_TOPUP_MINIMUM_MINOR (lib/preseason/rules.ts,
 * checked by tests/topup-panel.test.ts).
 */
/** One-click top-up amounts in euro cents: EUR 25 / 50 / 100 / 250. */
export const BUSINESS_TOPUP_PRESETS_MINOR=[2500,5000,10000,25000] as const;
/** The preset shown highlighted and preselected as the suggested choice: EUR 50. */
export const BUSINESS_TOPUP_SUGGESTED_MINOR=5000;
