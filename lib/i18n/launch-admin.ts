import type { Locale } from "./locales.ts";
import { LAUNCH_ADMIN_TRANSLATIONS } from "./admin-translations.ts";

/**
 * Operator copy for the launch milestone page, in all twenty site languages
 * (founder decision 2026-10-25: the whole site is translatable). The other
 * eighteen are in admin-translations.ts and have no native reviewer yet.
 */
const en={
  title:"Launch milestones",
  intro:"Milestones reached by real, confirmed data, each with ready-to-post texts in Czech and English. Nothing is posted from here: copy a text and post it yourself.",
  check:"Read each text before posting. Numbers come from confirmed records only. A sponsored position is paid visibility, never a quality judgement. Waitlist texts assume Founding Ten has not opened yet.",
  loading:"Checking confirmed numbers…",
  reload:"Check again",
  unavailable:"The milestones could not be loaded. Nothing was changed. Try again.",
  forbidden:"Your session or role does not allow this page.",
  empty:"No milestone has been reached yet.",
  emptyHint:"A milestone appears here once a real confirmed count reaches it.",
  counts:"Confirmed now",
  companies:"Companies with a confirmed entry",
  waitlist:"Confirmed waitlist sign-ups",
  reached:"Reached",
  recorded:"First seen here",
  notRecorded:"Not recorded",
  current:"Count now",
  upcoming:"Not reached yet",
  progress:"of",
  noLongerReached:"No longer reached",
  noLongerReachedNote:"These milestones were recorded earlier, but the confirmed count is now below the threshold, for example after refunds. The record is kept as history. Do not repost them as reached.",
  doNotRepost:"do not repost",
  copy:"Copy",
  copied:"Copied",
  copyFailed:"Copy failed. Select the text and copy it by hand.",
  linkedin:"LinkedIn",x:"X",instagram:"Instagram",
  czech:"Czech",english:"English",
  characters:"characters",
  tooLong:"over the X limit",
};
type Copy={[K in keyof typeof en]:string};
const cs:Copy={
  title:"Milníky spuštění",
  intro:"Milníky dosažené podle skutečných potvrzených dat, každý s hotovými texty příspěvků česky a anglicky. Odtud se nic nepublikuje: text zkopíruj a zveřejni sám.",
  check:"Každý text si před zveřejněním přečti. Čísla pocházejí jen z potvrzených záznamů. Sponzorovaná pozice je placená viditelnost, nikdy hodnocení kvality. Texty o čekací listině předpokládají, že se Founding Ten ještě neotevřelo.",
  loading:"Kontroluji potvrzená čísla…",
  reload:"Zkontrolovat znovu",
  unavailable:"Milníky se nepodařilo načíst. Nic se nezměnilo. Zkus to znovu.",
  forbidden:"Tvoje přihlášení nebo role tuto stránku neumožňuje.",
  empty:"Zatím nebyl dosažen žádný milník.",
  emptyHint:"Milník se tu objeví, jakmile ho dosáhne skutečný potvrzený počet.",
  counts:"Potvrzeno nyní",
  companies:"Firmy s potvrzeným vstupem",
  waitlist:"Potvrzení lidé na čekací listině",
  reached:"Dosaženo",
  recorded:"Poprvé zaznamenáno",
  notRecorded:"Nezaznamenáno",
  current:"Počet nyní",
  upcoming:"Zatím nedosaženo",
  progress:"z",
  noLongerReached:"Už nedosaženo",
  noLongerReachedNote:"Tyto milníky byly dříve zaznamenány, ale potvrzený počet je nyní pod hranicí, například po vrácení plateb. Záznam zůstává jako historie. Nezveřejňuj je znovu jako dosažené.",
  doNotRepost:"nezveřejňovat znovu",
  copy:"Kopírovat",
  copied:"Zkopírováno",
  copyFailed:"Kopírování selhalo. Označ text a zkopíruj ho ručně.",
  linkedin:"LinkedIn",x:"X",instagram:"Instagram",
  czech:"Česky",english:"Anglicky",
  characters:"znaků",
  tooLong:"přes limit X",
};
const COPY:Record<Locale,Copy>={en,cs,...LAUNCH_ADMIN_TRANSLATIONS};
export const launchAdminCopy=(locale:string):Copy=>COPY[locale as Locale]??en;
export type LaunchAdminCopy=Copy;
