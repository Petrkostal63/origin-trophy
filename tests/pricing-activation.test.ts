import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { pricingActivationSql, parsePricing } from "../lib/preseason/pricing-activation.ts";

const audit={operator:"Petr",reason:"Spring prices",operationId:"8b0e6a52-3c1f-4d2e-9a7b-1f2e3d4c5b6a"};
const people=(id:string,min=1500)=>({id,campaignId:"preseason",currency:"EUR",startsAt:0,endsAt:null,topupsEnabled:true,
  minimumTopupMinor:1000,foundingBadgeLimit:0,tiers:[{id:"people-standard",throughOrdinal:null,minimumMinor:min}]});

test("a new price list replaces the active one in one import, with an audit row", () => {
  const sql=new DatabaseSync(":memory:");
  for(const f of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${f}`,"utf8"));
  sql.exec(pricingActivationSql({pricing:people("people-eur-v2"),now:5,audit}));
  assert.deepEqual(sql.prepare("SELECT id FROM pricing_versions WHERE campaign_id='preseason' AND active=1").all().map(r=>r.id),["people-eur-v2"]);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='pricing.activated'").get()?.n,1);
  assert.throws(()=>sql.exec(pricingActivationSql({pricing:people("people-eur-v2"),now:6,audit:{...audit,operationId:"9b0e6a52-3c1f-4d2e-9a7b-1f2e3d4c5b6a"}})),/UNIQUE|constraint/i,"an id is used once");
  assert.deepEqual(sql.prepare("SELECT id FROM pricing_versions WHERE campaign_id='preseason' AND active=1").all().map(r=>r.id),["people-eur-v2"],"a refused reuse deactivates nothing");
  sql.exec(pricingActivationSql({pricing:people("preseason-o-brien"),now:7,audit:{operator:"O'Brien",reason:"x'); DROP TABLE accounts;--",operationId:"7b0e6a52-3c1f-4d2e-9a7b-1f2e3d4c5b6a"}}));
  assert.ok(sql.prepare("SELECT count(*) AS n FROM accounts").get(),"quotes stay text");
});

test("invalid or below-EUR-10 price lists are refused before anything is written", () => {
  assert.throws(()=>parsePricing(people("people-eur-v3",500)),/below EUR 10/);
  assert.throws(()=>parsePricing({...people("x"),tiers:[]}),/Invalid price list/);
  assert.throws(()=>parsePricing(people("Bad Id")),/lowercase/);
  assert.throws(()=>parsePricing({...people("people-eur-v9"),campaignId:"people-launch"}),/Only these campaigns/);
  assert.throws(()=>parsePricing({...people("typo-v1"),campaignId:"preseasn"}),/Only these campaigns/);
});
