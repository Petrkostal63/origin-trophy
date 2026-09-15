import test from "node:test";
import assert from "node:assert/strict";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { en } from "../lib/i18n/en.ts";
import { chooseLocale, locales, isLocale } from "../lib/i18n/locales.ts";
import { parseCatalog } from "../lib/i18n/parse.ts";

test("all 20 language catalogs cover every public UI and draft-policy message",()=>{
  assert.equal(locales.length,20);
  const expected=Object.keys(en).sort();
  for(const [locale] of locales){
    assert.deepEqual(Object.keys(catalogs[locale]).sort(),expected,locale);
    for(const key of expected as (keyof typeof en)[]){
      const value=catalogs[locale][key];
      assert.ok(value.trim().length>0,locale+"/"+key);
      assert.ok(!/[\uFFFD]/.test(value),locale+"/"+key);
    }
    for(const key of ["disclosure","closedDesc","prices","verificationText","refundsText"] as const){
      assert.ok(catalogs[locale][key].length>10,locale+"/"+key);
      if(locale!=="en")assert.notEqual(catalogs[locale][key],en[key],locale+"/"+key);
    }
    assert.ok(new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"}).format(25));
  }
});
test("explicit preference wins; negotiation respects supported regions, quality and invalid input",()=>{
  assert.equal(chooseLocale("cs","de-DE"),"cs");
  assert.equal(chooseLocale(undefined,"fr-CA,cs;q=0.8"),"fr");
  assert.equal(chooseLocale(undefined,"xx,pt-BR;q=0.7,de;q=0.9"),"de");
  assert.equal(chooseLocale("invalid","ar-SA"),"ar");
  assert.equal(chooseLocale(undefined,"cs;q=0,en;q=1"),"en");
  assert.equal(chooseLocale(undefined,"ja;q=nope,ko;q=0.8"),"ko");
  assert.equal(chooseLocale(undefined,"xx"),"en");
  assert.equal(isLocale("<script>"),false);
  assert.throws(()=>parseCatalog("bad","language: Test"));
  assert.throws(()=>parseCatalog("bad","language: Test\nlanguage: Duplicate"));
});
