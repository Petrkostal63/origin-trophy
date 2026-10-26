import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { PAGE_CHECKS } from "../lib/i18n/page-checks.ts";

/**
 * The founder's entry decision of 2026-09-23: after the intro, a first-time
 * visitor chooses whether they are here as a company or as an individual.
 * Pinned here: the question is only asked when there is no answer yet, it
 * offers both worlds and a way out, it is a real dialog, and the answer is
 * remembered the way the component says it is.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function load() {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/brand-intro.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.entry-choice-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return await import(pathToFileURL(tmp).href); }
  finally { fs.unlinkSync(tmp); }
}

async function render(choice?:Record<string,string>) {
  const {BrandIntro}=await load();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  return renderToStaticMarkup(React.createElement(BrandIntro,{skip:"Skip intro",replay:"Replay",choice}));
}

const cs=catalogs.cs;
const czechChoice={title:cs.chooseTitle,business:cs.chooseBusiness,businessDesc:cs.chooseBusinessDescBare,
  person:cs.choosePerson,personDesc:cs.choosePersonDesc,later:cs.chooseLater};

test("a first-time visitor is asked: company, individual, or just looking",async()=>{
  const markup=await render(czechChoice);
  assert.match(markup,/role="dialog"/);
  assert.match(markup,/aria-modal="true"/);
  assert.match(markup,/aria-labelledby="intro-choice-title"/);
  assert.match(markup,/<h2 id="intro-choice-title" tabindex="-1">Kam patříš\?<\/h2>/);
  for(const label of [cs.chooseBusiness,cs.chooseBusinessDescBare,cs.choosePerson,cs.choosePersonDesc,cs.chooseLater])
    assert.ok(markup.includes(label),label);
  assert.equal(markup.match(/<button type="button"/g)?.length,4,"company, individual, just looking, replay");
  // The question replaces the skip button: there is no way past it but an answer.
  assert.doesNotMatch(markup,/intro-skip/);
});

test("the vision waits for an answer: the question comes first",async()=>{
  const {BrandIntro}=await load();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  const markup=renderToStaticMarkup(React.createElement(BrandIntro,{skip:"Skip intro",replay:"Replay",choice:czechChoice,
    vision:{locale:"cs",country:"Česko",businessTaken:false,copy:{imagine:cs.visionImagine,people:cs.visionPeople,
      one:cs.visionOne,free:cs.visionFree,taken:cs.visionTaken,win:cs.visionWin,you:cs.visionYou,cta:cs.discover,
      proceed:cs.visionContinue}}}));
  assert.ok(markup.includes(cs.chooseTitle));
  assert.ok(!markup.includes(cs.visionImagine),"no vision before the visitor has chosen a world");
});

test("a visitor who has answered sees only the intro, with its skip button",async()=>{
  const markup=await render(undefined);
  assert.doesNotMatch(markup,/role="dialog"|intro-choice/);
  assert.match(markup,/class="intro-skip"/);
  for(const label of [cs.chooseTitle,cs.chooseBusiness,cs.choosePerson])assert.ok(!markup.includes(label),label);
});

test("the answer is remembered for a year, and just looking only for the visit",async()=>{
  // The cookie now lives with the other world helpers (lib/world.ts).
  const {worldCookie}=await import("../lib/world.ts");
  assert.equal(worldCookie("business",true),"ot-world=business; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
  assert.equal(worldCookie("person",false),"ot-world=person; Path=/; Max-Age=31536000; SameSite=Lax");
  assert.equal(worldCookie("browse",true),"ot-world=browse; Path=/; SameSite=Lax; Secure");
});

test("every language has the question and the individuals' page",()=>{
  for(const [locale,catalog] of Object.entries(catalogs))
    for(const key of ["chooseTitle","chooseBusiness","choosePerson","chooseLater","peopleNav","peopleBoard",
      "peopleEmpty","peopleEmptyDesc","peopleOpening","peopleCta","peopleDisclosure"] as const)
      assert.ok(catalog[key].trim().length>0,`${locale}/${key}`);
  // Individuals get their own disclosure: a person's position is not their worth.
  assert.notEqual(catalogs.en.peopleDisclosure,catalogs.en.disclosure);
  assert.match(catalogs.en.peopleDisclosure,/not a person’s worth, talent or popularity/);
  assert.doesNotMatch(catalogs.en.peopleDisclosure,/company/i);
  assert.ok(PAGE_CHECKS.some(([route,key])=>route==="/people"&&key==="peopleBoard"));
});

test("the cinematic arrival is available for returning visitors and preserves a no-JavaScript exit",async()=>{
  const {BrandIntro}=await load();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  const arrival={locale:"cs",imagine:cs.visionImagine,people:cs.visionPeople,one:cs.visionOne,
    invitation:"Toto místo může být tvoje.",proceed:cs.visionContinue,skip:cs.skip,
    pause:"Pozastavit pohyb",resume:"Spustit pohyb",disclosure:cs.boardDesc,sound:"Zvuky",unavailable:"Nedostupné"};
  const markup=renderToStaticMarkup(React.createElement(BrandIntro,{skip:cs.skip,replay:cs.replay,arrival}));
  assert.match(markup,/role="dialog" aria-modal="true" aria-labelledby="arrival-title"/);
  assert.match(markup,/arrival-sequence arrival-birth/);
  assert.match(markup,/<noscript><style>/);
  assert.match(markup,/population.un.org\/wpp/);
  assert.match(markup,/aria-pressed="false"/);
  assert.ok(markup.includes(cs.skip));assert.ok(markup.includes(cs.replay));
  assert.ok(!markup.includes(cs.visionFree));assert.ok(!markup.includes(cs.chooseTitle));
  assert.doesNotMatch(markup,/<canvas|<audio|<iframe/);
});

const czechArrival={locale:"cs",imagine:cs.visionImagine,people:cs.visionPeople,one:cs.visionOne,
  invitation:"Toto místo může být tvoje.",proceed:cs.visionContinue,skip:cs.skip,
  pause:"Pozastavit pohyb",resume:"Spustit pohyb",disclosure:cs.boardDesc,sound:"Zvuky",unavailable:"Nedostupné"};

test("a first-time visitor answers where the arrival lands, not on a page of its own after it",async()=>{
  const {BrandIntro}=await load();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  const markup=renderToStaticMarkup(React.createElement(BrandIntro,{skip:cs.skip,replay:cs.replay,arrival:czechArrival,choice:czechChoice}));
  assert.match(markup,/class="arrival-sequence arrival-birth[^"]*arrival-asking"/);
  assert.match(markup,/<h3 id="intro-choice-title" class="arrival-choice-title" tabindex="-1">Kam patříš\?<\/h3>/);
  for(const label of [cs.chooseBusiness,cs.chooseBusinessDescBare,cs.choosePerson,cs.choosePersonDesc,cs.chooseLater])
    assert.ok(markup.includes(label),label);
  // The answer replaces "continue": the only ways on are an answer or "just looking".
  assert.ok(!markup.includes(cs.visionContinue),"no way past the question but an answer");
  // Until the arrival lands, the question is in the page but hidden and inert.
  assert.match(markup,/class="arrival-reveal" aria-hidden="true" inert=""/);
  // And it is asked once: not again on the old page of its own.
  assert.doesNotMatch(markup,/intro-choice-options|intro-choice-later/);
  // Skipping is still there before it lands; it goes to the question.
  assert.ok(markup.includes(cs.skip));
});

test("a returning visitor's arrival still ends in a plain way on, with no question",async()=>{
  const {BrandIntro}=await load();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  const markup=renderToStaticMarkup(React.createElement(BrandIntro,{skip:cs.skip,replay:cs.replay,arrival:czechArrival}));
  assert.ok(markup.includes(cs.visionContinue));
  assert.doesNotMatch(markup,/arrival-asking|arrival-choice/);
});

test("the homepage keeps the fork for everyone who has not chosen to be here as a company, in the question's own words",()=>{
  const page=fs.readFileSync(path.join(root,"app/page.tsx"),"utf8");
  assert.ok(page.includes('{world!=="business"&&<section className="world-choice"'),"a company is not asked again on its own home");
  const section=/<section className="world-choice"[\s\S]*?<\/section>/.exec(page)?.[0]??"";
  assert.ok(section,"the section is on the page");
  for(const key of ["chooseTitle","chooseBusiness","choosePerson"])
    assert.ok(section.includes(`{t.${key}}`),key);
  // the door descriptions come from entryDoorCopy, which hides prices until payments open
  assert.ok(section.includes("{doors.businessDesc}")&&section.includes("{doors.personDesc}"));
  assert.match(section,/href="\/join"/,"the companies' way in");
  assert.match(section,/href="\/people"/,"the individuals' own board");
  // Directly under the hero's one line: the two doors come first, then the
  // Founding Ten offer, then the board (founder decision 2026-10-26, market
  // assessment section 11).
  assert.ok(page.indexOf('className="preseason-hero"')<page.indexOf('className="world-choice"'));
  assert.ok(page.indexOf('className="world-choice"')<page.indexOf('className="founding-offer"'));
  assert.ok(page.indexOf('className="founding-offer"')<page.indexOf('className="ranking-section"'));
});
