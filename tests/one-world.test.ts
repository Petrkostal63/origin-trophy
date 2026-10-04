import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { companiesMetadata, individualsMetadata, sharedMetadata, SITE } from "../lib/i18n/metadata.ts";
import { currentNavHref, offersCompanyEntry, readWorld, worldHome } from "../lib/world.ts";
import { experienceLabels } from "../lib/i18n/experience.ts";
import { sentences } from "../lib/sentences.ts";

/**
 * One world, one podium - and two audiences that never blur: the homepage is
 * the companies' home and says so, the individuals' page is theirs, shared
 * pages name neither, and the navigation names each board by whom it ranks.
 * The founder (2026-10-04): a company must never land somewhere that suddenly
 * speaks to an individual, and the other way round.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=(file:string)=>fs.readFileSync(path.join(root,file),"utf8");
/** Words that name companies, in the languages a reviewer reads. */
const COMPANY=/compan|firm|unternehmen|entreprise|empresa|azienda|bedrij|компан|şirket|perusahaan|doanh nghiệp|企業|企业|기업|الشرك|कंपन|কোম্পান/i;

test("the companies' home and the individuals' page never share a headline, in any language",()=>{
  for(const [locale,t] of Object.entries(catalogs)){
    assert.notEqual(`${t.titleA} ${t.titleB}`,`${t.peopleTitleA} ${t.peopleTitleB}`,locale);
    for(const key of ["titleA","titleB","peopleTitleA","peopleTitleB","hero","ambition","businessNav","siteDescription","arrivalDesc","iAmCompany"] as const){
      assert.ok(t[key]?.trim(),`${locale}.${key}`);
      assert.doesNotMatch(t[key],/[!¡！]/,`${locale}.${key}`);
    }
  }
  assert.equal(catalogs.cs.titleA,"Tvoje firma na");
  assert.equal(catalogs.cs.peopleTitleA,"Tvoje místo na");
  assert.match(catalogs.cs.hero,/^Svět si tvé firmy všimne\./);
  assert.match(catalogs.en.hero,/^The world will notice your company\./);
  assert.match(catalogs.cs.arrivalDesc,/Firmy a jednotlivci/);
});

test("each page names itself to its own world in tabs and link previews, and shared pages name neither",()=>{
  for(const [locale,t] of Object.entries(catalogs)){
    const shared=sharedMetadata(t), companies=companiesMetadata(t), people=individualsMetadata(t);
    assert.equal(shared.title,SITE,`${locale}: a shared page's title is the brand alone`);
    assert.equal(shared.description,t.siteDescription);
    assert.equal(companies.title,`${SITE} — ${t.board}`);
    assert.equal(companies.description,t.hero);
    assert.equal(people.title,`${SITE} — ${t.peopleBoard}`);
    assert.equal(people.description,t.peopleHero);
    assert.notEqual(people.title,companies.title,locale);
  }
  // The individuals' preview never names the companies' board or lede.
  // Its title names no company in any language; its lede may only say that
  // the board is kept apart from the companies'.
  for(const [locale,t] of Object.entries(catalogs)){
    const people=individualsMetadata(t);
    assert.ok(!people.title.includes(t.board),locale);
    assert.ok(!people.description.includes(t.hero),locale);
    assert.doesNotMatch(people.title,COMPANY,locale);
  }
  // Each page uses its own builder.
  assert.match(read("app/layout.tsx"),/\.\.\.sharedMetadata\(t\)/);
  assert.match(read("app/page.tsx"),/return companiesMetadata\(t\);/);
  assert.match(read("app/people/page.tsx"),/return individualsMetadata\(t\);/);
  assert.match(read("app/rankings/page.tsx"),/return companiesMetadata\(t,t\.boardDesc\);/);
});

test("each visitor's home is their own world's, and an individual is not offered the companies' way in",()=>{
  assert.equal(readWorld("business"),"business");
  assert.equal(readWorld("person"),"person");
  assert.equal(readWorld("browse"),"browse");
  assert.equal(readWorld("anything"),null);
  assert.equal(readWorld(undefined),null);
  assert.equal(worldHome("person"),"/people");
  for(const world of ["business","browse",null] as const)assert.equal(worldHome(world),"/");
  assert.equal(offersCompanyEntry("person"),false);
  for(const world of ["business","browse",null] as const)assert.equal(offersCompanyEntry(world),true);
  const header=read("components/site-header.tsx");
  assert.match(header,/const home=worldHome\(world\), entry=offersCompanyEntry\(world\);/);
  assert.ok(header.includes(`<SiteLink href={home} className="brand"`));
  assert.equal(header.match(/\{entry&&<SiteLink href="\/join"/g)?.length,2,"both copies of the gold way in follow the world");
  // A returning individual is sent to their own home, never shown the companies'.
  assert.match(read("app/page.tsx"),/if\(world==="person"\)redirect\("\/people"\);/);
});

test("the navigation names both boards by whom they rank and marks the page's board, for sight and for screen readers",()=>{
  const header=read("components/site-header.tsx");
  assert.ok(header.includes(`<SiteLink href="/rankings" className="nav-business">{t.businessNav}</SiteLink><SiteLink href="/countries" className="nav-business-view">{t.countries}</SiteLink><SiteLink href="/sectors" className="nav-business-view">{t.sectors}</SiteLink><SiteLink href="/people" className="nav-people">{t.peopleNav}</SiteLink>`));
  assert.equal(catalogs.cs.businessNav,"Firmy");
  assert.equal(catalogs.cs.peopleNav,"Jednotlivci");
  assert.equal(currentNavHref("/"),"/rankings","the companies' home belongs to their board");
  assert.equal(currentNavHref("/rankings"),"/rankings");
  assert.equal(currentNavHref("/countries"),"/countries");
  assert.equal(currentNavHref("/sectors"),"/sectors");
  assert.equal(currentNavHref("/companies/kovarna-novak"),"/rankings");
  assert.equal(currentNavHref("/people"),"/people");
  assert.equal(currentNavHref("/sign-up"),null,"shared pages mark nothing");
  const css=read("app/prestige.css");
  for(const rule of [`.site-header nav a[aria-current="page"]`,`body:has(.countries-page) .site-header nav a[href="/countries"]`,`body:has(.people-page) .site-header .nav-people`])
    assert.ok(css.includes(rule),rule);
});

test("a choice of world is remembered however it is made, and the page follows it at once",()=>{
  const intro=read("components/brand-intro.tsx");
  const choose=intro.slice(intro.indexOf("const choose=(chosen:World)=>{"),intro.indexOf("const choose=(chosen:World)=>{")+600);
  assert.match(choose,/document\.cookie=worldCookie\(chosen,/);
  assert.match(choose,/document\.documentElement\.dataset\.world=chosen;/);
  const door=read("components/world-door.tsx");
  assert.match(door,/document\.cookie=worldCookie\(world,/);
  assert.match(door,/document\.documentElement\.dataset\.world=world;/);
  const home=read("app/page.tsx");
  assert.match(home,/<WorldDoor world="business" href="\/join"/);
  assert.match(home,/<WorldDoor world="person" href="\/people"/);
  assert.match(read("app/people/page.tsx"),/<WorldDoor world="business" href="\/" className="people-switch">\{t\.iAmCompany\}/,"anyone here for a company finds the way to their home");
  assert.ok(read("app/prestige.css").includes(`html[data-world="business"] .world-choice { display:none; }`));
});

test("the motto is one world, one podium, and on a narrow phone breaks only between its sentences",()=>{
  assert.equal(catalogs.en.ambition,"ONE WORLD. ONE PODIUM.");
  assert.equal(catalogs.cs.ambition,"JEDEN SVĚT. JEDNO PÓDIUM.");
  for(const [locale,t] of Object.entries(catalogs)){
    assert.doesNotMatch(t.ambition,/FEW|PÁR|WENIGE|QUELQUES|POCOS|POUCOS|POCHI|NIELICZNI|КІЛЬКА|НЕСКОЛЬКО/i,`${locale}: no longer "a few names"`);
    assert.equal(sentences(t.ambition).join(" "),t.ambition,`${locale}: nothing lost or added`);
  }
  // Vietnamese ran 13px past a 320px screen on one line.
  assert.deepEqual(sentences(catalogs.vi.ambition),["MỘT THẾ GIỚI.","MỘT BỤC VINH QUANG."]);
  assert.deepEqual(sentences(catalogs.hi.ambition),["एक दुनिया।","एक मंच।"]);
  assert.deepEqual(sentences(catalogs.ja.ambition),[catalogs.ja.ambition],"a line without spaces stays whole");
  assert.match(read("components/site-footer.tsx"),/sentences\(t\.ambition\)\.map/);
  const css=read("app/prestige.css");
  assert.ok(css.includes(".footer-wordmark,.footer-motto>span { white-space:nowrap; }"));
  assert.ok(css.includes("@media (min-width:601px) { footer { flex-wrap:wrap; align-items:center; } }"),"the phone's column does not wrap");
});

test("a hero headline balances both its parts, and the companies' stays clear of the Earth",()=>{
  // A line ending in a forced break is never balanced: the second part is a
  // block of its own, not the line after a <br>.
  assert.match(read("app/page.tsx"),/<h1>\{t\.titleA\} <em>\{t\.titleB\}<\/em><\/h1>/);
  assert.match(read("app/people/page.tsx"),/<h1>\{t\.peopleTitleA\} <em>\{t\.peopleTitleB\}<\/em><\/h1>/);
  const css=read("app/prestige.css");
  for(const rule of [".hero-content h1 em { display:block; }",
    ".prestige-home .hero-stage h1 { font-size:clamp(3.2rem,4.9vw,4.8rem); max-width:44vw; }",
    ".prestige-home .hero-stage h1 em { max-width:40vw; }",
    ".prestige-home .hero-content .lede { max-width:min(480px,38vw); }"])
    assert.ok(css.includes(rule),rule);
});

test("Vietnamese headlines and names keep their stacked marks on the letter",()=>{
  const css=read("app/prestige.css");
  assert.ok(css.includes(`:root { --font-vietnamese:Cambria,"Times New Roman","Noto Serif",serif; }`),"Georgia is not in the stack");
  assert.ok(css.includes(`html[lang="vi"] { --font-display:var(--font-vietnamese); }`));
  assert.match(css,/\[data-face="vietnamese"\][^{]*\{ font-family:var\(--font-vietnamese\); \}/);
});

test("no long word pushes a phone's narrow column past the screen",()=>{
  const css=read("app/prestige.css");
  assert.ok(css.includes("@media (max-width:600px) { .founding-offer h2 { hyphens:auto; overflow-wrap:anywhere; } }"));
  assert.ok(css.includes(".process-list li { grid-template-columns:45px minmax(0,1fr); }"));
  // Dutch drafts said these in single 19- and 30-letter words.
  assert.equal(catalogs.nl.entry,"Deelname als oprichter");
  assert.doesNotMatch(catalogs.nl.step1Desc,/vertegenwoordigingsbevoegdheid/);
});

test("the shared action labels address the visitor as each catalogue does",()=>{
  assert.equal(experienceLabels("de").join,"So machen Sie mit");
  assert.equal(experienceLabels("nl").join,"Hoe doet u mee");
  const informal:Record<string,RegExp>={de:/\b(dir|du|dein)\b/i,nl:/\b(jou|je|jouw)\b/i,pt:/\bteu\b/i,uk:/твої/i,ru:/тво[её]/i,id:/mu\b/i,tr:/\bsenin\b/i};
  for(const [locale,pattern] of Object.entries(informal))
    assert.doesNotMatch(experienceLabels(locale as never).invitation,pattern,locale);
});
