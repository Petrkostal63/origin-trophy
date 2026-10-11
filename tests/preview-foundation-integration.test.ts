import { test } from "node:test";
import assert from "node:assert/strict";
import { launchPricing, tiersOf, campaignOpen, quoteEntry, businessTopupMinimumMinor, calculateBoard, type Company, type Order, type PaymentEvent } from "../lib/preseason/rules.ts";
import { standings, surroundings } from "../lib/preseason/standings.ts";
import { siteBadge } from "../lib/site-badge.ts";

test("preview tier display preserves configured entry quotes and the accepted Business top-up floor",()=>{
  const pricing={...launchPricing,startsAt:100,endsAt:200};
  for(const tier of tiersOf(pricing)){
    assert.equal(quoteEntry(pricing,tier.from-1,100).minimumMinor,tier.minimumMinor);
    if(tier.through!==null)assert.equal(quoteEntry(pricing,tier.through-1,199).minimumMinor,tier.minimumMinor);
  }
  assert.equal(campaignOpen(pricing,99),false);
  assert.equal(campaignOpen(pricing,100),true);
  assert.equal(campaignOpen(pricing,199),true);
  assert.equal(campaignOpen(pricing,200),false);
  assert.throws(()=>quoteEntry(pricing,0,200));
  assert.equal(businessTopupMinimumMinor(pricing),1000);
  assert.equal(businessTopupMinimumMinor({...pricing,minimumTopupMinor:2000}),2000);
  assert.equal(pricing.minimumTopupMinor,100,"presentation must not mutate stored pricing");
});

test("preview standings and badges consume the accepted refund and stale-event ranking result",()=>{
  const companies:Company[]=["a","b"].map(id=>({id,slug:id,name:id,country:"CZ",sector:"Technology",summary:"",website:null,verification:"verified",rankingEligible:true}));
  const scope={campaignId:"preseason",mode:"test" as const,currency:"EUR"};
  const orders:Order[]=companies.map((c,i)=>({id:`order-${c.id}`,companyId:c.id,amountMinor:i===0?2500:2000,supportMinor:i===0?2500:2000,kind:"entry",...scope}));
  const events:PaymentEvent[]=orders.map((o,i)=>({id:`confirmed-${o.id}`,providerEventId:`provider-${o.id}`,orderId:o.id,sequence:1,kind:"confirmed",confirmedMinor:o.amountMinor,reversedMinor:0,occurredAt:100+i,recordedAt:100+i,payloadHash:`hash-${i}`}));
  const before=calculateBoard(companies,orders,events,scope,new Set(["a","b"]));
  assert.equal(before[0].id,"a");
  const refund:PaymentEvent={...events[0],id:"refund-a",providerEventId:"provider-refund-a",sequence:2,kind:"refunded",reversedMinor:1000,occurredAt:200,recordedAt:200,payloadHash:"hash-refund"};
  const stale={...events[0],recordedAt:300};
  const after=calculateBoard(companies,orders,[...events,refund,stale],scope,new Set(["a","b"]));
  assert.deepEqual(after.map(row=>[row.id,row.rank,row.supportMinor]),[["b",1,2000],["a",2,1500]]);
  const grouped=standings(after,row=>row.country);
  assert.equal(grouped[0].leader.id,"b");
  assert.equal(grouped[0].supportMinor,3500);
  assert.equal(surroundings(after,after[1]).gapMinor,500);
  assert.match(siteBadge({name:after[1].name,rank:after[1].rank,label:"Sponsored position"}),/Sponsored position #2/);
  assert.equal(calculateBoard(companies,orders,[...events,refund],{...scope,mode:"live"},new Set(["a","b"])).length,0,"test payments must not populate public live standings");
});
