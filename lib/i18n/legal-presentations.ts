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
   * Exact canonical legal version this translation was reviewed against.
   * A translation for any other version fails closed to canonical English.
   */
  sourceVersion:string;
  locale:Exclude<Locale,"en">;
  content:LegalContent;
  /** Human/legal review provenance. Empty metadata is never accepted. */
  reviewedBy:string;
  /** ISO date/time identifying when this exact translation was reviewed. */
  reviewedAt:string;
};

export type LegalTranslationRegistry=Partial<
  Record<LegalSurfaceId,Partial<Record<Exclude<Locale,"en">,ApprovedLegalTranslation>>>
>;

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
 * IMPORTANT: before any translated acceptance surface is enabled, the durable
 * acceptance record must also persist the presentation locale. Until that
 * migration exists, production remains canonical-English for acceptance copy.
 */
export const APPROVED_LEGAL_TRANSLATIONS:LegalTranslationRegistry={};

/**
 * Production kill-switch for translated legal acceptance surfaces.
 *
 * It stays false until the durable acceptance evidence records which locale was
 * displayed for the representative attestation, participation terms and brand
 * confirmation. A reviewed translation in the registry alone must never be
 * enough to change what an applicant is asked to accept.
 */
export const TRANSLATED_LEGAL_PRESENTATIONS_ENABLED=false;

const nonEmpty=(value:unknown):value is string=>
  typeof value==="string"&&value.trim().length>0;

function sameDocumentShape(
  canonical:ParticipationTermsDocument,
  translated:ParticipationTermsDocument,
):boolean {
  if(translated.version!==canonical.version)return false;
  if(!nonEmpty(translated.title)||!nonEmpty(translated.lead)
    ||!nonEmpty(translated.outsideHeading))return false;
  if(translated.sections.length!==canonical.sections.length
    ||translated.summary.length!==canonical.summary.length
    ||translated.outsidePoints.length!==canonical.outsidePoints.length)return false;

  for(let i=0;i<canonical.sections.length;i++){
    const source=canonical.sections[i];
    const target=translated.sections[i];
    if(!target||target.id!==source.id||!nonEmpty(target.heading)
      ||target.points.length!==source.points.length)return false;
    if(target.points.some(point=>!nonEmpty(point)))return false;
  }
  return translated.summary.every(nonEmpty)&&translated.outsidePoints.every(nonEmpty);
}

function contentMatchesSurface(
  canonical:CanonicalLegalSurface,
  candidate:LegalContent,
):boolean {
  if(!nonEmpty(candidate.statement))return false;

  const needsDisclosure=canonical.content.disclosure!==undefined;
  if(needsDisclosure!== (candidate.disclosure!==undefined))return false;
  if(candidate.disclosure!==undefined&&!nonEmpty(candidate.disclosure))return false;

  const sourceDocument=canonical.content.document;
  const targetDocument=candidate.document;
  if((sourceDocument===undefined)!==(targetDocument===undefined))return false;
  if(sourceDocument&&targetDocument&&!sameDocumentShape(sourceDocument,targetDocument))return false;

  return true;
}

export function isApprovedLegalTranslation(
  canonical:CanonicalLegalSurface,
  requestedLocale:Locale,
  translation:ApprovedLegalTranslation|undefined,
):translation is ApprovedLegalTranslation {
  if(requestedLocale==="en"||!translation)return false;
  if(translation.locale!==requestedLocale)return false;
  if(translation.sourceVersion!==canonical.version)return false;
  if(!nonEmpty(translation.reviewedBy)||!nonEmpty(translation.reviewedAt)
    ||!Number.isFinite(Date.parse(translation.reviewedAt)))return false;
  return contentMatchesSurface(canonical,translation.content);
}

/**
 * Pure resolver with an injectable registry so stale/malformed translation
 * behavior can be regression-tested without mutating production data.
 */
export function resolveLegalPresentation(
  id:LegalSurfaceId,
  requestedLocale:Locale,
  translations:LegalTranslationRegistry,
  allowReviewedTranslation=false,
):LegalPresentation {
  const canonical=CANONICAL_LEGAL_SURFACES[id];

  if(requestedLocale==="en")return {
    id,version:canonical.version,canonicalLocale:"en",requestedLocale,
    displayLocale:"en",status:"canonical",content:canonical.content,
  };

  const translation=translations[id]?.[requestedLocale];
  if(allowReviewedTranslation
    &&isApprovedLegalTranslation(canonical,requestedLocale,translation))return {
    id,version:canonical.version,canonicalLocale:"en",requestedLocale,
    displayLocale:translation.locale,status:"approved_translation",
    content:translation.content,
  };

  return {
    id,version:canonical.version,canonicalLocale:"en",requestedLocale,
    displayLocale:"en",status:"canonical_fallback",content:canonical.content,
  };
}

export function legalPresentation(
  id:LegalSurfaceId,
  requestedLocale:Locale,
):LegalPresentation {
  return resolveLegalPresentation(
    id,requestedLocale,APPROVED_LEGAL_TRANSLATIONS,TRANSLATED_LEGAL_PRESENTATIONS_ENABLED,
  );
}
