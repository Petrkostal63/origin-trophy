import type { Network } from "../business/profile.ts";
import type { Locale } from "./locales.ts";
import { PROFILE_TRANSLATIONS } from "./profile-copy-translations.ts";

/**
 * Copy for the company profile: the editor (components/company-profile-editor.tsx)
 * and the public block (components/company-profile-public.tsx), in all twenty
 * site languages. Czech and English by hand; the other eighteen
 * (profile-copy-translations.ts) have no native reviewer yet.
 */
export type ProfileCopy={
  editorTitle:string;editorIntro:string;notYet:string;whyHere:string;whyHereHint:string;about:string;aboutHint:string;
  links:string;linksHint:string;addLink:string;remove:string;network:string;url:string;save:string;saving:string;saved:string;savedPending:string;outboundVisits:string;
  failed:string;rejected:Record<string,string>;view:string;
  entry:string;foundingEntry:string;whyHereLabel:string;linksLabel:string;networks:Record<Network,string>;
  domainVerified:string;domainVerifiedNote:string;registerVerified:string;registerVerifiedNote:string;
  ownWords:string;moderation:{hide:string;restore:string;reason:string;done:string;failed:string};hiddenNote:string;
};

export const networks:Record<Network,string>={website:"Web",linkedin:"LinkedIn",instagram:"Instagram",facebook:"Facebook",x:"X",
  tiktok:"TikTok",youtube:"YouTube",threads:"Threads",github:"GitHub",pinterest:"Pinterest",bluesky:"Bluesky"};

const en:ProfileCopy={
  editorTitle:"Your public profile",editorIntro:"This is how your company presents itself on Origin Trophy: one line on why you are here, a description and your links.",
  notYet:"Your profile opens once your company is approved.",
  whyHere:"Why we are here",whyHereHint:"One sentence, up to 140 characters. It is shown beside your name.",
  about:"About the company",aboutHint:"Up to 1,500 characters. Plain text.",
  links:"Website and social networks",linksHint:"Full links (https). Each network accepts only its own address.",
  addLink:"Add a link",remove:"Remove",network:"Network",url:"Link",save:"Save profile",saving:"Saving…",outboundVisits:"Visits your listing sent to your links in the last 30 days: {n}",savedPending:"Saved. It goes public when your company appears on the board.",saved:"Saved. Your profile is live.",
  failed:"The profile could not be saved. Try again.",
  rejected:{why_here_too_long:"The sentence is longer than 140 characters.",about_too_long:"The description is longer than 1,500 characters.",
    too_many_links:"At most 10 links.",invalid_link:"One of the links is not a valid https address for its network.",
    not_verified:"Your profile opens once your company is approved.",forbidden:"You cannot edit this company's profile."},
  view:"View public profile",
  entry:"Entry no. {n} · recorded {date}",foundingEntry:"Founding company no. {n} of 10 · recorded {date}",
  whyHereLabel:"Why we are here",linksLabel:"Links",networks,
  domainVerified:"Domain verified",domainVerifiedNote:"Checked automatically: a mailbox on the company's own domain and its long-standing website. Not confirmed in a national company register.",
  registerVerified:"Checked in the Czech register (ARES)",
  registerVerifiedNote:"The ARES register confirmed the company's details. The applicant confirmed their right to represent it; we checked their mailbox on the company's domain automatically.",
  ownWords:"In the company's own words",hiddenNote:"This profile is hidden by a reviewer.",
  moderation:{hide:"Hide profile",restore:"Show profile again",reason:"Reason (required)",done:"Done.",failed:"Could not be changed."},
};
const cs:ProfileCopy={
  editorTitle:"Tvůj veřejný profil",editorIntro:"Takhle se tvoje firma představí na Origin Trophy: jednou větou, proč jste tady, popisem a odkazy.",
  notYet:"Profil se otevře, jakmile bude tvoje firma schválená.",
  whyHere:"Proč jsme tady",whyHereHint:"Jedna věta, nejvýš 140 znaků. Ukáže se u vašeho jména.",
  about:"O firmě",aboutHint:"Nejvýš 1 500 znaků. Prostý text.",
  links:"Web a sociální sítě",linksHint:"Celé odkazy (https). Každá síť přijme jen svoji adresu.",
  addLink:"Přidat odkaz",remove:"Odebrat",network:"Síť",url:"Odkaz",save:"Uložit profil",saving:"Ukládám…",outboundVisits:"Návštěvy, které váš profil poslal na vaše odkazy za posledních 30 dní: {n}",savedPending:"Uloženo. Veřejně se zobrazí, jakmile bude firma v žebříčku.",saved:"Uloženo. Profil je vidět.",
  failed:"Profil se nepodařilo uložit. Zkus to znovu.",
  rejected:{why_here_too_long:"Věta je delší než 140 znaků.",about_too_long:"Popis je delší než 1 500 znaků.",
    too_many_links:"Nejvýš 10 odkazů.",invalid_link:"Jeden z odkazů není platná https adresa dané sítě.",
    not_verified:"Profil se otevře, jakmile bude tvoje firma schválená.",forbidden:"Profil této firmy nemůžeš upravovat."},
  view:"Zobrazit veřejný profil",
  entry:"Zápis č. {n} · zapsáno {date}",foundingEntry:"Zakládající firma č. {n} z 10 · zapsáno {date}",
  whyHereLabel:"Proč jsme tady",linksLabel:"Odkazy",networks,
  domainVerified:"Ověřená doména",domainVerifiedNote:"Ověřeno automaticky: schránka na vlastní doméně firmy a její dlouhodobý web. Nepotvrzeno v národním obchodním rejstříku.",
  registerVerified:"Ověřeno automaticky v registru ARES",
  registerVerifiedNote:"Údaje firmy potvrdil registr ARES. Oprávnění zastupovat firmu potvrdil žadatel, jeho schránku na doméně firmy jsme ověřili automaticky.",
  ownWords:"Slovy firmy",hiddenNote:"Tento profil skryl kontrolor.",
  moderation:{hide:"Skrýt profil",restore:"Znovu zobrazit profil",reason:"Důvod (povinný)",done:"Hotovo.",failed:"Nepodařilo se změnit."},
};
const COPY:Record<Locale,ProfileCopy>={en,cs,...Object.fromEntries(Object.entries(PROFILE_TRANSLATIONS)
  .map(([locale,copy])=>[locale,{...copy,networks}])) as Record<Exclude<Locale,"en"|"cs">,ProfileCopy>};
export const profileCopy=(locale:string):ProfileCopy=>COPY[locale as Locale]??en;
