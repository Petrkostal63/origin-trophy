import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { firstPlaceTaken, regionName, visitorCountryCode } from "../lib/i18n/visitor-country.ts";

/**
 * The first-visit vision the founder asked for: out of everyone on Earth, only
 * one is first - picture it being you. A big number counts down to one, and
 * the visitor's token lands on the podium's first place.
 *
 * The founder's first sketch started the visitor at 215th place, which would
 * have claimed 214 competitors on an empty board. What is pinned here is the
 * honest version:
 *
 * - it says "Picture it." before anything moves;
 * - the big number is the world's population, labelled "people on Earth" only
 *   while it is that number, and counts down to exactly 1; it is never a
 *   position or a count of anyone on our boards, and no other number appears
 *   but the podium's 01 to 03;
 * - what it says about the visitor's country is true of the real board;
 * - the country comes from the request and is nothing but a name.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function load() {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/vision-sequence.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.vision-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return await import(pathToFileURL(tmp).href); }
  finally { fs.unlinkSync(tmp); }
}

async function render(props:Record<string,unknown>) {
  const {VisionSequence}=await load();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  return renderToStaticMarkup(React.createElement(VisionSequence,{onProceed(){},...props}));
}

const cs=catalogs.cs;
const copy={imagine:cs.visionImagine,people:cs.visionPeople,one:cs.visionOne,free:cs.visionFree,taken:cs.visionTaken,
  win:cs.visionWin,you:cs.visionYou,cta:cs.discover,proceed:cs.visionContinue};
const visibleText=(markup:string)=>markup.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();

test("the visitor's country is a two-letter code or nothing",()=>{
  assert.equal(visitorCountryCode("CZ"),"CZ");
  assert.equal(visitorCountryCode(" cz "),"CZ");
  for(const header of [null,undefined,"","XX","T1","CZE","1A","C","cz-CZ"])
    assert.equal(visitorCountryCode(header),null,String(header));
  assert.equal(regionName("CZ","cs"),"Česko");
  assert.equal(regionName("DE","en"),"Germany");
});

test("first place is only called free when the real board says so",()=>{
  const rows=[{country:"DE"},{country:"CZ"}];
  assert.equal(firstPlaceTaken(rows,"CZ"),true);
  assert.equal(firstPlaceTaken(rows,"PL"),false);
  assert.equal(firstPlaceTaken([],"CZ"),false);
  // Without a country, "free" may only describe an empty board.
  assert.equal(firstPlaceTaken(rows,null),true);
  assert.equal(firstPlaceTaken([],null),false);
});

test("it says it is imagination before it shows anything, and says true things",async()=>{
  const free=await render({copy,locale:"cs",country:"Česko",taken:false,ctaHref:"/join"});
  const text=visibleText(free);
  assert.ok(text.startsWith("Představ si to."),text);
  assert.ok(text.includes("Česko: první místo je zatím volné."),text);
  assert.ok(text.includes("Jednička. Teď ji udrž."),text);
  assert.ok(free.indexOf("Představ si to.")<free.indexOf('class="vision-counter"'),"the label comes before the number");
  assert.ok(free.indexOf("Představ si to.")<free.indexOf("<svg"),"and before the picture");
  assert.match(free,/href="\/join"/);

  const taken=visibleText(await render({copy,locale:"cs",country:"Česko",taken:true,ctaHref:"/join"}));
  assert.ok(taken.includes("Česko: jednička je obsazená. Na jak dlouho?"),taken);
  assert.ok(!taken.includes("volné"),"never both");

  const nowhere=visibleText(await render({copy,locale:"cs",country:null,taken:false,ctaHref:"/sign-up"}));
  assert.ok(nowhere.includes("První místo je zatím volné."),nowhere);
});

test("the big number is the world's population, labelled as such, and nothing else is counted",async()=>{
  const {WORLD_POPULATION}=await load();
  const markup=await render({copy,locale:"cs",country:"Česko",taken:false,ctaHref:"/join"});
  const drawn=[...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(match=>match[1]);
  assert.deepEqual(drawn,["02","01","03",cs.visionYou]);
  const counter=/<p class="vision-counter" aria-hidden="true">([^<]*)<\/p>/.exec(markup);
  assert.ok(counter,"the counter is there, and hidden from assistive technology");
  assert.equal(counter[1],new Intl.NumberFormat("cs").format(WORLD_POPULATION));
  assert.ok(markup.indexOf(cs.visionPeople)>=0,"it says what the number is");
  assert.ok(markup.indexOf(cs.visionPeople)<markup.indexOf('class="vision-counter"'),"labelled before it is shown");
  // Outside the counter and the podium there is no digit: no "215th", no
  // "214 ahead of you", no invented count of anything.
  const words=visibleText(markup.replace(counter[0],"")).replace(/\b0[123]\b/g,"");
  assert.doesNotMatch(words,/\d/,words);
});

test("the countdown falls through every order of magnitude and stops at exactly one",async()=>{
  const {countdownValue,WORLD_POPULATION}=await load();
  assert.equal(countdownValue(0),WORLD_POPULATION);
  assert.equal(countdownValue(3400),1);
  assert.equal(countdownValue(99_999),1);
  let previous=Infinity;
  const lengths=new Set<number>();
  for(let ms=0;ms<=3400;ms+=17) {
    const value=countdownValue(ms);
    assert.ok(value<=previous&&value>=1,`${ms}ms`);
    previous=value;
    lengths.add(String(value).length);
  }
  // It passes through billions, millions, thousands and single digits.
  for(const digits of [10,7,4,1])assert.ok(lengths.has(digits),`${digits}-digit values appear`);
});

test("the label only stands next to a number it is true of",async()=>{
  const {countdownValue,counterLabel,WORLD_POPULATION}=await load();
  assert.equal(counterLabel(copy,WORLD_POPULATION,false),cs.visionPeople);
  assert.equal(counterLabel(copy,1,true),cs.visionOne);
  // On the way down there is no "people on Earth: 53,682".
  for(let ms=17;ms<3400;ms+=17) {
    const value=countdownValue(ms);
    if(value!==WORLD_POPULATION)assert.equal(counterLabel(copy,value,false),null,`${value}`);
  }
});

test("under reduced motion it starts, and stays, at the end: one, and the visitor on 01",async()=>{
  const {WORLD_POPULATION}=await load();
  const matchMedia=(query:string)=>({matches:query==="(prefers-reduced-motion: reduce)"});
  Object.assign(globalThis,{matchMedia});
  try {
    const markup=await render({copy,locale:"cs",country:"Česko",taken:false,ctaHref:"/join"});
    assert.match(markup,/class="vision vision-landed"/);
    assert.match(markup,/<p class="vision-counter" aria-hidden="true">1<\/p>/);
    assert.ok(markup.includes(cs.visionOne),"it says only one will be first");
    assert.ok(!markup.includes(cs.visionPeople),"the countdown never ran, so its label is gone");
    assert.ok(!markup.includes(new Intl.NumberFormat("cs").format(WORLD_POPULATION)));
  } finally { delete (globalThis as {matchMedia?:unknown}).matchMedia; }
});

test("every language has the vision, and none of it shouts",()=>{
  for(const [locale,catalog] of Object.entries(catalogs))
    for(const key of ["visionImagine","visionPeople","visionOne","visionFree","visionTaken","visionWin","visionYou",
      "visionContinue"] as const) {
      assert.ok(catalog[key].trim().length>0,`${locale}/${key}`);
      assert.doesNotMatch(catalog[key],/[!¡！]/,`${locale}/${key}`);
    }
});
