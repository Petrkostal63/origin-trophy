import type { Locale } from "./locales.ts";
import { REVIEW_TRANSLATIONS } from "./review-translations.ts";

const en={
  title:"Business review",reload:"Reload queue",loading:"Loading…",empty:"No applications are waiting for your review.",
  unavailable:"The review queue could not be loaded. Retry before making a decision.",
  working:"Saving…",start:"Start review",approve:"Approve Business",reject:"Reject application",
  changes:"Request changes",notes:"Review notes",notesHelp:"Required for every decision; explain requested changes in at least 20 characters.",
  legal:"Legal company name",registration:"Registration number",domain:"Official domain",country:"Country",
  sector:"Sector",summary:"Public description",website:"Website",attestation:"Representative attestation recorded",
  autoReview:"Automatic checks (left for you because not all passed)",
  terms:"Participation terms version",missing:"Not recorded",legalCheck:"I checked the legal entity.",
  domainCheck:"I checked the company/domain relationship.",authorityCheck:"I checked the representative’s authority.",
  scope:"Approval confirms the company only. It adds no support, ranking credit or payment. Logo approval is separate.",
  submitted:"Submitted",under_review:"Under review",changes_requested:"Waiting on applicant",
  accepted:"Approved",rejected:"Rejected",draft:"Draft",waiting:"Waiting for the applicant to resubmit; no decision is available here.",
  success:"Decision saved. The applicant can see the updated state on their Business application.",
  conflict:"The application changed. Reload the queue and review the current revision.",
  forbidden:"Your session or reviewer permission no longer allows this action.",
  checks_required:"Confirm all three checks before approving.",
  notes_required:"Provide valid review notes. Change requests need at least 20 characters.",
  not_reviewable:"This application is not in a state that permits this decision.",
  generic:"The result could not be confirmed. Reload the queue before retrying.",
  revision:"Revision",
  logos:"Logos to review",logosEmpty:"No logos are waiting for review.",logoApprove:"Approve logo",logoReject:"Reject logo",
  logoNotesHelp:"Approving needs a short note; rejecting needs at least 20 characters the company can act on.",
  logoSize:"Size",logoDone:"Logo decision saved. An approved logo appears on the board and the company page."
};
export type ReviewCopy={ [K in keyof typeof en]:string };
const cs:ReviewCopy={
  title:"Kontrola firem",reload:"Obnovit frontu",loading:"Načítání…",empty:"Žádná žádost nečeká na tvoji kontrolu.",
  unavailable:"Frontu se nepodařilo načíst. Před rozhodnutím to zkus znovu.",
  working:"Ukládání…",start:"Zahájit kontrolu",approve:"Schválit firmu",reject:"Zamítnout žádost",
  changes:"Požádat o opravy",notes:"Poznámky ke kontrole",notesHelp:"Povinné pro každé rozhodnutí; požadované opravy vysvětli alespoň 20 znaky.",
  legal:"Právní název firmy",registration:"Registrační číslo",domain:"Oficiální doména",country:"Země",
  sector:"Obor",summary:"Veřejný popis",website:"Web",attestation:"Zaznamenané prohlášení zástupce",
  autoReview:"Automatické kontroly (zůstalo na tobě, protože neprošly všechny)",
  terms:"Verze podmínek účasti",missing:"Nezaznamenáno",legalCheck:"Zkontroloval/a jsem právnickou osobu.",
  domainCheck:"Zkontroloval/a jsem vztah firmy a domény.",authorityCheck:"Zkontroloval/a jsem oprávnění zástupce.",
  scope:"Schválení potvrzuje pouze firmu. Nepřidává podporu, kredit do žebříčku ani platbu. Logo se schvaluje zvlášť.",
  submitted:"Odesláno",under_review:"Probíhá kontrola",changes_requested:"Čeká na žadatele",
  accepted:"Schváleno",rejected:"Zamítnuto",draft:"Koncept",waiting:"Čeká se na nové odeslání žadatelem; tady zatím není možné rozhodnout.",
  success:"Rozhodnutí je uložené. Žadatel uvidí nový stav ve své firemní žádosti.",
  conflict:"Žádost se změnila. Obnov frontu a zkontroluj aktuální revizi.",
  forbidden:"Tvoje přihlášení nebo oprávnění revieweru už tuto akci neumožňuje.",
  checks_required:"Před schválením potvrď všechny tři kontroly.",
  notes_required:"Vyplň platné poznámky. Požadavek na opravy musí mít alespoň 20 znaků.",
  not_reviewable:"Stav žádosti toto rozhodnutí neumožňuje.",
  generic:"Výsledek se nepodařilo potvrdit. Před dalším pokusem obnov frontu.",
  revision:"Revize",
  logos:"Loga ke schválení",logosEmpty:"Žádné logo nečeká na schválení.",logoApprove:"Schválit logo",logoReject:"Zamítnout logo",
  logoNotesHelp:"Ke schválení stačí krátká poznámka; zamítnutí vysvětli alespoň 20 znaky, aby firma věděla, co opravit.",
  logoSize:"Velikost",logoDone:"Rozhodnutí o logu je uložené. Schválené logo se objeví v žebříčku a na stránce firmy."
};
const COPY:Record<Locale,ReviewCopy>={en,cs,...REVIEW_TRANSLATIONS};
export const reviewCopy=(locale:string):ReviewCopy=>COPY[locale as Locale]??en;
