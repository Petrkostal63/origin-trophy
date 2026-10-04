import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { currentPreviewName, normalizePreviewName, previewInitials, previewSlug, setPreviewName } from "../lib/preview-name.ts";
import { companySlugFrom } from "../lib/preseason/authorization.ts";
import { visitorCountry } from "../lib/i18n/visitor-country.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { nameFace, textWidth } from "../lib/text-measure.ts";

/**
 * "Your name, everywhere": a name the visitor types on the empty podium shows
 * in every picture where a company's name would one day stand. What those
 * pictures may do is pinned here: with a name they carry the preview tag in
 * themselves, without one they show a neutral "your company" and no tag; the
 * Founding Ten seat and badge take it only while a place is open; the address
 * is the one the board would really give; the pin needs a known country.
 *
 * Bundled with esbuild like the other component tests: Node strips types but
 * cannot run JSX.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function load(entry:string) {
  const built=await esbuild.build({
    entryPoints:[path.join(root,entry)],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"), logLevel:"silent",
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.name-preview-test-${process.pid}-${Date.now()}-${Math.round(performance.now())}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try {
    const components=await import(pathToFileURL(tmp).href);
    const {renderToStaticMarkup}=await import("react-dom/server");
    const React=await import("react");
    return {...components,html:(component:unknown,props:Record<string,unknown>,...children:unknown[])=>
      renderToStaticMarkup(React.createElement(component as never,props,...children as never[]))};
  } finally { fs.unlinkSync(tmp); }
}

const cs=catalogs.cs;
const art=(over:Record<string,unknown>={})=>({locale:"cs",tag:cs.previewTag,yourCompany:cs.previewYourCompany,board:cs.board,
  boards:Object.values(catalogs).map(catalog=>catalog.board),country:{code:"CZ",name:"Česko"},foundingOpen:true,...over});

test("a typed name is shown trimmed, its spaces collapsed, at most forty characters, and lives in one shared place",()=>{
  assert.equal(normalizePreviewName("  Kovárna   Novák  "),"Kovárna Novák");
  assert.equal([...normalizePreviewName("x".repeat(60))].length,40);
  assert.equal(normalizePreviewName("   "),"");
  setPreviewName("  Pekárna  U Nováků ");
  assert.equal(currentPreviewName(),"Pekárna U Nováků");
  setPreviewName("");
  assert.equal(currentPreviewName(),"");
});

test("the previewed address is the one the board would give, by the same rule, and none where that rule finds none",()=>{
  for(const name of ["Kovárna Novák","Pekárna U Nováků","ACME s.r.o.","Café Zürich & Söhne","  --Dash--  ","Ørsted A/S","Ünal Ltd","123 Studio","a".repeat(120)]){
    assert.equal(previewSlug(name),companySlugFrom(name),name);
  }
  for(const name of ["شركة النور","株式会社テスト","—","!!!"]){
    assert.throws(()=>companySlugFrom(name));
    assert.equal(previewSlug(name),null,name);
  }
});

test("a seat too small for the name takes its initials, whole letters in every script",()=>{
  assert.equal(previewInitials("Kovárna Novák","cs"),"KN");
  assert.equal(previewInitials("international consolidated holdings"),"IC");
  assert.equal(previewInitials("Éclair"),"É");
  assert.equal(previewInitials("株式会社テスト","ja"),"株");
  assert.equal(previewInitials("شركة النور","ar"),"ش","joined letters would run into a word");
  assert.equal(previewInitials("नमस्ते टेक","hi"),"न");
  assert.equal(previewInitials("123 Studio"),"1S");
  assert.equal(previewInitials("  & Partners"),"P");
  assert.equal(previewInitials("   "),"");
  // One letter per initial even where capitalising makes two.
  assert.equal(previewInitials("ßtudio x","de"),"SX");
  assert.equal(previewInitials("ﬁrma ﬂow"),"FF");
  // A name without a letter or a digit keeps its own first character.
  assert.equal(previewInitials("🏆🏆"),"🏆");
  assert.equal(previewInitials("—"),"—");
});

test("names are measured by one estimate in every script, and set in one face",()=>{
  assert.ok(textWidth("株",10)>=10,"a wide character is a whole em");
  assert.ok(textWidth("MMMM",10)>textWidth("mmmm",10),"capitals are wider");
  // Devanagari and Bengali vowel signs (combining marks) take no width.
  assert.equal(textWidth("क्",10),textWidth("क",10),"a virama is non-spacing");
  assert.ok(textWidth("कि",10)>textWidth("क",10),"a spacing vowel sign takes room");
  assert.ok(Math.abs(textWidth("ab",10,.1)-(textWidth("ab",10)+2))<1e-9,"tracking on every character");
  assert.equal(nameFace("Kovárna Novák"),"mark");
  for(const name of ["Česká spořitelna","Łódź","İş Bankası","株式会社","Đông Á"])assert.equal(nameFace(name),"serif",name);
  // Georgia draws Vietnamese's stacked marks apart: such a name gets a face that sets them whole.
  for(const name of ["Thế Giới Di Động","Công ty Sữa Việt Nam","Ngân hàng Ưu Việt","Phở Ơi"])assert.equal(nameFace(name),"vietnamese",name);
  // Typed with separate accents, a name is judged as it is shown.
  assert.equal(nameFace("Thế Giới Di Động".normalize("NFD")),"vietnamese");
});

test("the next free Founding Ten seat holds the initials, with the tag and the name under the seats, only while a seat is free",async()=>{
  const {FoundingSeatsView,html}=await load("components/name-preview.tsx");
  const named:string=html(FoundingSeatsView,{limit:10,taken:3,tag:"NÁHLED",locale:"cs",name:"Kovárna Novák"});
  assert.equal(named.match(/<li /g)?.length,10);
  assert.equal(named.match(/class="taken"/g)?.length,3,"confirmed seats stay as they are");
  assert.equal(named.match(/class="yours"/g)?.length,1);
  assert.match(named,/<li class="yours" style="--i:3"><b class="seat-initials" translate="no" data-face="mark">KN<\/b><span>4<\/span><\/li>/);
  // The tag stands under the seats, readable in every language, with the whole name.
  assert.match(named,/<p class="founding-hall-preview" aria-hidden="true"><span class="seat-tag">NÁHLED<\/span> <bdi translate="no" data-face="mark">Kovárna Novák<\/bdi><\/p>/);
  assert.match(html(FoundingSeatsView,{limit:10,taken:0,tag:"NÁHLED",locale:"cs",name:"Česká spořitelna"}),/data-face="serif">ČS</);
  assert.doesNotMatch(html(FoundingSeatsView,{limit:10,taken:3,tag:"NÁHLED",locale:"cs",name:""}),/yours|NÁHLED/,"nothing without a name");
  assert.doesNotMatch(html(FoundingSeatsView,{limit:10,taken:10,tag:"NÁHLED",locale:"cs",name:"Kovárna Novák"}),/yours|NÁHLED/,"no seat when all are taken");
});

test("every picture carries the preview tag with a name, and a neutral 'your company' without one",async()=>{
  const {PerkArtView,html}=await load("components/perk-art.tsx");
  for(const kind of ["podium","page","home","share","badge","languages"]){
    const named:string=html(PerkArtView,{kind,copy:art(),name:"Kovárna Novák"});
    assert.match(named,/^<svg[^>]* aria-hidden="true"[^>]* focusable="false"[^>]* translate="no"/,kind);
    assert.ok(named.includes(cs.previewTag),`${kind} is tagged as a preview`);
    assert.ok(named.includes("Kovárna Novák"),`${kind} shows the name`);
    assert.doesNotMatch(named,/<a[\s>]|<animate|<set[\s>]/,kind);
    const plain:string=html(PerkArtView,{kind,copy:art(),name:""});
    assert.ok(plain.includes(cs.previewYourCompany),`${kind} shows a neutral name`);
    assert.ok(!plain.includes(cs.previewTag),`${kind} carries no tag without a name`);
  }
});

test("the pictures draw only what is true: the board's address, the country, the twenty languages, the badge while it can be had",async()=>{
  const {PerkArtView,html}=await load("components/perk-art.tsx");
  assert.ok(html(PerkArtView,{kind:"page",copy:art(),name:"Kovárna Novák"}).includes("kovarna-novak"));
  assert.ok(html(PerkArtView,{kind:"page",copy:art(),name:"شركة النور"}).includes("companies/<tspan fill=\"#e2c887\">…</tspan>"),"no address the board would not give");
  const home:string=html(PerkArtView,{kind:"home",copy:art(),name:"Kovárna Novák"});
  assert.ok(home.includes(">Kovárna Novák<")&&home.includes(`Česko · ${cs.previewTag}`),"the name, and its country with the tag in the same plate");
  assert.doesNotMatch(html(PerkArtView,{kind:"home",copy:art({country:null}),name:"Kovárna Novák"}),/perk-art-pin/,"no pin without a country");
  const unnamed:string=html(PerkArtView,{kind:"home",copy:art(),name:""});
  assert.doesNotMatch(unnamed,/perk-art-pin|Česko/,"the country only under a name the visitor typed");
  const languages:string=html(PerkArtView,{kind:"languages",copy:art(),name:"Kovárna Novák"});
  assert.equal(languages.match(/class="perk-art-lang"/g)?.length,20);
  assert.doesNotMatch(html(PerkArtView,{kind:"badge",copy:art({foundingOpen:false}),name:"Kovárna Novák"}),/Kovárna Novák/,"the badge's plate only while a place is open");
  assert.doesNotMatch(html(PerkArtView,{kind:"badge",copy:art({foundingOpen:null}),name:"Kovárna Novák"}),/Kovárna Novák/,"nor when that cannot be read");
  // Nothing anywhere names a rank, an amount or a count beyond the board's own place numbers.
  for(const kind of ["page","home","share","badge","languages"]){
    const text=html(PerkArtView,{kind,copy:art(),name:"Kovárna Novák"}).replace(/<[^>]*>/g," ");
    assert.doesNotMatch(text,/€|\$|#\s?\d|\b0?[1-3]\.\s/,kind);
  }
});

test("in every picture the preview tag sits right beside the name, at a readable size",async()=>{
  const {PerkArtView,html}=await load("components/perk-art.tsx");
  const attribute=(element:string,name:string)=>Number(element.match(new RegExp(` ${name}="([^"]+)"`))?.[1]);
  for(const kind of ["podium","page","home","share","badge","languages"]){
    const markup:string=html(PerkArtView,{kind,copy:art(),name:"Kovárna Novák"});
    const name=markup.match(/<text [^>]*class="perk-art-name is-real"[^>]*>/)?.[0]??"";
    const tags=[...markup.matchAll(/<text [^>]*class="perk-art-tag"[^>]*>/g)].map(match=>match[0]);
    assert.ok(name&&tags.length,kind);
    for(const tag of tags){
      assert.ok(attribute(tag,"font-size")>=7.5,`${kind}: tag size ${attribute(tag,"font-size")}`);
      assert.ok(Math.abs(attribute(tag,"y")-attribute(name,"y"))<=24,`${kind}: tag ${attribute(tag,"y")} beside name ${attribute(name,"y")}`);
    }
  }
});

test("the map pin needs a name and a known country, and keeps its plate on the map",async()=>{
  const {MapPinView,html}=await load("components/name-preview.tsx");
  const cz={code:"CZ",name:"Česko"};
  assert.equal(html(MapPinView,{country:cz,tag:"NÁHLED",name:""}),"");
  assert.equal(html(MapPinView,{country:null,tag:"NÁHLED",name:"Kovárna Novák"}),"");
  assert.equal(html(MapPinView,{country:{code:"ZZ",name:"Nowhere"},tag:"NÁHLED",name:"Kovárna Novák"}),"");
  const pin:string=html(MapPinView,{country:cz,tag:"NÁHLED",name:"Kovárna Novák"});
  assert.match(pin,/data-side="center"/);
  assert.match(pin,/data-below=""/,"the north half's plate hangs under the pin");
  assert.ok(pin.includes("Kovárna Novák")&&pin.includes("Česko")&&pin.includes("NÁHLED"));
  // On a narrow map only the country may give way: the tag sits outside it.
  assert.match(pin,/<span class="map-pin-sub"><span class="map-pin-country">Česko<\/span> · <small>NÁHLED<\/small><\/span>/);
  const south:string=html(MapPinView,{country:{code:"AU",name:"Austrálie"},tag:"NÁHLED",name:"Kovárna Novák"});
  assert.doesNotMatch(south,/data-below/);
  assert.match(html(MapPinView,{country:{code:"NZ",name:"Nový Zéland"},tag:"NÁHLED",name:"x"}),/data-side="end"/);
});

test("the phone shows the name with the tag on its row and no rank, only for a preview",async()=>{
  const {PhonePreviewView,html}=await load("components/name-preview.tsx");
  assert.equal(html(PhonePreviewView,{tag:"NÁHLED",name:""},"empty board"),"empty board");
  const named:string=html(PhonePreviewView,{tag:"NÁHLED",name:"Kovárna Novák"},"empty board");
  assert.match(named,/<p class="phone-preview-row"><bdi class="phone-preview-name" translate="no" data-face="mark">Kovárna Novák<\/bdi><span class="phone-preview-tag">NÁHLED<\/span><\/p>/);
  assert.doesNotMatch(named.replace(/<[^>]*>/g," "),/#\s?\d|\b0?1\b/,"no rank beside a preview");
  assert.ok(!named.includes("empty board"));
});

test("the field leaves an IME's Enter alone, and every fitted line is measured by the browser",()=>{
  const field=fs.readFileSync(path.join(root,"components/podium-preview.tsx"),"utf8");
  assert.match(field,/event\.key!=="Enter"\|\|event\.nativeEvent\.isComposing\|\|event\.keyCode===229/);
  assert.match(field,/onClear=\{\(\)=>\{ type\(""\); field\.current\?\.focus\(\); \}\}/,"clearing from the bar hands the keyboard back to the field");
  const fitted=fs.readFileSync(path.join(root,"components/fitted-text.tsx"),"utf8");
  assert.match(fitted,/useLayoutEffect/);
  assert.match(fitted,/getComputedTextLength\(\)>max/,"narrower only when the line would not fit, never stretched");
  const pin=fs.readFileSync(path.join(root,"components/name-preview.tsx"),"utf8");
  assert.match(pin,/closest<HTMLElement>\("\.world-canvas"\)/,"the map's plate is measured against the map");
  assert.match(pin,/toggleAttribute\("data-below"\)/,"and flips to the side with room");
  const art=fs.readFileSync(path.join(root,"components/perk-art.tsx"),"utf8");
  assert.doesNotMatch(art,/\bfit\(/,"the pictures' lines are measured, not only estimated");
  assert.ok((art.match(/<FittedText /g)?.length??0)>=9,"every fitted line in the pictures");
  const css=fs.readFileSync(path.join(root,"app/prestige.css"),"utf8");
  assert.doesNotMatch(css,/pin-(ring|halo)[^;]*infinite/,"no pin pulses forever like a live marker");
});

test("the visitor's country comes from the request alone, by name, or not at all",()=>{
  assert.deepEqual(visitorCountry("CZ","cs"),{code:"CZ",name:"Česko"});
  assert.deepEqual(visitorCountry("de","en"),{code:"DE",name:"Germany"});
  for(const header of [null,"","XX","T1","ZZ","QM"])assert.equal(visitorCountry(header,"cs"),null,String(header));
});

test("the new copy exists in every language and never shouts",()=>{
  for(const [locale,catalog] of Object.entries(catalogs))
    for(const key of ["previewYourCompany","previewClear","previewTryIt","previewShownHere"] as const){
      assert.ok(catalog[key]?.trim(),`${locale}.${key}`);
      assert.doesNotMatch(catalog[key],/!/,`${locale}.${key}`);
    }
});
