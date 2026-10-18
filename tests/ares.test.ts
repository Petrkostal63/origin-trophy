import test from "node:test";
import assert from "node:assert/strict";
import { isCzechIco, lookupAres, normalizeIco, parseAres, ARES_URL } from "../lib/business/ares.ts";

test("an IČO is eight digits with the register's check digit",()=>{
  assert.ok(isCzechIco("26168685"));
  assert.ok(isCzechIco("09724184"));
  assert.ok(!isCzechIco("26168686"),"wrong check digit");
  assert.ok(!isCzechIco("2616868"));
  assert.ok(!isCzechIco("abcdefgh"));
  assert.equal(normalizeIco(" 261 686 85 "),"26168685");
});

test("the register's answer is read defensively and a dissolved company is flagged",()=>{
  const company=parseAres({ico:"26168685",obchodniJmeno:"Seznam.cz, a.s.",sidlo:{textovaAdresa:"Radlická 3294/10, 15000 Praha 5"},dic:"CZ26168685",datumVzniku:"2000-04-05"},"26168685");
  assert.deepEqual(company,{ico:"26168685",legalName:"Seznam.cz, a.s.",address:"Radlická 3294/10, 15000 Praha 5",dic:"CZ26168685",founded:"2000-04-05",dissolved:false});
  assert.equal(parseAres({ico:"26168685",obchodniJmeno:"X",datumZaniku:"2020-01-01"},"26168685")?.dissolved,true);
  assert.equal(parseAres({ico:"11111111",obchodniJmeno:"Other"},"26168685"),null,"another company's record is not used");
  assert.equal(parseAres(null,"26168685"),null);
});

test("lookups: found, not found, register down; an invalid IČO is never sent",async()=>{
  let asked="";
  const found=await lookupAres("26168685",async url=>{asked=url;return new Response(JSON.stringify({ico:"26168685",obchodniJmeno:"Seznam.cz, a.s."}));});
  assert.equal(asked,ARES_URL+"26168685");
  assert.equal(found.status,"found");
  assert.equal((await lookupAres("26168685",async()=>new Response("",{status:404}))).status,"not_found");
  assert.equal((await lookupAres("26168685",async()=>new Response("",{status:500}))).status,"unavailable");
  assert.equal((await lookupAres("26168685",async()=>{throw new Error("down");})).status,"unavailable");
  let called=false;
  assert.equal((await lookupAres("26168686",async()=>{called=true;return new Response("{}");})).status,"not_found");
  assert.ok(!called,"an invalid IČO never leaves the server");
});

test("the form fills only empty fields and the route requires a verified account",async()=>{
  const {readFileSync}=await import("node:fs");
  const form=readFileSync(new URL("../components/business-application-form.tsx",import.meta.url),"utf8");
  assert.match(form,/legalName:current\.legalName\.trim\(\)\?current\.legalName:found\.company\.legalName/);
  const endpoints=readFileSync(new URL("../lib/business/endpoints.ts",import.meta.url),"utf8");
  const handler=endpoints.slice(endpoints.indexOf("export async function handleAresLookup"));
  assert.ok(handler.indexOf("requireVerifiedAccount")<handler.indexOf("lookup(ico)"));
  assert.ok(handler.indexOf("guardRate(context,\"aresLookup\"")<handler.indexOf("lookup(ico)"));
});
