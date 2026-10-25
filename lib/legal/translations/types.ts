import type { PolicySlug } from "../policies.ts";

/**
 * A translation of the legal documents (founder decision 2026-10-25): every
 * site language gets them, but only the Czech and English originals bind.
 * The privacy policy and the four policies are written in Czech, which
 * prevails, and English; the Business participation terms are written in
 * English only, which is what an applicant accepts. A translation is shown
 * with a notice saying so and a link to the binding version.
 *
 * Each translation follows its source line for line: the same headings, the
 * same table rows, the same operator details. tests/legal-translations.test.ts
 * checks that structure, so a translation cannot silently drop a clause.
 */
export type TermsTranslation={
  title:string;lead:string;
  /** The six sections of the terms, in order, with the same number of points as the English. */
  sections:readonly {heading:string;points:readonly string[]}[];
  outsideHeading:string;outsidePoints:readonly string[];
};

export type LegalTranslation={
  /** Shown above a translated privacy policy or policy: Czech and English bind, Czech prevails. */
  notice:string;
  /** Shown above the translated participation terms: only the English binds. */
  termsNotice:string;
  /** The link to the binding version. */
  original:string;
  privacy:string;
  policies:Record<PolicySlug,string>;
  terms:TermsTranslation;
};
