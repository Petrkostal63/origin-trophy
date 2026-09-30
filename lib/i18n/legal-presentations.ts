import type { Locale } from "./locales.ts";
import {
  ATTESTATION_STATEMENT, ATTESTATION_VERSION,
} from "../business/representative-attestation.ts";
import {
  BUSINESS_PARTICIPATION_TERMS,
  BUSINESS_PARTICIPATION_TERMS_STATEMENT,
  BUSINESS_PARTICIPATION_TERMS_VERSION,
  type ParticipationTermsDocument,
} from "../business/participation-terms.ts";
import {
  BRAND_ASSET_PERMISSION_DISCLOSURE,
  BRAND_ASSET_PERMISSION_STATEMENT,
  BRAND_ASSET_PERMISSION_VERSION,
} from "../business/brand-assets.ts";

export type LegalSurfaceId=
  |"business_representative_attestation"
  |"business_participation_terms"
  |"business_brand_asset_confirmation";

export type LegalContent={
  statement:string;
  disclosure?:string;
  document?:ParticipationTermsDocument;
};

export type CanonicalLegalSurface={
  id:LegalSurfaceId;
  canonicalLocale:"en";
  version:string;
  content:LegalContent;
};

export type ApprovedLegalTranslation={
  /**
   * The exact canonical legal version this translation was reviewed against.
   * A translation for any other version is ignored and the UI falls back to
   * canonical English.
   */
  sourceVersion:string;
  locale:Exclude<Locale,"en">;
  content:LegalContent;
  reviewedBy:string;
  reviewedAt:string;
};

export type LegalPresentation={
  id:LegalSurfaceId;
  version:string;
  canonicalLocale:"en";
  requestedLocale:Locale;
  displayLocale:Locale;
  status:"canonical"|"approved_translation"|"canonical_fallback";
  content:LegalContent;
};

export const CANONICAL_LEGAL_SURFACES:Record<LegalSurfaceId,CanonicalLegalSurface>={
  business_representative_attestation:{
    id:"business_representative_attestation",
    canonicalLocale:"en",
    version:ATTESTATION_VERSION,
    content:{statement:ATTESTATION_STATEMENT},
  },
  business_participation_terms:{
    id:"business_participation_terms",
    canonicalLocale:"en",
    version:BUSINESS_PARTICIPATION_TERMS_VERSION,
    content:{
      statement:BUSINESS_PARTICIPATION_TERMS_STATEMENT,
      document:BUSINESS_PARTICIPATION_TERMS,
    },
  },
  business_brand_asset_confirmation:{
    id:"business_brand_asset_confirmation",
    canonicalLocale:"en",
    version:BRAND_ASSET_PERMISSION_VERSION,
    content:{
      statement:BRAND_ASSET_PERMISSION_STATEMENT,
      disclosure:BRAND_ASSET_PERMISSION_DISCLOSURE,
    },
  },
};

/**
 * Deliberately empty until a legal translation has been reviewed against a
 * named canonical version. Ordinary marketing translations never enter here.
 *
 * Future entries are explicit by surface and locale. A source-version mismatch
 * fails closed to canonical English rather than displaying stale legal copy.
 */
export const APPROVED_LEGAL_TRANSLATIONS:Partial<
  Record<LegalSurfaceId,Partial<Record<Exclude<Locale,"en">,ApprovedLegalTranslation>>>
>={};

export function legalPresentation(
  id:LegalSurfaceId,
  requestedLocale:Locale,
):LegalPresentation {
  const canonical=CANONICAL_LEGAL_SURFACES[id];

  if(requestedLocale==="en")return {
    id,version:canonical.version,canonicalLocale:"en",requestedLocale,
    displayLocale:"en",status:"canonical",content:canonical.content,
  };

  const translation=APPROVED_LEGAL_TRANSLATIONS[id]?.[requestedLocale];
  if(translation&&translation.sourceVersion===canonical.version)return {
    id,version:canonical.version,canonicalLocale:"en",requestedLocale,
    displayLocale:translation.locale,status:"approved_translation",
    content:translation.content,
  };

  return {
    id,version:canonical.version,canonicalLocale:"en",requestedLocale,
    displayLocale:"en",status:"canonical_fallback",content:canonical.content,
  };
}
