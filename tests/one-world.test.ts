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

test("the navigation names both boards by whom they rank, keeps the companies' views together, and leads each visitor home",()=>{
  const header=read("components/site-header.tsx");
  assert.ok(header.includes(`<SiteLink href="/rankings" className="nav-business">{t.businessNav}</SiteLink><SiteLink href="/countries" className="nav-business-view">{t.countries}</SiteLink><SiteLink href="/sectors" className="nav-business-view">{t.sectors}</SiteLink><SiteLink href="/people" className="nav-people">{t.peopleNav}</SiteLink>`));
  assert.equal(catalogs.cs.businessNav,"Firmy");
  assert.equal(catalogs.cs.peopleNav,"Jednotlivci");
  // An individual's logo leads to the individuals' page.
  assert.match(header,/const home=jar\.get\("ot-world"\)\?\.value==="person"\?"\/people":"\/";/);
  assert.ok(header.includes(`<SiteLink href={home} className="brand"`));
  // The gold join button, which leads to the companies' entry, stays off the
  // individuals' page; the visitor's world is marked.
  const css=read("app/prestige.css");
  assert.ok(css.includes(`body:has(.people-page) .site-header a.nav-cta[href="/join"] { display:none; }`));
  assert.ok(css.includes(`body:has(.people-page) .site-header .nav-people { color:var(--gold); }`)||css.includes(`body:has(.people-page) .site-header .nav-people`));
});

test("a company that answers the question is not asked again on the same screen",()=>{
  const intro=read("components/brand-intro.tsx");
  assert.match(intro,/document\.cookie=worldCookie\(chosen,[^)]*\);\s*\/\/[^\n]*\n[^\n]*\n\s*document\.documentElement\.dataset\.world=chosen;/);
  assert.ok(read("app/prestige.css").includes(`html[data-world="business"] .world-choice { display:none; }`));
});

test("each page tells link previews who it is for, and the default speaks to both",()=>{
  assert.match(read("app/layout.tsx"),/description:t\.siteDescription/);
  assert.match(read("app/page.tsx"),/return \{title:"Origin Trophy — "\+t\.board,description:t\.hero\};/);
  assert.match(read("app/people/page.tsx"),/return \{title:"Origin Trophy — "\+t\.peopleBoard,description:t\.peopleHero\};/);
  assert.match(read("app/page.tsx"),/disclosure:t\.arrivalDesc/,"the arrival, before the question, speaks to both");
  for(const [locale,t] of Object.entries(catalogs))
    for(const key of ["siteDescription","arrivalDesc"] as const){
      assert.ok(t[key]?.trim(),`${locale}.${key}`);
      assert.doesNotMatch(t[key],/[!¡！]/,`${locale}.${key}`);
    }
  assert.match(catalogs.cs.siteDescription,/firem a jednotlivců/);
  assert.match(catalogs.cs.arrivalDesc,/Firmy a jednotlivci/);
});

test("the shared action labels address the visitor as each catalogue does",async()=>{
  const {experienceLabels}=await import("../lib/i18n/experience.ts");
  assert.equal(experienceLabels("de").join,"So machen Sie mit");
  assert.equal(experienceLabels("nl").join,"Hoe doet u mee");
  const informal:Record<string,RegExp>={de:/\b(dir|du|dein)\b/i,nl:/\b(jou|je|jouw)\b/i,pt:/\bteu\b/i,uk:/твої/i,ru:/тво[её]/i,id:/mu\b/i,tr:/\bsenin\b/i};
  for(const [locale,pattern] of Object.entries(informal))
    assert.doesNotMatch(experienceLabels(locale as never).invitation,pattern,locale);
});

test("the motto is one world, one podium",()=>{
  assert.equal(catalogs.en.ambition,"ONE WORLD. ONE PODIUM.");
  assert.equal(catalogs.cs.ambition,"JEDEN SVĚT. JEDNO PÓDIUM.");
  for(const [locale,t] of Object.entries(catalogs))
    assert.doesNotMatch(t.ambition,/FEW|PÁR|WENIGE|QUELQUES|POCOS|POUCOS|POCHI|NIELICZNI|КІЛЬКА|НЕСКОЛЬКО/i,`${locale}: no longer "a few names"`);
});
