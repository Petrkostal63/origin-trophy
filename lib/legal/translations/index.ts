import type { Locale } from "../../i18n/locales.ts";
import type { LegalTranslation, TermsTranslation } from "./types.ts";
import { ar } from "./ar.ts";
import { bn } from "./bn.ts";
import { de } from "./de.ts";
import { es } from "./es.ts";
import { fr } from "./fr.ts";
import { hi } from "./hi.ts";
import { id } from "./id.ts";
import { it } from "./it.ts";
import { ja } from "./ja.ts";
import { ko } from "./ko.ts";
import { nl } from "./nl.ts";
import { pl } from "./pl.ts";
import { pt } from "./pt.ts";
import { ru } from "./ru.ts";
import { tr } from "./tr.ts";
import { uk } from "./uk.ts";
import { vi } from "./vi.ts";
import { zh } from "./zh.ts";

/**
 * The legal documents in every site language (founder decision 2026-10-25).
 * Czech and English are the originals (lib/legal/privacy.ts,
 * lib/legal/policies.ts, lib/business/participation-terms.ts); everything here
 * is a translation, shown with a notice and a link to the binding version.
 * Czech has only the participation terms here, because the terms exist only
 * in English.
 */
export const LEGAL_TRANSLATIONS:Record<Exclude<Locale,"en"|"cs">,LegalTranslation>={ar,bn,de,es,fr,hi,id,it,ja,ko,nl,pl,pt,ru,tr,uk,vi,zh};

export type CzechTerms=Pick<LegalTranslation,"termsNotice"|"original"|"terms">;
export type { LegalTranslation, TermsTranslation };
