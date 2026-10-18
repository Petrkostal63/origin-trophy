/**
 * The lines the ARES autofill shows under the IČO field
 * (components/business-application-form.tsx). Czech and English by hand; ARES
 * is the Czech register, so other languages read English.
 */
export type AresCopy={working:string;found:string;dissolved:string;notFound:string;unavailable:string};
const en:AresCopy={working:"Looking the company up in the Czech business register (ARES)...",
  found:"Filled in from ARES: {name}, {address}. Check the details and edit them if needed.",
  dissolved:"ARES lists this company as dissolved. Check the IČO.",
  notFound:"No company with this IČO in ARES. Check the number, or fill in the details yourself.",
  unavailable:"ARES did not answer. Fill in the details yourself; nothing else depends on it."};
const cs:AresCopy={working:"Hledáme firmu v obchodním rejstříku ARES…",
  found:"Doplněno z ARES: {name}, {address}. Zkontroluj údaje a případně je uprav.",
  dissolved:"ARES uvádí tuto firmu jako zaniklou. Zkontroluj IČO.",
  notFound:"Firma s tímto IČO v ARES není. Zkontroluj číslo, nebo údaje vyplň sám.",
  unavailable:"ARES teď neodpovídá. Vyplň údaje sám, nic dalšího na tom nezávisí."};
export const aresCopy=(lang:string):AresCopy=>lang.startsWith("cs")?cs:en;
