import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { locales } from "../lib/i18n/locales.ts";

test("every supported locale has a real not-found message",()=>{
  assert.equal(locales.length,20);
  for(const [locale] of locales){
    const copy=catalogs[locale];
    assert.ok(copy.notFoundTitle.trim().length>4,locale+"/notFoundTitle");
    assert.ok(copy.notFoundDesc.trim().length>12,locale+"/notFoundDesc");
  }
});

test("the app owns its localized 404 instead of falling through to Next defaults",()=>{
  const source=readFileSync("app/not-found.tsx","utf8");
  assert.match(source,/getLanguage/);
  assert.match(source,/t\.notFoundTitle/);
  assert.match(source,/t\.notFoundDesc/);
  assert.match(source,/SiteLink/);
  assert.match(source,/href="\/"|href='\/'/);
  assert.doesNotMatch(source,/Page not found|This page could not be found/i);
});

test("Czech 404 does not fall back to English",()=>{
  assert.equal(catalogs.cs.notFoundTitle,"Tahle stránka tu není.");
  assert.notEqual(catalogs.cs.notFoundTitle,catalogs.en.notFoundTitle);
});
