import type { Locale } from "./locales.ts";
import { TOPUP_CAP_TRANSLATIONS } from "./operator-translations.ts";

/** The operator top-up cap workspace. In all twenty site languages (operator-translations.ts). */
const en={
  title:"Top-up daily cap",
  scope:"A company may have 3 top-ups a day (counting paid ones and ones still open or settling), to limit card testing. These companies are at or one below their cap, or hold an exception. After talking with a company you can raise its cap for a limited time. The exception is recorded with your account and note, ends by itself, and never lowers the cap or changes any payment, support or rank.",
  reload:"Reload list",loading:"Loading…",
  empty:"No company is at or near its top-up cap.",
  unavailable:"The list could not be loaded. Retry before granting anything.",
  truncated:"Showing the first {n} companies. Reload the list after granting to see the rest.",
  domain:"Official domain",used:"Top-ups in the last 24 hours",cap:"Cap now",atCap:"At the cap",
  exception:"Exception active until",none:"No active exception",
  newCap:"New cap (top-ups a day)",hours:"Lasts for (hours, at most 168)",
  note:"Reason for the exception",noteHelp:"Required. Say what was agreed with the company; it is kept in the audit record.",
  grant:"Grant exception",working:"Saving…",
  success:"Exception granted and recorded. It applies at once and ends by itself.",
  already:"This request was already recorded; nothing changed.",
  forbidden:"Your session or operator permission no longer allows this action.",
  notFound:"This company was not found. Reload the list.",
  invalid:"Enter a cap from 4 to 20, a duration of 1 to 168 hours and a note of up to 2000 characters.",
  generic:"The result could not be confirmed. Reload the list before retrying."
};
export type TopupCapCopy={ [K in keyof typeof en]:string };
const cs:TopupCapCopy={
  title:"Denní limit dobití",
  scope:"Firma může mít 3 dobití denně (počítají se zaplacená i ta, která jsou otevřená nebo se dokončují), aby se omezilo zkoušení karet. Tyto firmy jsou na limitu, o jedno pod ním, nebo mají výjimku. Po domluvě s firmou můžeš její limit na omezenou dobu zvýšit. Výjimka se zaznamená s tvým účtem a poznámkou, sama skončí a nikdy limit nesníží ani nezmění žádnou platbu, podporu či pořadí.",
  reload:"Obnovit seznam",loading:"Načítání…",
  empty:"Žádná firma není na limitu dobití ani blízko něj.",
  unavailable:"Seznam se nepodařilo načíst. Před udělením výjimky to zkus znovu.",
  truncated:"Zobrazuje se prvních {n} firem. Po udělení výjimky obnov seznam, aby se zobrazily další.",
  domain:"Oficiální doména",used:"Dobití za posledních 24 hodin",cap:"Aktuální limit",atCap:"Na limitu",
  exception:"Výjimka platí do",none:"Žádná aktivní výjimka",
  newCap:"Nový limit (dobití denně)",hours:"Platí (hodin, nejvýše 168)",
  note:"Důvod výjimky",noteHelp:"Povinný. Napiš, na čem ses s firmou domluvil; uloží se do auditního záznamu.",
  grant:"Udělit výjimku",working:"Ukládání…",
  success:"Výjimka udělena a zaznamenána. Platí hned a sama skončí.",
  already:"Tento požadavek už byl zaznamenán; nic se nezměnilo.",
  forbidden:"Tvoje relace nebo oprávnění operátora už tuto akci nedovoluje.",
  notFound:"Tato firma nebyla nalezena. Obnov seznam.",
  invalid:"Zadej limit od 4 do 20, dobu 1 až 168 hodin a poznámku nejvýše 2000 znaků.",
  generic:"Výsledek se nepodařilo potvrdit. Před dalším pokusem obnov seznam."
};
const COPY:Record<Locale,TopupCapCopy>={en,cs,...TOPUP_CAP_TRANSLATIONS};
export const topupCapCopy=(locale:string):TopupCapCopy=>COPY[locale as Locale]??en;
