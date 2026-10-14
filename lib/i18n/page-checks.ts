import { BUSINESS_PARTICIPATION_TERMS } from "../business/participation-terms.ts";
import { catalogs } from "./catalogs.ts";

/** Text the HTTP localization check expects each route to publish. */
export const PAGE_CHECKS = [
  ["/", "titleA"], ["/join", "chapter"], ["/rankings", "board"], ["/people", "peopleBoard"],
  ["/countries", "countriesDesc"], ["/sectors", "sectorsDesc"],
  ["/games", "gamesTitle"], ["/policies/terms", "canonicalTerms"],
  ["/policies/privacy", "privacyPolicy"],
  ["/policies/commercial", "disclosure"],
  ["/policies/preseason", "prices"],
  ["/policies/refunds", "refundsText"],
  ["/policies/verification", "verificationText"],
] as const;

export type PageCheckPath = typeof PAGE_CHECKS[number][0];
export type PageCheckKey = typeof PAGE_CHECKS[number][1];
export type PageCheckLocale = keyof typeof catalogs;

/** The published privacy policy (lib/legal/privacy.ts): Czech for Czech visitors, the English translation for the rest. */
const PRIVACY_TITLE = { cs: "Zásady ochrany osobních údajů", other: "Privacy Policy" } as const;

export function expectedPageText(locale:PageCheckLocale,key:PageCheckKey):string {
  if(key==="canonicalTerms") return BUSINESS_PARTICIPATION_TERMS.title;
  if(key==="privacyPolicy") return locale==="cs" ? PRIVACY_TITLE.cs : PRIVACY_TITLE.other;
  return catalogs[locale][key];
}
