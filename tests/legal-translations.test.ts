import { test } from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { LEGAL_TRANSLATIONS } from "../lib/legal/translations/index.ts";
import { CS_TERMS } from "../lib/legal/translations/cs-terms.ts";
import { legalTranslation, termsTranslation } from "../lib/legal/translated.ts";
import { PRIVACY_EN, OPERATOR } from "../lib/legal/privacy.ts";
import { POLICY_SLUGS, policySource } from "../lib/legal/policies.ts";
import { BUSINESS_PARTICIPATION_TERMS } from "../lib/business/participation-terms.ts";

/**
 * The legal translations follow their English source line for line: the same
 * headings, list items and table rows, and the operator's details unchanged.
 * A translation that drops or adds a clause fails here.
 */
function shape(source:string) {
  const lines=source.trim().split("\n");
  return {
    h1:lines.filter(line=>line.startsWith("# ")).length,
    h2:lines.filter(line=>line.startsWith("## ")).length,
    items:lines.filter(line=>line.startsWith("- ")).length,
    rows:lines.filter(line=>line.startsWith("|")).map(line=>line.split("|").length),
    paragraphs:source.trim().split(/\n\s*\n/).length,
  };
}
const others=locales.map(([code])=>code).filter(code=>code!=="en"&&code!=="cs");

test("every language other than Czech and English has the legal documents",()=>{
  for(const locale of others)assert.ok(LEGAL_TRANSLATIONS[locale as keyof typeof LEGAL_TRANSLATIONS],`${locale} missing`);
  assert.equal(legalTranslation("en"),null,"English reads the original");
  assert.equal(legalTranslation("cs"),null,"Czech reads the original privacy policy and policies");
  assert.equal(termsTranslation("cs"),CS_TERMS,"Czech reads a translation of the English-only terms");
  assert.equal(termsTranslation("en"),null);
});

for(const locale of others) test(`${locale}: the legal documents follow the source line for line`,()=>{
  const t=LEGAL_TRANSLATIONS[locale as keyof typeof LEGAL_TRANSLATIONS];
  if(!t)return assert.fail(`${locale} missing`);
  for(const text of [t.notice,t.termsNotice,t.original])assert.ok(text.trim().length>0);
  const documents:[string,string,string][]=[["privacy",t.privacy,PRIVACY_EN],
    ...POLICY_SLUGS.map(slug=>[slug,t.policies[slug],policySource(slug,"en").source] as [string,string,string])];
  for(const [name,translated,source] of documents) {
    assert.deepEqual(shape(translated),shape(source),`${locale} ${name} structure`);
    for(const fact of [OPERATOR.id,OPERATOR.email])
      if(source.includes(fact))assert.ok(translated.includes(fact),`${locale} ${name} lost ${fact}`);
  }
});

for(const [locale,terms] of [...others.map(code=>[code,LEGAL_TRANSLATIONS[code as keyof typeof LEGAL_TRANSLATIONS]?.terms] as const),["cs",CS_TERMS.terms] as const])
  test(`${locale}: the participation terms keep every section and point`,()=>{
    if(!terms)return assert.fail(`${locale} missing`);
    const english=BUSINESS_PARTICIPATION_TERMS;
    assert.equal(terms.sections.length,english.sections.length);
    terms.sections.forEach((section,index)=>assert.equal(section.points.length,english.sections[index].points.length,`${locale} section ${index+1}`));
    assert.equal(terms.outsidePoints.length,english.outsidePoints.length);
  });
