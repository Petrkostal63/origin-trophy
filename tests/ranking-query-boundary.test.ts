import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import esbuild from "esbuild";
import { catalogs } from "../lib/i18n/catalogs.ts";
import type { BoardRow } from "../lib/preseason/rules.ts";

const globals=globalThis as unknown as Record<string,unknown>,previous=globals.__rankingQueryHarness;
let state:"ready"|"unavailable"="ready";
const row=(rank:number,id:string,country:string,sector:string):BoardRow=>({id,slug:id,name:`Public company ${id}`,country,sector,summary:"",website:null,verification:"verified",rankingEligible:true,rank,supportMinor:2500,attainedAt:rank});
const rows=[row(1,"steel","CZ","Steel"),row(2,"glass","DE","Glass")];
globals.__rankingQueryHarness={board:async()=>({state,rows:state==="ready"?rows:[]}),language:async()=>({locale:"en",dir:"ltr",t:catalogs.en})};
const file=path.resolve(`.ranking-query-${process.pid}.mjs`);
after(()=>{if(fs.existsSync(file))fs.unlinkSync(file);if(previous===undefined)delete globals.__rankingQueryHarness;else globals.__rankingQueryHarness=previous;});
const built=await esbuild.build({entryPoints:["app/rankings/page.tsx"],bundle:true,write:false,format:"esm",platform:"node",target:"es2022",jsx:"automatic",tsconfig:"tsconfig.json",external:["react","react-dom","react/jsx-runtime"],plugins:[{name:"ranking-query-boundaries",setup(build){
  build.onResolve({filter:/^(@\/lib\/(preseason\/runtime|i18n\/server|auth\/viewer|business\/server)|next\/headers|@\/components\/rankings-showcase|@\/components\/ad-slot|\.\/podium-preview)$/},args=>({path:args.path,namespace:"ranking-query-harness"}));
  build.onLoad({filter:/.*/,namespace:"ranking-query-harness"},args=>({loader:"js",contents:args.path.includes("components/ad-slot")?"export const AdSlot=()=>null;":args.path.includes("preseason/runtime")?"export const publicBoard=()=>globalThis.__rankingQueryHarness.board(),foundingPlaces=async()=>null,foundingHolders=async()=>[],entryTiers=async()=>null,liveEntryOrdinals=async()=>[],recentBoardMoves=async()=>[];":args.path.includes("business/server")?"export const readDraftFor=async()=>null,readPublicLogosFor=async()=>({});":args.path.includes("auth/viewer")?"export const readViewer=async()=>null;":args.path.includes("i18n/server")?"export const getLanguage=()=>globalThis.__rankingQueryHarness.language();":args.path==="next/headers"?"export const headers=async()=>new Headers();":args.path.includes("rankings-showcase")?"export const EntryTiers=()=>null,FoundingHall=()=>null,RankPerks=()=>null;":"export const PodiumPreview=({children})=>children;"}));
}}]});
fs.writeFileSync(file,built.outputFiles[0].text);
const render=(await import(pathToFileURL(file).href)).default as (props:{searchParams:Promise<{country?:string|string[];sector?:string|string[]}>})=>Promise<React.ReactElement>;
async function materialize(node:React.ReactNode):Promise<React.ReactNode>{
  if(Array.isArray(node))return Promise.all(node.map(materialize));
  if(!React.isValidElement<{children?:React.ReactNode}>(node))return node;
  if(typeof node.type==="function"&&node.type.constructor.name==="AsyncFunction")return materialize(await (node.type as (props:unknown)=>Promise<React.ReactNode>)(node.props));
  const children=await materialize(node.props.children);return Array.isArray(children)?React.cloneElement(node,{},...children):React.cloneElement(node,{},children);
}
const html=async(query:{country?:string|string[];sector?:string|string[]})=>renderToStaticMarkup(await materialize(await render({searchParams:Promise.resolve(query)})));

test("repeated sector parameters cannot crash and consistently select the first value",async()=>{
  state="ready";
  for(const sector of [["Steel","Glass"],["Steel","Steel"]]){
    const markup=await html({sector});assert.match(markup,/Public company steel/);assert.doesNotMatch(markup,/Public company glass/);
    assert.match(markup,/class="rank-filter"/);assert.match(markup,/<bdi>Steel<\/bdi>/);
  }
  assert.equal(await html({sector:[" steel ","Glass"]}),await html({sector:" steel "}),"scalar spelling and existing folded matching are preserved");
});
test("country arrays and combined repeated filters use the same first-value policy",async()=>{
  state="ready";
  const country=await html({country:["DE","CZ"]});assert.match(country,/Public company glass/);assert.doesNotMatch(country,/Public company steel/);
  const combined=await html({country:["CZ","DE"],sector:["Steel","Glass"]});assert.match(combined,/Public company steel/);assert.doesNotMatch(combined,/Public company glass/);
});
test("empty arrays and malformed non-string values never reach sector normalization",async()=>{
  state="ready";const unfiltered=await html({});
  assert.equal(await html({country:[],sector:[]}),unfiltered);
  const malformed={country:{bad:"CZ"},sector:[{bad:"Steel"}]} as unknown as {country?:string|string[];sector?:string|string[]};
  assert.equal(await html(malformed),unfiltered);
  assert.equal(await html({sector:["","Steel"]}),unfiltered,"the first empty value stays empty, like URLSearchParams.get");
});
test("query labels are escaped and unknown filters do not fabricate matching participants",async()=>{
  state="ready";const markup=await html({sector:['<script>alert("filter")</script>',"Steel"]});
  assert.doesNotMatch(markup,/<script>alert\("filter"\)<\/script>|Public company steel|Public company glass/);
  assert.match(markup,/&lt;script&gt;/);assert.match(markup,/href="\/rankings"/);
});
test("repeated filters preserve backend-unavailable rendering",async()=>{
  state="unavailable";const markup=await html({country:["CZ","DE"],sector:["Steel","Glass"]});
  assert.ok(markup.includes(catalogs.en.unavailable));assert.doesNotMatch(markup,/Public company steel|Public company glass/);
});
