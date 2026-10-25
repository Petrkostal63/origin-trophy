import type { Locale } from "./locales.ts";
import { REENTRY_TRANSLATIONS } from "./operator-translations.ts";

/** The operator re-entry workspace. In all twenty site languages (operator-translations.ts). */
const en={
  title:"Re-entry after a lost dispute",
  scope:"These companies lost a bank dispute and cannot start a new checkout until you approve their re-entry. Approving is recorded with your account and note. It adds no support, ranking credit, place or payment; the company still pays and is confirmed like any other.",
  reload:"Reload list",loading:"Loading…",
  empty:"No company is waiting for a re-entry approval.",
  unavailable:"The list could not be loaded. Retry before approving anything.",
  truncated:"Showing the first {n} companies, oldest first. Approve some and reload the list to see the rest.",
  domain:"Official domain",order:"Lost-dispute order",amount:"Amount taken back",lostAt:"Dispute lost",
  note:"Approval note",noteHelp:"Required. Say why this company may return; it is kept in the audit record.",
  approve:"Approve re-entry",working:"Saving…",
  success:"Re-entry approved and recorded. The company may start a new checkout.",
  already:"Re-entry for this dispute was already approved; nothing changed.",
  forbidden:"Your session or operator permission no longer allows this action.",
  notFound:"This dispute is no longer waiting for approval. Reload the list.",
  invalid:"Enter an approval note of up to 2000 characters.",
  generic:"The result could not be confirmed. Reload the list before retrying."
};
export type ReentryCopy={ [K in keyof typeof en]:string };
const cs:ReentryCopy={
  title:"Návrat po prohraném sporu",
  scope:"Tyto firmy prohrály spor u banky a nemohou zahájit novou platbu, dokud jejich návrat neschválíš. Schválení se zaznamená s tvým účtem a poznámkou. Nepřidává žádnou podporu, hodnocení, místo ani platbu; firma platí a je potvrzena stejně jako každá jiná.",
  reload:"Obnovit seznam",loading:"Načítání…",
  empty:"Žádná firma nečeká na schválení návratu.",
  unavailable:"Seznam se nepodařilo načíst. Před schvalováním to zkus znovu.",
  truncated:"Zobrazuje se prvních {n} firem, od nejstarší. Některé schval a obnov seznam, aby se zobrazily další.",
  domain:"Oficiální doména",order:"Objednávka s prohraným sporem",amount:"Vrácená částka",lostAt:"Spor prohrán",
  note:"Poznámka ke schválení",noteHelp:"Povinná. Napiš, proč se firma může vrátit; uloží se do auditního záznamu.",
  approve:"Schválit návrat",working:"Ukládání…",
  success:"Návrat schválen a zaznamenán. Firma může zahájit novou platbu.",
  already:"Návrat pro tento spor už byl schválen; nic se nezměnilo.",
  forbidden:"Tvoje relace nebo oprávnění operátora už tuto akci nedovoluje.",
  notFound:"Tento spor už na schválení nečeká. Obnov seznam.",
  invalid:"Zadej poznámku ke schválení, nejvýše 2000 znaků.",
  generic:"Výsledek se nepodařilo potvrdit. Před dalším pokusem obnov seznam."
};
const COPY:Record<Locale,ReentryCopy>={en,cs,...REENTRY_TRANSLATIONS};
export const reentryCopy=(locale:string):ReentryCopy=>COPY[locale as Locale]??en;
