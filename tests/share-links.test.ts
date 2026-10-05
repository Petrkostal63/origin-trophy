import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { shareFlow, shareLinks, type ShareNavigator } from "../lib/share.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=(file:string)=>fs.readFileSync(path.join(root,file),"utf8");

test("each network's own share link carries the page and its words, encoded",()=>{
  const links=shareLinks("https://origintrophy.com/companies/kovárna novák","Kovárna Novák · #3 & more");
  assert.deepEqual(links.map(link=>link.network),["x","facebook","linkedin","whatsapp"]);
  for(const link of links){
    assert.equal(new URL(link.href).protocol,"https:");
    assert.ok(!link.href.includes(" "),link.network);
  }
  assert.equal(new URL(links[0].href).searchParams.get("url"),"https://origintrophy.com/companies/kovárna novák");
  assert.equal(new URL(links[0].href).searchParams.get("text"),"Kovárna Novák · #3 & more");
  assert.equal(new URL(links[1].href).searchParams.get("u"),"https://origintrophy.com/companies/kovárna novák");
  assert.equal(new URL(links[3].href).searchParams.get("text"),"Kovárna Novák · #3 & more https://origintrophy.com/companies/kovárna novák");
});

/** A share sheet that records what it was given and answers as told. */
function sheet(answers:{files?:"ok"|"abort"|"fail";link?:"ok"|"abort"|"fail"},canShareFiles=true) {
  const given:ShareData[]=[];
  const settle=(answer:"ok"|"abort"|"fail"|undefined)=>answer==="ok"?Promise.resolve()
    :Promise.reject(Object.assign(new Error(answer==="abort"?"closed":"not allowed"),{name:answer==="abort"?"AbortError":"NotAllowedError"}));
  const nav:ShareNavigator={canShare:()=>canShareFiles,share:async data=>{ given.push(data); return settle(data.files?answers.files:answers.link); }};
  return {nav,given};
}
const file=new File([new Uint8Array([137,80,78,71])],"origin-trophy.png",{type:"image/png"});
const data={file,title:"Origin Trophy",text:"Kovárna Novák · Sponsored position #3 · Origin Trophy",url:"https://origintrophy.com/companies/kovarna"};

test("one tap shares the prepared card where it can, and otherwise the link",async()=>{
  const card=sheet({files:"ok"});
  assert.equal(await shareFlow(card.nav,data),"files");
  assert.equal(card.given.length,1);
  assert.equal(card.given[0].files?.[0],file);
  assert.match(String(card.given[0].text),/Sponsored position #3 · Origin Trophy https:\/\/origintrophy\.com\/companies\/kovarna/);
  // No prepared image yet, or a device that cannot share files: the link.
  const noFile=sheet({link:"ok"});
  assert.equal(await shareFlow(noFile.nav,{...data,file:null}),"link");
  assert.deepEqual(noFile.given,[{title:"Origin Trophy",text:data.text,url:data.url}]);
  assert.equal(await shareFlow(sheet({link:"ok"},false).nav,data),"link");
});

test("a failed image share falls back to the link; a closed sheet is respected; no sheet leaves copying",async()=>{
  // The tap's permission ran out, or the platform refused the file: the link instead.
  const refused=sheet({files:"fail",link:"ok"});
  assert.equal(await shareFlow(refused.nav,data),"link");
  assert.equal(refused.given.length,2);
  // The person closed the sheet: nothing else is opened.
  const closed=sheet({files:"abort",link:"ok"});
  assert.equal(await shareFlow(closed.nav,data),"aborted");
  assert.equal(closed.given.length,1);
  // Nothing worked: the caller copies the address.
  assert.equal(await shareFlow(sheet({files:"fail",link:"fail"}).nav,data),"unsupported");
  assert.equal(await shareFlow({},data),"unsupported");
});

test("profiles, countries and sectors offer sharing that says what the place is, never a typed preview",()=>{
  const profile=read("app/companies/[slug]/page.tsx");
  assert.ok(profile.includes("text={`${company.name} · ${t.position} #${company.rank} · Origin Trophy`}"),"a sponsored position, said so");
  assert.doesNotMatch(read("components/podium-preview.tsx"),/ShareBar|navigator\.share/,"a typed preview is never shared as if real");
  for(const [locale,t] of Object.entries(catalogs))for(const key of ["share","copyLink","linkCopied","newTab"] as const)assert.ok(t[key]?.trim(),`${locale}.${key}`);
});
