import test from "node:test";
import assert from "node:assert/strict";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { locales } from "../lib/i18n/locales.ts";

test("Business Ranking navigation never claims to contain every approved Business profile",()=>{
  assert.equal(locales.length,20);
  for(const [locale] of locales){
    const copy=catalogs[locale];
    assert.match(copy.all,/Business Ranking/,locale+"/all");
    assert.match(copy.companyCount,/Business/,locale+"/companyCount");
  }

  assert.equal(catalogs.en.all,"View full Business Ranking");
  assert.equal(catalogs.en.companyCount,"Ranked Business profiles");
  assert.doesNotMatch(catalogs.en.all,/all companies/i);
  assert.doesNotMatch(catalogs.en.companyCount,/^companies$/i);
});

test("the Czech ranking count names ranked Business profiles, not every profile",()=>{
  assert.equal(catalogs.cs.all,"Celý Business Ranking");
  assert.equal(catalogs.cs.companyCount,"Business profily v rankingu");
});
