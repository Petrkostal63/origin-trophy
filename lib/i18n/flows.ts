import { flows as en, type FlowMessages } from "./flows-en.ts";
import { isLocale, type Locale } from "./locales.ts";
import { flowsCs } from "./flows-cs.ts";
import { flowsDe } from "./flows-de.ts";
import { flowsFr } from "./flows-fr.ts";
import { flowsEs } from "./flows-es.ts";
import { flowsPt } from "./flows-pt.ts";
import { flowsIt } from "./flows-it.ts";
import { flowsNl } from "./flows-nl.ts";
import { flowsPl } from "./flows-pl.ts";
import { flowsUk } from "./flows-uk.ts";
import { flowsRu } from "./flows-ru.ts";
import { flowsTr } from "./flows-tr.ts";
import { flowsId } from "./flows-id.ts";
import { flowsVi } from "./flows-vi.ts";
import { flowsZh } from "./flows-zh.ts";
import { flowsJa } from "./flows-ja.ts";
import { flowsKo } from "./flows-ko.ts";
import { flowsAr } from "./flows-ar.ts";
import { flowsHi } from "./flows-hi.ts";
import { flowsBn } from "./flows-bn.ts";

/**
 * The account and Business onboarding copy in every supported language.
 *
 * Mirrors `catalogs.ts`: one entry per `Locale`, enforced by `satisfies`, with
 * English as the source. `tests/flows-i18n.test.ts` additionally holds every
 * language to the English key set, placeholders and numbers.
 *
 * Server code reads it through `getLanguage()`. Client components must NOT
 * import this module - it would ship all twenty languages to the browser - and
 * instead receive the one language they need as a `messages` prop.
 */
export const flowCatalogs = {
  en,
  cs: flowsCs, de: flowsDe, fr: flowsFr, es: flowsEs, pt: flowsPt, it: flowsIt, nl: flowsNl,
  pl: flowsPl, uk: flowsUk, ru: flowsRu, tr: flowsTr, id: flowsId, vi: flowsVi, zh: flowsZh,
  ja: flowsJa, ko: flowsKo, ar: flowsAr, hi: flowsHi, bn: flowsBn,
} satisfies Record<Locale, FlowMessages>;

/** The copy for a locale; anything that is not a supported locale gets English. */
export function flowsFor(locale: string | undefined): FlowMessages {
  return isLocale(locale) ? flowCatalogs[locale] : en;
}
