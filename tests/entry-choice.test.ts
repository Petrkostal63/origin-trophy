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
const czechChoice={title:cs.chooseTitle,business:cs.chooseBusiness,businessDesc:cs.chooseBusinessDesc,
  person:cs.choosePerson,personDesc:cs.choosePersonDesc,later:cs.chooseLater};

test("a first-time visitor is asked: company, individual, or just looking",async()=>{
  const markup=await render(czechChoice);
  assert.match(markup,/role="dialog"/);
  assert.match(markup,/aria-modal="true"/);
  assert.match(markup,/aria-labelledby="intro-choice-title"/);
  assert.match(markup,/<h2 id="intro-choice-title" tabindex="-1">Kam patříš\?<\/h2>/);
  for(const label of [cs.chooseBusiness,cs.chooseBusinessDesc,cs.choosePerson,cs.choosePersonDesc,cs.chooseLater])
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
  const {worldCookie}=await load();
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
