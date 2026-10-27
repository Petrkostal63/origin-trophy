import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { PreseasonRepository } from "../lib/preseason/repository.ts";
import { campaignSql, countAd, decideCampaignSql, liveAd, liveDestination, placementSql, validDestination } from "../lib/ads/inventory.ts";

/** Advertising: only an approved campaign inside its dates renders, never overlapping, never touching the board. */
const audit=(n:number)=>({operator:"Petr",reason:"Sold by e-mail",operationId:`8b0e6a52-3c1f-4d2e-9a7b-1f2e3d4c5b6${n}`});
function setup() {
  const sql=new DatabaseSync(":memory:");
  for(const f of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${f}`,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; }};
  }
  const db:Database={prepare,async batch<T>(s:Statement[]){const out=[];for(const x of s)out.push(await x.all<T>());return out;}};
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at) VALUES ('a','password','a','a@p.test',1,1)").run();
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES ('c','acme','Acme','Acme s.r.o.','1','acme.test','CZ','Retail','',1,'verified')`).run();
  sql.prepare(`INSERT INTO brand_assets(id,company_id,kind,storage_key,mime_type,byte_size,checksum,width,height,state,submitted_by,submitted_at,revision,permission_version,approved_by,approved_at)
    VALUES ('logo','c','logo','k','image/png',10,'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',64,64,'approved','a',1,1,'v','a',1)`).run();
  return {sql,db};
}
const DAY=86_400_000, T0=Date.UTC(2027,3,1);
const tx=(sql:DatabaseSync,text:string)=>{sql.exec("BEGIN");try{sql.exec(text);sql.exec("COMMIT");}catch(e){sql.exec("ROLLBACK");throw e;}};

test("destinations must be https on a public host", () => {
  assert.equal(validDestination("https://acme.example/spring"),"https://acme.example/spring");
  for(const bad of ["http://acme.example","https://user:pw@acme.example","https://localhost/x","https://127.0.0.1/","javascript:alert(1)","https://acme.example:8443/"])
    assert.equal(validDestination(bad),null,bad);
});

test("a campaign renders only once approved, inside its dates, and two approved campaigns never overlap", async () => {
  const {sql,db}=setup();
  tx(sql,placementSql({id:"home-sponsor",name:"Homepage sponsor",surface:"home",priceMinor:20000,startsAt:T0,endsAt:T0+90*DAY,disclosure:"Advertisement"},T0,audit(1)));
  tx(sql,campaignSql({id:"spring",placementId:"home-sponsor",companySlug:"acme",headline:"Spring sale",destination:"https://acme.example/",startsAt:T0+DAY,endsAt:T0+10*DAY,paymentReference:"INV-1"},T0,audit(2)));
  assert.equal(await liveAd(db,"home",T0+2*DAY),null,"pending does not render");
  tx(sql,decideCampaignSql("spring","approve","ok",T0,audit(3)));
  assert.equal((await liveAd(db,"home",T0+2*DAY))?.campaignId,"spring");
  assert.equal(await liveAd(db,"home",T0),null,"not before its start");
  assert.equal(await liveAd(db,"home",T0+11*DAY),null,"not after its end");
  tx(sql,campaignSql({id:"rival",placementId:"home-sponsor",companySlug:"acme",headline:"Other",destination:"https://acme.example/",startsAt:T0+5*DAY,endsAt:T0+15*DAY},T0,audit(4)));
  assert.throws(()=>tx(sql,decideCampaignSql("rival","approve","ok",T0,audit(5))),/NOT NULL/,"an overlapping approval rolls back");
  tx(sql,decideCampaignSql("spring","pause","paused",T0,audit(6)));
  assert.equal(await liveAd(db,"home",T0+2*DAY),null,"paused does not render");
  assert.equal(await liveDestination(db,"spring",T0+2*DAY),null);
  sql.prepare("UPDATE brand_assets SET state='superseded'").run();
  tx(sql,decideCampaignSql("spring","approve","back",T0,audit(7)));
  assert.equal(await liveAd(db,"home",T0+2*DAY),null,"no approved logo, no ad");
  assert.equal(sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action LIKE 'ad.%'").get()?.n,6);
});

test("ads are counted on their own and never change the sponsored board", async () => {
  const {sql,db}=setup();
  const board=async()=>JSON.stringify(await new PreseasonRepository(db).board({campaignId:"preseason",mode:"live",currency:"EUR"}));
  const before=await board();
  tx(sql,placementSql({id:"rank-sponsor",name:"Rankings sponsor",surface:"rankings",priceMinor:50000,startsAt:T0,endsAt:T0+30*DAY,disclosure:"Advertisement"},T0,audit(1)));
  tx(sql,campaignSql({id:"paid-ad",placementId:"rank-sponsor",companySlug:"acme",headline:"Buy",destination:"https://acme.example/",startsAt:T0,endsAt:T0+5*DAY},T0,audit(2)));
  tx(sql,decideCampaignSql("paid-ad","approve","ok",T0,audit(3)));
  await countAd(db,"paid-ad","impressions",T0+1);await countAd(db,"paid-ad","impressions",T0+2);await countAd(db,"paid-ad","clicks",T0+3);
  assert.deepEqual({...sql.prepare("SELECT impressions,clicks FROM ad_stats").get()},{impressions:2,clicks:1});
  assert.equal(await board(),before);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM commercial_ledger_entries").get()?.n,0);
});

test("review of #188: two placements on one surface never show two ads at once; a click stops working with the ad", async () => {
  const {sql,db}=setup();
  tx(sql,placementSql({id:"home-a",name:"A",surface:"home",priceMinor:1,startsAt:T0,endsAt:T0+30*DAY,disclosure:"Advertisement"},T0,audit(1)));
  tx(sql,placementSql({id:"home-b",name:"B",surface:"home",priceMinor:1,startsAt:T0,endsAt:T0+30*DAY,disclosure:"Advertisement"},T0,audit(2)));
  tx(sql,campaignSql({id:"one",placementId:"home-a",companySlug:"acme",headline:"A",destination:"https://acme.example/",startsAt:T0,endsAt:T0+5*DAY},T0,audit(3)));
  tx(sql,campaignSql({id:"two",placementId:"home-b",companySlug:"acme",headline:"B",destination:"https://acme.example/",startsAt:T0,endsAt:T0+5*DAY},T0,audit(4)));
  tx(sql,decideCampaignSql("one","approve","ok",T0,audit(5)));
  assert.throws(()=>tx(sql,decideCampaignSql("two","approve","ok",T0,audit(6))),/NOT NULL/);
  assert.equal(await liveDestination(db,"one",T0+DAY),"https://acme.example/");
  sql.prepare("UPDATE brand_assets SET state='superseded'").run();
  assert.equal(await liveDestination(db,"one",T0+DAY),null);
});
