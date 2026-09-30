import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { legalUi } from "../lib/i18n/legal-ui.ts";
import {
  APPROVED_LEGAL_TRANSLATIONS,
  CANONICAL_LEGAL_SURFACES,
  legalPresentation,
} from "../lib/i18n/legal-presentations.ts";
import {
  ATTESTATION_STATEMENT, ATTESTATION_VERSION,
} from "../lib/business/representative-attestation.ts";
import {
  BUSINESS_PARTICIPATION_TERMS,
  BUSINESS_PARTICIPATION_TERMS_STATEMENT,
  BUSINESS_PARTICIPATION_TERMS_VERSION,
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

test("representative attestation wording and version now live together",()=>{
  assert.ok(ATTESTATION_VERSION.startsWith("business-representative-attestation-"));
  assert.match(ATTESTATION_STATEMENT,/authorised to represent this company/i);
  assert.match(ATTESTATION_STATEMENT,/details above are accurate/i);
});

test("canonical-English fallback notice exists in every supported locale",()=>{
  for(const [locale] of locales){
    const notice=legalUi[locale].canonicalEnglishNotice;
    assert.ok(notice.trim().length>30,locale);
    assert.ok(!notice.includes("\uFFFD"),locale);
    if(locale!=="en")assert.notEqual(notice,legalUi.en.canonicalEnglishNotice,locale);
  }
});
