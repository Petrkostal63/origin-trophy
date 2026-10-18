/**
 * The Google/Apple sign-in buttons and their outcomes
 * (components/social-sign-in.tsx). Czech and English by hand; the rest English.
 */
export type SocialCopy={google:string;apple:string;or:string;failed:string;privileged:string;unavailable:string};
const en:SocialCopy={google:"Continue with Google",apple:"Continue with Apple",or:"or with email",
  failed:"Signing in with Google or Apple did not complete. Please try again.",
  privileged:"This account signs in with its password and code only.",
  unavailable:"This sign-in is not available right now. Use your email and password."};
const cs:SocialCopy={google:"Pokračovat přes Google",apple:"Pokračovat přes Apple",or:"nebo e-mailem",
  failed:"Přihlášení přes Google nebo Apple se nedokončilo. Zkus to prosím znovu.",
  privileged:"Tento účet se přihlašuje jen heslem a kódem.",
  unavailable:"Tohle přihlášení teď není dostupné. Použij e-mail a heslo."};
export const socialCopy=(locale:string):SocialCopy=>locale==="cs"?cs:en;
export type OauthOutcome="failed"|"privileged"|"unavailable";
export const readOauthOutcome=(value:unknown):OauthOutcome|null=>
  value==="failed"||value==="privileged"||value==="unavailable"?value:null;
