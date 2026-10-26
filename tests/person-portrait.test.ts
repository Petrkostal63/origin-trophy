import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { PersonPortraitService } from "../lib/people/portrait.ts";
import { PersonProfileService } from "../lib/people/profile.ts";

/** People portraits: bytes checked, public only when the picture and the entry are both approved. */
function setup() {
  const sql=new DatabaseSync(":memory:");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; }};
  }
  const db:Database={prepare,async batch<T>(s:Statement[]){sql.exec("BEGIN");try{const out=[];for(const x of s)out.push(await x.all<T>());sql.exec("COMMIT");return out;}catch(e){sql.exec("ROLLBACK");throw e;}}};
  const account=(id:string)=>sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at) VALUES (?,'password',?,?,1,1)`).run(id,id,`${id}@p.test`);
  account("p");account("rev");account("x");
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('rev','reviewer',1)").run();
  sql.prepare("INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,created_at) VALUES ('r-p','p','Quiet Name','quietname',1,1)").run();
  return {sql,db,portraits:new PersonPortraitService(db),profiles:new PersonProfileService(db)};
}
function png(width:number,height:number,padding=16):Uint8Array {
  const bytes=new Uint8Array(33+padding);
  bytes.set([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a],0);
  const view=new DataView(bytes.buffer);
  view.setUint32(8,13);bytes.set([0x49,0x48,0x44,0x52],12);
  view.setUint32(16,width);view.setUint32(20,height);bytes[24]=8;bytes[25]=6;bytes.fill(0x7a,33);
  return bytes;
}
const b64=(bytes:Uint8Array)=>{let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s);};
const NOW=Date.UTC(2027,0,18,10);

test("an upload needs an entry and the rights attestation; non-images are refused", async () => {
  const {portraits,profiles}=setup();
  assert.deepEqual(await portraits.upload("p",{image:b64(png(256,256)),rights:true},NOW),{status:"refused",reason:"no_profile"});
  await profiles.submit("p",{country:"CZ",category:"music",adult:true,self:true},NOW);
  assert.deepEqual(await portraits.upload("p",{image:b64(png(256,256)),rights:false},NOW),{status:"refused",reason:"rights_required"});
  assert.deepEqual(await portraits.upload("p",{image:btoa("<svg onload=alert(1)>"),rights:true},NOW),{status:"refused",reason:"unsupported_type"});
  assert.equal((await portraits.upload("p",{image:b64(new TextEncoder().encode("<svg xmlns='x'/>    ")),rights:true},NOW)).status,"refused");
  assert.equal((await portraits.upload("p",{image:b64(png(256,256)),rights:true},NOW)).status,"uploaded");
});

test("public only when the photo and the entry are approved; owner and reviewer see it pending; strangers never", async () => {
  const {portraits,profiles}=setup();
  await profiles.submit("p",{country:"CZ",category:"music",adult:true,self:true},NOW);
  const up=await portraits.upload("p",{image:b64(png(256,256)),rights:true},NOW);
  assert.equal(up.status,"uploaded");if(up.status!=="uploaded")return;
  const id=up.portrait.id;
  assert.equal(await portraits.content(id,null),null);
  assert.equal(await portraits.content(id,"x"),null);
  assert.equal((await portraits.content(id,"p"))?.publiclyVisible,false);
  assert.ok(await portraits.content(id,"rev"));
  assert.deepEqual(await portraits.decide("x",{portraitId:id,checksum:up.portrait.checksum,decision:"approve",reason:""},NOW),{status:"refused",reason:"forbidden"});
  assert.deepEqual(await portraits.decide("rev",{portraitId:id,checksum:"stale",decision:"approve",reason:""},NOW),{status:"refused",reason:"portrait_replaced"});
  assert.deepEqual(await portraits.decide("rev",{portraitId:id,checksum:up.portrait.checksum,decision:"approve",reason:""},NOW),{status:"decided",state:"approved"});
  assert.equal(await portraits.content(id,null),null,"the entry itself is not approved yet");
  await profiles.decide("rev",{accountId:"p",revision:1,decision:"approve",reason:""},NOW);
  assert.equal((await portraits.content(id,null))?.publiclyVisible,true);
  // A replacement gets a new id and goes back to review; the old link stops working.
  const next=await portraits.upload("p",{image:b64(png(128,128,40)),rights:true},NOW+1);
  assert.equal(await portraits.content(id,null),null);
  assert.equal(next.status==="uploaded"&&(await portraits.content(next.portrait.id,null)),null);
});

test("a rejection needs a reason the person sees, and both actions are audited", async () => {
  const {sql,portraits,profiles}=setup();
  await profiles.submit("p",{country:"CZ",category:"music",adult:true,self:true},NOW);
  const up=await portraits.upload("p",{image:b64(png(256,256)),rights:true},NOW);
  if(up.status!=="uploaded")throw new Error("upload");
  assert.deepEqual(await portraits.decide("rev",{portraitId:up.portrait.id,checksum:up.portrait.checksum,decision:"reject",reason:"no"},NOW),{status:"refused",reason:"reason_required"});
  assert.deepEqual(await portraits.decide("rev",{portraitId:up.portrait.id,checksum:up.portrait.checksum,decision:"reject",reason:"offensive gesture in the photo"},NOW),{status:"decided",state:"rejected"});
  assert.equal((await portraits.read("p"))?.reviewReason,"offensive gesture in the photo");
  assert.deepEqual(sql.prepare("SELECT action FROM audit_events WHERE action LIKE 'person_portrait.%' ORDER BY rowid").all().map(r=>r.action),
    ["person_portrait.uploaded","person_portrait.reviewed"]);
});
