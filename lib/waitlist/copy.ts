import type { Messages } from "../i18n/en.ts";

/** The waitlist form's words, taken from the visitor's own language catalogue. */
export function waitlistCopy(t:Messages) {
  return {
    title:t.waitlistTitle,desc:t.waitlistDesc,email:t.waitlistEmail,kind:t.waitlistKind,
    kindCompany:t.waitlistKindCompany,kindPerson:t.waitlistKindPerson,company:t.waitlistCompany,
    consent:t.waitlistConsent,privacy:t.privacy,submit:t.waitlistSubmit,sending:t.waitlistSending,
    thanks:t.waitlistThanks,invalidEmail:t.waitlistInvalidEmail,consentNeeded:t.waitlistConsentNeeded,
    failed:t.waitlistFailed,busy:t.waitlistBusy,note:t.waitlistNote,
  };
}
