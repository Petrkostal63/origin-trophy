import type { Locale } from "../i18n/locales.ts";
import { LEGAL_TRANSLATIONS, type CzechTerms, type LegalTranslation } from "./translations/index.ts";
import { CS_TERMS } from "./translations/cs-terms.ts";

/**
 * Which translation of the legal documents a visitor reads, if any. English
 * and Czech visitors read the originals of the privacy policy and the four
 * policies; Czech visitors read a translation of the participation terms,
 * which exist only in English. Null means: show the original.
 */
export function legalTranslation(locale:string):LegalTranslation|null {
  return LEGAL_TRANSLATIONS[locale as Exclude<Locale,"en"|"cs">]??null;
}

export function termsTranslation(locale:string):CzechTerms|null {
  return locale==="cs"?CS_TERMS:legalTranslation(locale);
}
