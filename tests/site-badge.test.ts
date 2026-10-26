import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BADGE_NAME_LIMIT, badgeName, siteBadge } from "../lib/site-badge.ts";
import { OT_MARK } from "../lib/brand-mark.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=(file:string)=>fs.readFileSync(path.join(root,file),"utf8");
const FSI=String.fromCodePoint(0x2068), PDI=String.fromCodePoint(0x2069), LRI=String.fromCodePoint(0x2066), RLO=String.fromCodePoint(0x202e);
const html=(text:string)=>text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");

test("the badge carries the house's own ring, exactly as the brand file draws it",()=>{
  const svg=read("public/brand/ot-mark.svg");
  assert.ok(svg.includes(`<path d="${OT_MARK.path}"`));
  assert.ok(svg.includes(`<circle cx="${OT_MARK.centre.cx}" cy="${OT_MARK.centre.cy}" r="${OT_MARK.centre.r}" fill="${OT_MARK.centre.fill}"/>`));
  for(const [offset,colour] of OT_MARK.stops)assert.ok(svg.includes(`<stop offset="${offset}" stop-color="${colour}"/>`));
});

test("the badge says the place is sponsored, in the chosen language, and is never a seal",()=>{
  for(const [locale,t] of Object.entries(catalogs)){
    const badge=siteBadge({name:"Kovárna Novák",rank:3,label:t.position,rtl:locale==="ar"});
    assert.ok(badge.includes(">#3</tspan>"),locale);
    assert.ok(badge.includes(html(t.position)),locale);
  }
  assert.match(siteBadge({name:"Kovárna Novák",rank:3,label:catalogs.cs.position}),/Sponzorovaná pozice <tspan[^>]*>#3<\/tspan>/);
  const badge=siteBadge({name:"Kovárna Novák",rank:12,label:"Sponsored position"});
  assert.doesNotMatch(badge,/laurel|★|☆|crown|<image|xlink:href|href=|<script|on[a-z]+=/i,"a plain label: nothing fetched, nothing run, no award imagery");
  assert.doesNotMatch(badge,/style=|<style/,"presentation attributes only, so the strict policy blocks nothing it draws");
  assert.equal((badge.match(/url\(/g)??[]).length,1,"only the ring's own gradient");
  // Untrusted-looking text is escaped; a longer label makes a wider badge.
  assert.ok(siteBadge({name:"A",rank:1,label:"<b>x</b> & \"y\""}).includes("&lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot;"));
  const width=(svg:string)=>Number(svg.match(/width="(\d+)"/)![1]);
  assert.ok(width(siteBadge({name:"A",rank:1,label:"Gesponserte Position im Weltranking der Unternehmen"}))>width(siteBadge({name:"A",rank:1,label:"Sponsored"})));
  assert.match(siteBadge({name:"A",rank:3,label:catalogs.ar.position,rtl:true}),/direction="rtl"/);
});

test("the badge names its own company - cleaned, shortened, isolated - so it cannot pass as another's",()=>{
  const novak=siteBadge({name:"Kovárna Novák",rank:3,label:"Sponsored position"});
  const dvorak=siteBadge({name:"Pekárna Dvořák",rank:3,label:"Sponsored position"});
  assert.notEqual(novak,dvorak,"two companies at the same place still differ");
  assert.ok(novak.includes(`>${FSI}Kovárna Novák${PDI}</text>`));
  assert.ok(dvorak.includes(`>${FSI}Pekárna Dvořák${PDI}</text>`));
  assert.ok(novak.includes(`aria-label="Origin Trophy — ${FSI}Kovárna Novák${PDI} — Sponsored position #3"`));
  assert.ok(novak.includes(`<title>Origin Trophy — ${FSI}Kovárna Novák${PDI} — Sponsored position #3</title>`));
  // A hostile name: markup is escaped and a bidirectional override removed,
  // in the drawn name and in the accessible one.
  const hostile=siteBadge({name:`<b>Acme</b> & "Sons" 'Ltd' ${RLO}evil`,rank:1,label:"Sponsored position"});
  const shown=`${FSI}&lt;b&gt;Acme&lt;/b&gt; &amp; &quot;Sons&quot; &#39;Ltd&#39; evil${PDI}`;
  assert.ok(hostile.includes(`>${shown}</text>`));
  assert.ok(hostile.includes(`aria-label="Origin Trophy — ${shown} — Sponsored position #1"`));
  assert.ok(!hostile.includes(RLO));
  assert.doesNotMatch(hostile,/<b>|"Sons"/);
  // The name cannot close its isolate early or open another.
  assert.equal(badgeName(`${PDI}x${LRI}`),"x");
  // A long name is shortened with an ellipsis; whitespace is one line.
  const long="Strojírny a slévárny Moravskoslezského kraje, akciová společnost";
  assert.equal([...badgeName(long)].length,BADGE_NAME_LIMIT);
  assert.ok(badgeName(long).endsWith("…"));
  assert.ok(siteBadge({name:long,rank:1,label:"Sponsored position"}).includes(`${FSI}${badgeName(long)}${PDI}`));
  assert.equal(badgeName("  Kovárna \n Novák "),"Kovárna Novák");
});

test("only a company on the board has a badge, embeddable anywhere, current within five minutes; the pasted code keeps no rank",()=>{
  const route=read("app/api/badge/[slug]/route.ts");
  assert.match(route,/if\(!company\)return new Response\("Company not found",\{status:404/);
  assert.match(route,/siteBadge\(\{name:company\.name,rank:company\.rank,/);
  assert.match(route,/"Cache-Control":"public, max-age=300"/);
  assert.match(route,/"Cross-Origin-Resource-Policy":"cross-origin"/);
  assert.match(route,/"Content-Security-Policy":"default-src 'none'; sandbox"/);
  assert.doesNotMatch(route,/unsafe-inline/);
  assert.match(route,/const locale=isLocale\(lang\)\?lang:"en";/);
  const profile=read("app/companies/[slug]/page.tsx");
  assert.ok(profile.includes("alt:`Origin Trophy — ${badgeName(company.name)} — ${t.position}`"));
  assert.doesNotMatch(profile,/alt:`[^`]*company\.rank/,"the code stays on the company's site; only the image is kept current");
  const offer=read("components/badge-offer.tsx");
  assert.match(offer,/<img src=\{image\} alt=\{copy\.alt\} height=\{80\} loading="lazy"\/>/);
  assert.match(offer,/const alt=copy\.alt\.replace\(\/&\/g,"&amp;"\)/);
  for(const [locale,t] of Object.entries(catalogs))for(const key of ["badgeTitle","badgeHelp","badgeCopy","badgeCopied"] as const)assert.ok(t[key]?.trim(),`${locale}.${key}`);
  assert.doesNotMatch(catalogs.pt.badgeTitle+catalogs.pt.badgeHelp,/selo/i,"a badge, not a seal");
});

test("a milestone sits beside the wordmark, escaped and bounded; without one the badge is unchanged",async()=>{
  const {siteBadge}=await import("../lib/site-badge.ts");
  const plain=siteBadge({name:"Acme",rank:3,label:"Sponsored position"});
  assert.match(plain,/>ORIGIN TROPHY</);
  const founding=siteBadge({name:"Acme",rank:3,label:"Sponsored position",moment:"FOUNDING TEN 3/10"});
  assert.match(founding,/ORIGIN TROPHY · FOUNDING TEN 3\/10/);
  assert.match(siteBadge({name:"Acme",rank:3,label:"x",moment:"#1 <B>"}),/#1 &lt;B&gt;/);
});

test("the milestone is resolved from the board: founding before country, nothing when nothing is true",async()=>{
  const {resolveMoment,parseMoments}=await import("../lib/preseason/moments.ts");
  const row=(id:string,rank:number,country:string)=>({id,slug:id,name:id,country,sector:"Tech",summary:"",website:null,verification:"verified" as const,rankingEligible:true,rank,supportMinor:1000,attainedAt:1});
  const rows=[row("a",1,"CZ"),row("b",2,"DE"),row("c",3,"DE")];
  assert.deepEqual(await resolveMoment(rows,rows[1],parseMoments("auto"),async()=>4,c=>c),{kind:"founding",ordinal:4,limit:10});
  assert.deepEqual(await resolveMoment(rows,rows[1],parseMoments("auto"),async()=>null,c=>c),{kind:"country",name:"DE"});
  assert.equal(await resolveMoment(rows,rows[2],parseMoments("auto"),async()=>null,c=>c),null);
  assert.deepEqual(parseMoments("nonsense"),[]);
});
