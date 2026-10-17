import { BUSINESS_PARTICIPATION_TERMS } from "../business/participation-terms.ts";
import { catalogs } from "./catalogs.ts";

/** Text the HTTP localization check expects each route to publish. */
export const PAGE_CHECKS = [
  ["/", "titleA"], ["/join", "chapter"], ["/rankings", "board"], ["/people", "peopleBoard"],
  ["/countries", "countriesDesc"], ["/sectors", "sectorsDesc"],
  ["/games", "gamesTitle"], ["/policies/terms", "canonicalTerms"],
  ["/policies/privacy", "privacyPolicy"],
  ["/policies/commercial", "policyCommercial"],
  ["/policies/preseason", "policyPreseason"],
  ["/policies/refunds", "policyRefunds"],
  ["/policies/verification", "policyVerification"],
] as const;

export type PageCheckPath = typeof PAGE_CHECKS[number][0];
export type PageCheckKey = typeof PAGE_CHECKS[number][1];
export type PageCheckLocale = keyof typeof catalogs;

/** The published privacy policy (lib/legal/privacy.ts): Czech for Czech visitors, the English translation for the rest. */
const PRIVACY_TITLE = { cs: "Zásady ochrany osobních údajů", other: "Privacy Policy" } as const;

/** The published policies (lib/legal/policies.ts): the Czech title for Czech visitors, the English one for the rest. */
const POLICY_TITLES = {
  policyCommercial: { cs: "Obchodní sdělení", other: "Commercial disclosure" },
  policyPreseason: { cs: "Pravidla předsezóny", other: "Pre-season rules" },
  policyRefunds: { cs: "Vrácení peněz a zrušení", other: "Refunds and cancellation" },
  policyVerification: { cs: "Ověřování firem", other: "Company verification" },
} as const;

export function expectedPageText(locale:PageCheckLocale,key:PageCheckKey):string {
  if(key==="policyCommercial"||key==="policyPreseason"||key==="policyRefunds"||key==="policyVerification") return locale==="cs" ? POLICY_TITLES[key].cs : POLICY_TITLES[key].other;
  if(key==="canonicalTerms") return BUSINESS_PARTICIPATION_TERMS.title;
  if(key==="privacyPolicy") return locale==="cs" ? PRIVACY_TITLE.cs : PRIVACY_TITLE.other;
  return catalogs[locale][key];
}
