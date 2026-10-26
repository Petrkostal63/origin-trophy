import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { companiesMetadata, individualsMetadata, sharedMetadata, SITE } from "../lib/i18n/metadata.ts";
import { companiesNavHref, currentNav, currentNavHref, offersCompanyEntry, readWorld, worldCookie, worldDestination, worldHome, worldPath } from "../lib/world.ts";
import esbuild from "esbuild";
import { pathToFileURL } from "node:url";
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
  // The independent evaluation (2026-10-18): no promise of visibility the board cannot yet keep.
  assert.match(catalogs.cs.hero,/^Někdo bude navždy první\./);
  assert.match(catalogs.en.hero,/^Someone will be first, forever\./);
  assert.match(catalogs.cs.arrivalDesc,/Firmy a jednotlivci/);
});

test("each page names itself to its own world in tabs and link previews, and shared pages name neither",()=>{
  for(const [locale,t] of Object.entries(catalogs)){
    const shared=sharedMetadata(t), companies=companiesMetadata(t), people=individualsMetadata(t);
    assert.equal(shared.title,SITE,`${locale}: a shared page's title is the brand alone`);
    assert.equal(shared.description,t.siteDescription);
    // Every companies' title names the companies, every individuals' title the
    // individuals - whatever the board is called in that language.
    for(const page of [companies,companiesMetadata(t,t.boardDesc),companiesMetadata(t,t.countriesDesc,t.countries),companiesMetadata(t,"#3","Kovárna Novák")]){
      assert.ok(page.title.startsWith(`${SITE} — ${t.businessNav} · `),`${locale}: ${page.title}`);
      assert.ok(!page.title.includes(t.peopleNav),locale);
    }
    assert.ok(people.title.startsWith(`${SITE} — ${t.peopleNav} · `),locale);
    assert.ok(!people.title.includes(t.businessNav),locale);
    assert.equal(companies.description,t.hero);
    assert.equal(people.description,t.peopleHero);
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
  assert.match(read("app/rankings/page.tsx"),/const base=companiesMetadata\(t,t\.boardDesc\);/);
  assert.match(read("app/rankings/promotion/page.tsx"),/generateMetadata/);
  assert.ok(read("app/companies/[slug]/page.tsx").includes("companiesMetadata(t,`${t.position} #${company.rank} · ${t.board}`,company.name)"));
  // The board's own name says companies, not founders, in every catalogue.
  for(const [locale,t] of Object.entries(catalogs))assert.doesNotMatch(t.board,/Gründer-|fondateurs|fundadores|fondatori|oprichters|założycieli|рейтинг засновників|рейтинг основателей|Kurucular|Pendiri Bersponsor/,locale);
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
  assert.ok(header.includes(`<SiteLink href={companiesNavHref(world)} data-nav="/rankings" className="nav-business">{t.businessNav}</SiteLink><SiteLink href="/countries" className="nav-business-view">{t.countries}</SiteLink><SiteLink href="/sectors" className="nav-business-view">{t.sectors}</SiteLink><SiteLink href="/people" className="nav-people">{t.peopleNav}</SiteLink>`));
  assert.equal(catalogs.cs.businessNav,"Firmy");
  assert.equal(catalogs.cs.peopleNav,"Jednotlivci");
  assert.equal(currentNavHref("/"),"/rankings","the companies' home belongs to their board");
  assert.equal(currentNavHref("/rankings"),"/rankings");
  assert.equal(currentNavHref("/countries"),"/countries");
  assert.equal(currentNavHref("/sectors"),"/sectors");
  assert.equal(currentNavHref("/companies/kovarna-novak"),"/rankings");
  assert.equal(currentNavHref("/people"),"/people");
  assert.equal(currentNavHref("/sign-up"),null,"shared pages mark nothing");
  // "page" only for the page itself; the board a page belongs to is "true".
  assert.deepEqual(currentNav("/rankings"),{href:"/rankings",value:"page"});
  assert.deepEqual(currentNav("/people"),{href:"/people",value:"page"});
  assert.deepEqual(currentNav("/"),{href:"/rankings",value:"true"});
  assert.deepEqual(currentNav("/companies/kovarna-novak"),{href:"/rankings",value:"true"});
  assert.deepEqual(currentNav("/rankings/promotion"),{href:"/rankings",value:"true"});
  assert.equal(currentNav("/join"),null);
  const css=read("app/prestige.css");
  for(const rule of [`.site-header nav a[aria-current]`,`body:has(.countries-page) .site-header nav a[href="/countries"]`,`body:has(.people-page) .site-header .nav-people`])
    assert.ok(css.includes(rule),rule);
});

test("the choice of world is one cookie: a year for a world, one visit for just looking",()=>{
  assert.equal(worldCookie("business",true),"ot-world=business; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
  assert.equal(worldCookie("person",false),"ot-world=person; Path=/; Max-Age=31536000; SameSite=Lax");
  assert.equal(worldCookie("browse",false),"ot-world=browse; Path=/; SameSite=Lax");
  // The intro's question writes the same cookie, and marks the page at once.
  const intro=read("components/brand-intro.tsx");
  assert.match(intro,/document\.cookie=worldCookie\(chosen,/);
  assert.match(intro,/document\.documentElement\.dataset\.world=chosen;/);
});

test("a door to a world works as a plain link: the server remembers the choice and sends the visitor on",async()=>{
  assert.equal(worldPath("business","/join"),"/world/business?next=%2Fjoin");
  assert.equal(worldDestination("business","/join"),"/join");
  assert.equal(worldDestination("business","/"),"/");
  assert.equal(worldDestination("person","/people"),"/people");
  assert.equal(worldDestination("business","/rankings"),"/rankings");
  // An individual is never locked out of the companies' world: the header's
  // "Companies" link switches them over (found 2026-10-14).
  assert.equal(companiesNavHref("person"),"/world/business?next=%2Frankings");
  assert.equal(companiesNavHref("business"),"/rankings");
  assert.equal(companiesNavHref(null),"/rankings");
  for(const next of ["/people","https://example.com","//example.com","/join?x",null])assert.equal(worldDestination("business",next),"/",String(next));
  for(const next of ["/","/join","https://example.com",null])assert.equal(worldDestination("person",next),"/people",String(next));
  const built=await esbuild.build({entryPoints:[path.join(root,"app/world/[world]/route.ts")],bundle:true,write:false,format:"esm",platform:"node",target:"es2022",tsconfig:path.join(root,"tsconfig.json")});
  const tmp=path.join(root,`.world-route-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  let GET:(request:Request,context:{params:Promise<{world:string}>})=>Promise<Response>;
  try { ({GET}=await import(pathToFileURL(tmp).href)); } finally { fs.unlinkSync(tmp); }
  const go=(world:string,query="")=>GET(new Request(`https://origin-trophy.example/world/${world}${query}`),{params:Promise.resolve({world})});
  const company=await go("business","?next=%2Fjoin");
  assert.equal(company.status,303);
  assert.equal(company.headers.get("Location"),"/join");
  assert.equal(company.headers.get("Set-Cookie"),worldCookie("business",true));
  assert.equal(company.headers.get("Cache-Control"),"no-store");
  const person=await go("person","?next=https%3A%2F%2Fexample.com");
  assert.equal(person.headers.get("Location"),"/people","never sent elsewhere");
  assert.equal((await go("browse")).status,404,"just looking is chosen in the intro, not by a door");
  assert.equal((await go("admin")).status,404);
  const door=read("components/world-door.tsx");
  assert.ok(door.includes("href={worldPath(world,href)}"));
  assert.doesNotMatch(door,/use client|onClick/,"no script is needed to choose");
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

test("a hero headline balances both its parts, and the companies' is capped beside an Earth that keeps its place",()=>{
  // Aimed at the Earth whenever it is shifted beside copy, so its place and size
  // do not follow the Moon; the copy was measured clear of it in a browser.
  assert.ok(read("lib/sky/scene.ts").includes("framedView(s.moon.direction,s.sun.direction,Math.min(vertical,across),4.6,undefined,shift!==0)"));
  // A line ending in a forced break is never balanced: the second part is a
  // block of its own, not the line after a <br>.
  assert.match(read("app/page.tsx"),/<h1>\{t\.homeTitleA\} <em>\{t\.homeTitleB\}<\/em><\/h1>/);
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
  assert.equal(catalogs.nl.entry,"Oprichtende bedrijven");
  assert.doesNotMatch(catalogs.nl.step1Desc,/vertegenwoordigingsbevoegdheid/);
});

test("the shared action labels address the visitor as each catalogue does",()=>{
  assert.equal(experienceLabels("de").join,"So machen Sie mit");
  assert.equal(experienceLabels("nl").join,"Hoe doet u mee");
  const informal:Record<string,RegExp>={de:/\b(dir|du|dein)\b/i,nl:/\b(jou|je|jouw)\b/i,pt:/\bteu\b/i,uk:/твої/i,ru:/тво[её]/i,id:/mu\b/i,tr:/\bsenin\b/i};
  for(const [locale,pattern] of Object.entries(informal))
    assert.doesNotMatch(experienceLabels(locale as never).invitation,pattern,locale);
});
