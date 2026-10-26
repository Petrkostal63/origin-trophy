import { test } from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { fallbackCopy } from "../lib/i18n/fallback-pages.ts";

test("the not-found and error pages have their words in every site language, English for anything else",()=>{
  const english=fallbackCopy("en");
  for(const [code] of locales) {
    const copy=fallbackCopy(code);
    for(const [key,value] of Object.entries(copy))assert.ok(value.trim().length>0,`${code}.${key}`);
    if(code!=="en")assert.notEqual(copy.notFoundTitle,english.notFoundTitle,`${code} is translated`);
  }
  assert.equal(fallbackCopy("xx"),english);
  assert.equal(fallbackCopy(undefined),english);
});
