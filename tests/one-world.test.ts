import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { catalogs } from "../lib/i18n/catalogs.ts";

/**
 * One world, one podium - and two audiences that never blur: the homepage is
 * the companies' home and says so, the individuals' page is theirs, and the
 * navigation names each board by whom it ranks. The founder (2026-10-04): a
 * company must never land somewhere that suddenly speaks to an individual.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=(file:string)=>fs.readFileSync(path.join(root,file),"utf8");

test("the companies' home and the individuals' page never share a headline, in any language",()=>{
  for(const [locale,t] of Object.entries(catalogs)){
    assert.notEqual(`${t.titleA} ${t.titleB}`,`${t.peopleTitleA} ${t.peopleTitleB}`,locale);
    for(const key of ["titleA","titleB","peopleTitleA","peopleTitleB","hero","ambition","businessNav"] as const){
      assert.ok(t[key]?.trim(),`${locale}.${key}`);
      assert.doesNotMatch(t[key],/[!¡！]/,`${locale}.${key}`);
    }
  }
  assert.equal(catalogs.cs.titleA,"Tvoje firma na");
  assert.equal(catalogs.cs.peopleTitleA,"Tvoje místo na");
  assert.match(catalogs.cs.hero,/^Svět si tvé firmy všimne\./);
  assert.match(catalogs.en.hero,/^The world will notice your company\./);
});

test("each page uses its own title, and the home names itself the companies' before anything else",()=>{
  const home=read("app/page.tsx"), people=read("app/people/page.tsx");
  assert.ok(home.includes("<h1>{t.titleA}<br/><em>{t.titleB}</em></h1>"));
  assert.ok(people.includes("<h1>{t.peopleTitleA}<br/><em>{t.peopleTitleB}</em></h1>"));
  assert.doesNotMatch(people,/\{t\.titleA\}|\{t\.titleB\}/,"the individuals' page never borrows the companies' headline");
  assert.ok(home.includes(`<p className="eyebrow">{t.businessNav.toLocaleUpperCase(locale)} · {t.chapter}</p>`));
});

test("the navigation names both boards by whom they rank",()=>{
  const header=read("components/site-header.tsx");
  assert.ok(header.includes(`<SiteLink href="/rankings">{t.businessNav}</SiteLink><SiteLink href="/people">{t.peopleNav}</SiteLink>`));
  assert.equal(catalogs.cs.businessNav,"Firmy");
  assert.equal(catalogs.cs.peopleNav,"Jednotlivci");
});

test("the motto is one world, one podium",()=>{
  assert.equal(catalogs.en.ambition,"ONE WORLD. ONE PODIUM.");
  assert.equal(catalogs.cs.ambition,"JEDEN SVĚT. JEDNO PÓDIUM.");
  for(const [locale,t] of Object.entries(catalogs))
    assert.doesNotMatch(t.ambition,/FEW|PÁR|WENIGE|QUELQUES|POCOS|POUCOS|POCHI|NIELICZNI|КІЛЬКА|НЕСКОЛЬКО/i,`${locale}: no longer "a few names"`);
});
