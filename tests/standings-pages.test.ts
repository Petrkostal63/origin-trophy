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

const globals=globalThis as unknown as Record<string,unknown>;
const previous=globals.__standingPageHarness;
let rows:BoardRow[]=[],state:"ready"|"unavailable"="ready";
globals.__standingPageHarness={board:async()=>({state,rows}),language:async()=>({locale:"cs",dir:"ltr",t:catalogs.cs})};
const temporary:string[]=[];
after(()=>{for(const file of temporary)fs.unlinkSync(file);if(previous===undefined)delete globals.__standingPageHarness;else globals.__standingPageHarness=previous;});
async function page(source:string){
  const built=await esbuild.build({entryPoints:[source],bundle:true,write:false,format:"esm",platform:"node",target:"es2022",jsx:"automatic",tsconfig:"tsconfig.json",external:["react","react-dom","react/jsx-runtime"],plugins:[{name:"standing-page-read-boundaries",setup(build){
    build.onResolve({filter:/^(@\/lib\/(preseason\/runtime|i18n\/server|auth\/viewer)|next\/headers)$/},args=>({path:args.path,namespace:"standing-harness"}));
    build.onLoad({filter:/.*/,namespace:"standing-harness"},args=>({loader:"js",contents:args.path.includes("preseason/runtime")?"export const publicBoard=()=>globalThis.__standingPageHarness.board(),foundingPlaces=async()=>null;":args.path.includes("auth/viewer")?"export const readViewer=async()=>null;":args.path.includes("i18n/server")?"export const getLanguage=()=>globalThis.__standingPageHarness.language();":"export const headers=async()=>new Headers({'cf-ipcountry':'CZ'});"}));
  }}]});
  const file=path.resolve(`.standing-page-${process.pid}-${temporary.length}.mjs`);fs.writeFileSync(file,built.outputFiles[0].text);temporary.push(file);
  return (await import(pathToFileURL(file).href)).default as ()=>Promise<React.ReactElement>;
}
const countries=await page("app/countries/page.tsx"),sectors=await page("app/sectors/page.tsx");
async function materialize(node:React.ReactNode):Promise<React.ReactNode>{
  if(Array.isArray(node))return Promise.all(node.map(materialize));
  if(!React.isValidElement<{children?:React.ReactNode}>(node))return node;
  if(typeof node.type==="function"&&node.type.constructor.name==="AsyncFunction")return materialize(await (node.type as (props:unknown)=>Promise<React.ReactNode>)(node.props));
  const children=await materialize(node.props.children);
  return Array.isArray(children)?React.cloneElement(node,{},...children):React.cloneElement(node,{},children);
}
const row=(rank:number,id:string,supportMinor:number):BoardRow=>({id,slug:id,name:`Company ${id}`,country:"CZ",sector:"Steel",summary:"",website:null,verification:"verified",rankingEligible:true,rank,supportMinor,attainedAt:rank});
for(const [name,render,empty]of [["countries",countries,catalogs.cs.noCountries],["sectors",sectors,catalogs.cs.noSectors]] as const){
  test(`${name} renders the actual unavailable state on aggregate overflow, with no empty invitation or share`,async()=>{
    state="ready";rows=[row(1,"large",Number.MAX_SAFE_INTEGER),row(2,"one",1)];
    const html=renderToStaticMarkup(await materialize(await render()));
    assert.ok(html.includes(catalogs.cs.unavailable));assert.ok(html.includes(catalogs.cs.retry));
    assert.doesNotMatch(html,/standings-list|standings-invite|href="\/join"/);assert.ok(!html.includes(empty));
    assert.doesNotMatch(html,/Company large|Company one/);
  });
  test(`${name} preserves honest empty, readable and provider-unavailable states`,async()=>{
    state="ready";rows=[];
    const blank=renderToStaticMarkup(await materialize(await render()));assert.ok(blank.includes(empty));assert.match(blank,/href="\/join"/);
    rows=[row(1,"visible",2500)];
    const valid=renderToStaticMarkup(await materialize(await render()));assert.match(valid,/standings-list/);assert.match(valid,/Company visible/);assert.ok(!valid.includes(catalogs.cs.unavailable));
    state="unavailable";rows=[];
    const unavailable=renderToStaticMarkup(await materialize(await render()));assert.ok(unavailable.includes(catalogs.cs.unavailable));assert.ok(!unavailable.includes(empty));
  });
}
