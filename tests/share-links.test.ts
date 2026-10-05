import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { followLinks, shareLinks, SOCIAL_PROFILES } from "../lib/share.ts";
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

test("only real profiles on each network's own https address are linked, and none before they exist",()=>{
  assert.deepEqual(SOCIAL_PROFILES,[],"no link to a profile that is not there yet");
  assert.deepEqual(followLinks([
    {network:"instagram",url:"https://www.instagram.com/origintrophy"},
    {network:"tiktok",url:"https://www.tiktok.com/@origintrophy"},
    {network:"x",url:"https://x.com/origintrophy"},
    {network:"instagram",url:"http://instagram.com/origintrophy"},
    {network:"facebook",url:"https://facebook.com.evil.example/origintrophy"},
    {network:"myspace",url:"https://myspace.com/origintrophy"},
    {network:"linkedin",url:"not a url"},
  ]).map(link=>`${link.label} ${link.href}`),[
    "Instagram https://www.instagram.com/origintrophy",
    "TikTok https://www.tiktok.com/@origintrophy",
    "X https://x.com/origintrophy",
  ]);
});

test("profiles, countries and sectors offer sharing that says what the place is, never a typed preview",()=>{
  const profile=read("app/companies/[slug]/page.tsx");
  assert.ok(profile.includes("text={`${company.name} · ${t.position} #${company.rank} · Origin Trophy`}"),"a sponsored position, said so");
  assert.ok(profile.includes("card={`/api/share/${encodeURIComponent(company.slug)}`}"));
  for(const page of ["app/countries/page.tsx","app/sectors/page.tsx"])assert.match(read(page),/board\.state==="ready"&&<ShareBar/);
  const bar=read("components/share-bar.tsx");
  assert.match(bar,/navigator\.canShare\(\{files\}\)/,"the card image goes to the system sheet where it can");
  assert.match(bar,/AbortError/,"closing the sheet is not an error");
  assert.doesNotMatch(read("components/podium-preview.tsx"),/ShareBar|navigator\.share/,"a typed preview is never shared as if real");
  for(const [locale,t] of Object.entries(catalogs))for(const key of ["share","copyLink","linkCopied","followUs"] as const)assert.ok(t[key]?.trim(),`${locale}.${key}`);
});
