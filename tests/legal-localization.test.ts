import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import {
  APPROVED_LEGAL_TRANSLATIONS,
  CANONICAL_LEGAL_SURFACES,
  legalPresentation,
  resolveLegalPresentation,
  TRANSLATED_LEGAL_PRESENTATIONS_ENABLED,
  type ApprovedLegalTranslation,
  type LegalContent,
  type LegalTranslationRegistry,
} from "../lib/i18n/legal-presentations.ts";
import {
  ATTESTATION_STATEMENT, ATTESTATION_VERSION,
} from "../lib/business/representative-attestation.ts";
import {
  BUSINESS_PARTICIPATION_TERMS,
  BUSINESS_PARTICIPATION_TERMS_STATEMENT,
  BUSINESS_PARTICIPATION_TERMS_VERSION,
  type ParticipationTermsDocument,
} from "../lib/business/participation-terms.ts";
import {
  BRAND_ASSET_PERMISSION_DISCLOSURE,
  BRAND_ASSET_PERMISSION_STATEMENT,
  BRAND_ASSET_PERMISSION_VERSION,
} from "../lib/business/brand-assets.ts";

test("canonical legal registry is bound to the exact authoritative sources",()=>{
  assert.deepEqual(CANONICAL_LEGAL_SURFACES.business_representative_attestation,{
    id:"business_representative_attestation",canonicalLocale:"en",
    version:ATTESTATION_VERSION,content:{statement:ATTESTATION_STATEMENT},
  });

  const terms=CANONICAL_LEGAL_SURFACES.business_participation_terms;
  assert.equal(terms.version,BUSINESS_PARTICIPATION_TERMS_VERSION);
  assert.equal(terms.content.statement,BUSINESS_PARTICIPATION_TERMS_STATEMENT);
  assert.equal(terms.content.document,BUSINESS_PARTICIPATION_TERMS);

  const brand=CANONICAL_LEGAL_SURFACES.business_brand_asset_confirmation;
  assert.equal(brand.version,BRAND_ASSET_PERMISSION_VERSION);
  assert.equal(brand.content.statement,BRAND_ASSET_PERMISSION_STATEMENT);
  assert.equal(brand.content.disclosure,BRAND_ASSET_PERMISSION_DISCLOSURE);
});

test("unreviewed locales fail closed to canonical English without changing the recorded version",()=>{
  assert.deepEqual(APPROVED_LEGAL_TRANSLATIONS,{});

  for(const [locale] of locales){
    for(const id of Object.keys(CANONICAL_LEGAL_SURFACES) as Array<keyof typeof CANONICAL_LEGAL_SURFACES>){
      const presentation=legalPresentation(id,locale);
      const canonical=CANONICAL_LEGAL_SURFACES[id];

      assert.equal(presentation.version,canonical.version,locale+"/"+id+"/version");
      assert.equal(presentation.canonicalLocale,"en",locale+"/"+id+"/canonicalLocale");
      assert.equal(presentation.requestedLocale,locale,locale+"/"+id+"/requestedLocale");

      if(locale==="en"){
        assert.equal(presentation.status,"canonical",locale+"/"+id+"/status");
        assert.equal(presentation.displayLocale,"en",locale+"/"+id+"/displayLocale");
      }else{
        assert.equal(presentation.status,"canonical_fallback",locale+"/"+id+"/status");
        assert.equal(presentation.displayLocale,"en",locale+"/"+id+"/displayLocale");
      }
      assert.equal(presentation.content,canonical.content,locale+"/"+id+"/content");
    }
  }
});

const reviewed=(locale:ApprovedLegalTranslation["locale"],sourceVersion:string,content:LegalContent):
  ApprovedLegalTranslation=>({
    locale,sourceVersion,content,reviewedBy:"legal-review",reviewedAt:"2026-09-30T08:00:00Z",
  });

test("a reviewed translation is used only for the exact canonical version and locale",()=>{
  const canonical=CANONICAL_LEGAL_SURFACES.business_representative_attestation;
  const translated=reviewed("cs",canonical.version,{statement:"Přezkoumané české právní znění."});
  const registry:LegalTranslationRegistry={
    business_representative_attestation:{cs:translated},
  };

  const presentation=resolveLegalPresentation("business_representative_attestation","cs",registry,true);
  assert.equal(presentation.status,"approved_translation");
  assert.equal(presentation.displayLocale,"cs");
  assert.equal(presentation.version,canonical.version);
  assert.equal(presentation.content.statement,translated.content.statement);

  const wrongLocale=resolveLegalPresentation("business_representative_attestation","de",registry,true);
  assert.equal(wrongLocale.status,"canonical_fallback");
  assert.equal(wrongLocale.content,canonical.content);
});

test("stale version, empty review metadata, or mismatched locale all fail closed",()=>{
  const canonical=CANONICAL_LEGAL_SURFACES.business_representative_attestation;
  const cases:ApprovedLegalTranslation[]=[
    reviewed("cs","old-version",{statement:"cs"}),
    {...reviewed("cs",canonical.version,{statement:"cs"}),reviewedBy:""},
    {...reviewed("cs",canonical.version,{statement:"cs"}),reviewedAt:"not-a-date"},
    {...reviewed("de",canonical.version,{statement:"de"}),locale:"de"},
  ];
  const keys=["stale","no-reviewer","bad-date","wrong-locale"] as const;

  for(let i=0;i<cases.length;i++){
    const registry:LegalTranslationRegistry={
      business_representative_attestation:{cs:cases[i]},
    };
    const presentation=resolveLegalPresentation("business_representative_attestation","cs",registry,true);
    assert.equal(presentation.status,"canonical_fallback",keys[i]);
    assert.equal(presentation.content,canonical.content,keys[i]);
  }
});

function translatedTerms():ParticipationTermsDocument {
  const source=BUSINESS_PARTICIPATION_TERMS;
  return {
    version:source.version,
    title:"Přeložený titul",
    lead:"Přeložený úvod",
    sections:source.sections.map(section=>({
      id:section.id,
      heading:"Přeložený nadpis "+section.id,
      points:section.points.map((_,index)=>"Přeložený bod "+section.id+" "+index),
    })),
    summary:source.summary.map((_,index)=>"Přeložené shrnutí "+index),
    outsideHeading:"Přeložené mimo dokument",
    outsidePoints:source.outsidePoints.map((_,index)=>"Přeložený bod mimo "+index),
  };
}

test("participation-terms translations must preserve the canonical document structure",()=>{
  const canonical=CANONICAL_LEGAL_SURFACES.business_participation_terms;
  const valid=reviewed("cs",canonical.version,{
    statement:"Přeložené potvrzení.",
    document:translatedTerms(),
  });
  let registry:LegalTranslationRegistry={business_participation_terms:{cs:valid}};
  assert.equal(resolveLegalPresentation("business_participation_terms","cs",registry,true).status,
    "approved_translation");

  const broken=translatedTerms();
  const brokenSections=[...broken.sections];
  brokenSections[0]={...brokenSections[0],id:"different"};
  const brokenDocument={...broken,sections:brokenSections};
  registry={business_participation_terms:{cs:reviewed("cs",canonical.version,{
    statement:"Přeložené potvrzení.",document:brokenDocument,
  })}};
  assert.equal(resolveLegalPresentation("business_participation_terms","cs",registry,true).status,
    "canonical_fallback");
});

test("brand confirmation cannot lose its disclosure in translation",()=>{
  const canonical=CANONICAL_LEGAL_SURFACES.business_brand_asset_confirmation;
  const missingDisclosure=reviewed("cs",canonical.version,{statement:"Přeložené potvrzení."});
  const registry:LegalTranslationRegistry={
    business_brand_asset_confirmation:{cs:missingDisclosure},
  };
  assert.equal(resolveLegalPresentation("business_brand_asset_confirmation","cs",registry,true).status,
    "canonical_fallback");
});

test("Arabic reviewed presentation carries Arabic display locale for RTL rendering",()=>{
  const canonical=CANONICAL_LEGAL_SURFACES.business_representative_attestation;
  const registry:LegalTranslationRegistry={
    business_representative_attestation:{
      ar:reviewed("ar",canonical.version,{statement:"نص قانوني عربي مُراجع"}),
    },
  };
  const presentation=resolveLegalPresentation("business_representative_attestation","ar",registry,true);
  assert.equal(presentation.status,"approved_translation");
  assert.equal(presentation.displayLocale,"ar");
});

test("production keeps reviewed translations disabled until locale evidence is persisted",()=>{
  assert.equal(TRANSLATED_LEGAL_PRESENTATIONS_ENABLED,false);
  const canonical=CANONICAL_LEGAL_SURFACES.business_representative_attestation;
  const registry:LegalTranslationRegistry={
    business_representative_attestation:{
      cs:reviewed("cs",canonical.version,{statement:"Přezkoumané české právní znění."}),
    },
  };
  const presentation=resolveLegalPresentation(
    "business_representative_attestation","cs",registry,
    TRANSLATED_LEGAL_PRESENTATIONS_ENABLED,
  );
  assert.equal(presentation.status,"canonical_fallback");
  assert.equal(presentation.displayLocale,"en");
  assert.equal(presentation.content,canonical.content);
});

test("representative attestation wording and version live together",()=>{
  assert.ok(ATTESTATION_VERSION.startsWith("business-representative-attestation-"));
  assert.match(ATTESTATION_STATEMENT,/authorised to represent this company/i);
  assert.match(ATTESTATION_STATEMENT,/details above are accurate/i);
});
