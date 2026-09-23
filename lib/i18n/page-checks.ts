import { BUSINESS_PARTICIPATION_TERMS } from "../business/participation-terms.ts";
import { catalogs } from "./catalogs.ts";

/** Text the HTTP localization check expects each route to publish. */
export const PAGE_CHECKS = [
  ["/", "titleA"], ["/join", "chapter"], ["/rankings", "board"], ["/people", "peopleBoard"],
  ["/countries", "countriesDesc"], ["/sectors", "sectorsDesc"],
  ["/games", "gamesTitle"], ["/policies/terms", "canonicalTerms"],
  ["/policies/privacy", "privacyText"],
  ["/policies/commercial", "disclosure"],
  ["/policies/preseason", "prices"],
  ["/policies/refunds", "refundsText"],
  ["/policies/verification", "verificationText"],
] as const;

export type PageCheckPath = typeof PAGE_CHECKS[number][0];
export type PageCheckKey = typeof PAGE_CHECKS[number][1];
export type PageCheckLocale = keyof typeof catalogs;

export function expectedPageText(locale:PageCheckLocale,key:PageCheckKey):string {
  return key==="canonicalTerms"
    ? BUSINESS_PARTICIPATION_TERMS.title
    : catalogs[locale][key];
}
