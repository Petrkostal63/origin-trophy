import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { regionName, visitorCountryCode, worldFirstTaken } from "../lib/i18n/visitor-country.ts";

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
 * - the big number is the world's population, marked as approximate and
 *   labelled "people on Earth" only while it is that number, and counts down
 *   to exactly 1; it is never a position or a count of anyone on our boards,
 *   and no other number appears but the podium's 01 to 03;
 * - its one claim is about the real board, which is one world ranking: world
 *   number one is free, or taken;
 * - the country comes from the request and is nothing but a name above the
 *   vision: no claim depends on it, because there is no country ranking.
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

/** The counter paragraph (whole) and its visible text. */
const counterOf=(markup:string)=>{
  const match=/<p class="vision-counter" aria-hidden="true">([\s\S]*?)<\/p>/.exec(markup);
  return match?{html:match[0],text:match[1].replace(/<[^>]*>/g,"")}:null;
};

test("the visitor's country is a real two-letter country code or nothing",()=>{
  assert.equal(visitorCountryCode("CZ"),"CZ");
  assert.equal(visitorCountryCode(" cz "),"CZ");
  assert.equal(visitorCountryCode("XK"),"XK");
  // Cloudflare's unknown and Tor, malformed values, and ISO user-assigned codes,
  // which the runtime would name "Unknown Region" or not at all.
  for(const header of [null,undefined,"","XX","T1","CZE","1A","C","cz-CZ","ZZ","AA","QO","QM","XA","XZ"])
    assert.equal(visitorCountryCode(header),null,String(header));
  assert.equal(regionName("CZ","cs"),"Česko");
  assert.equal(regionName("DE","en"),"Germany");
});

test("world number one is only called free when the real board has none",()=>{
  // The board is one world ranking: the country of a listed company says
  // nothing about any "first place in that country".
  assert.equal(worldFirstTaken([{rank:1},{rank:2}]),true);
  assert.equal(worldFirstTaken([{rank:1}]),true);
  assert.equal(worldFirstTaken([]),false);
});

test("it says it is imagination before it shows anything, and its one claim is about the world",async()=>{
  const free=await render({copy,locale:"cs",country:"Česko",taken:false,ctaHref:"/join"});
  const text=visibleText(free);
  assert.ok(text.startsWith("Česko Představ si to."),text);
  assert.ok(text.includes("Světová jednička je zatím volná."),text);
  assert.ok(text.includes("Jednička. Teď ji udrž."),text);
  assert.ok(free.indexOf("Představ si to.")<free.indexOf('class="vision-counter"'),"the label comes before the number");
  assert.ok(free.indexOf("Představ si to.")<free.indexOf("<svg"),"and before the picture");
  assert.match(free,/href="\/join"/);

  const taken=visibleText(await render({copy,locale:"cs",country:"Česko",taken:true,ctaHref:"/join"}));
  assert.ok(taken.includes("Světová jednička je obsazená. Na jak dlouho?"),taken);
  assert.ok(!taken.includes("volná"),"never both");
});

test("the country is a heading and nothing more: no claim names it or changes with it",async()=>{
  for(const taken of [false,true]) {
    const withCountry=await render({copy,locale:"cs",country:"Česko",taken,ctaHref:"/join"});
    const without=await render({copy,locale:"cs",country:null,taken,ctaHref:"/join"});
    assert.equal(withCountry.match(/Česko/g)?.length,1,"the name appears once");
    assert.match(withCountry,/<p class="vision-country">Česko<\/p><h2 id="intro-vision-title"/);
    // Take the heading away and the rest is identical, claim included.
    assert.equal(withCountry.replace('<p class="vision-country">Česko</p>',""),without);
    assert.doesNotMatch(without,/vision-country/);
  }
  // No sentence joins a country to a ranking claim in any language any more.
  for(const [locale,catalog] of Object.entries(catalogs))
    for(const key of ["visionFree","visionTaken"] as const)
      assert.equal(catalog[key].charAt(0),catalog[key].charAt(0).toLocaleUpperCase(locale),`${locale}/${key} is a sentence`);
});

test("the big number is the world's population, marked as approximate, and nothing else is counted",async()=>{
  const {WORLD_POPULATION}=await load();
  const markup=await render({copy,locale:"cs",country:"Česko",taken:false,ctaHref:"/join"});
  const drawn=[...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(match=>match[1]);
  assert.deepEqual(drawn,["02","01","03",cs.visionYou]);
  const counter=counterOf(markup);
  assert.ok(counter,"the counter is there, and hidden from assistive technology");
  assert.equal(counter.text,"≈"+new Intl.NumberFormat("cs").format(WORLD_POPULATION));
  assert.match(counter.html,/<span class="vision-approx">≈<\/span>/);
  assert.ok(markup.indexOf(cs.visionPeople)>=0,"it says what the number is");
  assert.ok(markup.indexOf(cs.visionPeople)<markup.indexOf('class="vision-counter"'),"labelled before it is shown");
  // Outside the counter and the podium there is no digit: no "215th", no
  // "214 ahead of you", no invented count of anything.
  const words=visibleText(markup.replace(counter.html,"")).replace(/\b0[123]\b/g,"");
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
    // Exactly one, and no "about": the approximation mark belongs to the population.
    assert.equal(counterOf(markup)?.text,"1");
    assert.doesNotMatch(markup,/vision-approx/);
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
