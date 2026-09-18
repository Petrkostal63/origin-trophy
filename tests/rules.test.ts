import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateBoard, quoteEntry, launchPricing, podiumChanged, type Company, type Order, type PaymentEvent } from "../lib/preseason/rules.ts";
import { authorizeCompany, transitionApplication, normalizeCompanyDomain } from "../lib/preseason/authorization.ts";
const scope={campaignId:"preseason",mode:"test" as const,currency:"EUR"};
const companies:Company[]=["a","b","c","d"].map(id=>({id,slug:id,name:id,country:"CZ",sector:"Technology",summary:"",verification:"verified",rankingEligible:true}));
function order(id:string,companyId:string,amountMinor:number,kind:Order["kind"]="entry"):Order {
  return {id,companyId,amountMinor,supportMinor:kind==="advertising"?0:amountMinor,kind,...scope};
}
function event(o:Order,sequence=1,reversedMinor=0,time=100):PaymentEvent {
  return {id:o.id+sequence,providerEventId:"provider-"+o.id+sequence,orderId:o.id,sequence,kind:reversedMinor?"refunded":"confirmed",confirmedMinor:o.amountMinor,reversedMinor,occurredAt:time,recordedAt:time,payloadHash:"hash-"+sequence};
}
test("founding prices use paid company order; boundary counts and campaign checks",()=>{
  for(const[count,minimum]of [[0,2500],[9,2500],[10,5000],[49,5000],[50,10000]])
    assert.equal(quoteEntry(launchPricing,count,1).minimumMinor,minimum);
  assert.equal(quoteEntry(launchPricing,11,1).foundingSpotsRemaining,0);
  assert.throws(()=>quoteEntry(launchPricing,-1,1));
  assert.throws(()=>quoteEntry({...launchPricing,endsAt:100},0,100));
  assert.throws(()=>quoteEntry({...launchPricing,tiers:[{id:"bad",throughOrdinal:1,minimumMinor:0}]},0,1));
});
test("higher paid support outranks early founder; ads and test money never pollute live scope",()=>{
  const a=order("a","a",2500),b=order("b","b",5000),ad=order("ad","a",100000,"advertising");
  const board=calculateBoard(companies,[a,b,ad],[event(a),event(b),event(ad)],scope);
  assert.deepEqual(board.map(x=>[x.id,x.supportMinor]),[["b",5000],["a",2500]]);
  assert.equal(calculateBoard(companies,[a,b],[event(a),event(b)],{...scope,mode:"live"}).length,0);
});
test("topups, partial refunds, full disputes, stale delivery and ties are deterministic",()=>{
  const a=order("a","a",2500),top=order("top","a",2500,"topup"),b=order("b","b",5000);
  const initial=[event(a,1,0,10),event(b,1,0,20),event(top,1,0,30)];
  assert.deepEqual(calculateBoard(companies,[a,top,b],initial,scope).map(x=>x.id),["b","a"]);
  const refund=event(b,2,1000,40);
  assert.equal(calculateBoard(companies,[a,top,b],[...initial,refund],scope)[0].id,"a");
  const stale={...event(b,1,0,20),recordedAt:90};
  assert.equal(calculateBoard(companies,[a,top,b],[...initial,refund,stale],scope)[1].supportMinor,4000);
  assert.equal(calculateBoard(companies,[b],[event(b),event(b,2,5000,110)],scope).length,0);
});
test("replays cannot double credit; conflict, overflow and excessive reversal fail",()=>{
  const a=order("a","a",2500),e=event(a);
  assert.equal(calculateBoard(companies,[a],[e,e],scope)[0].supportMinor,2500);
  assert.throws(()=>calculateBoard(companies,[a],[e,{...e,reversedMinor:1}],scope));
  assert.throws(()=>calculateBoard(companies,[a],[event(a,2,2501)],scope));
  assert.throws(()=>calculateBoard(companies,[{...a,amountMinor:Number.MAX_SAFE_INTEGER+1}],[e],scope));
});
test("unapproved and suspended companies cannot enter board",()=>{
  const a=order("a","a",2500);
  assert.equal(calculateBoard([{...companies[0],verification:"pending"}],[a],[event(a)],scope).length,0);
  assert.equal(calculateBoard([{...companies[0],rankingEligible:false}],[a],[event(a)],scope).length,0);
});
test("podium detection ignores support-only and below-podium changes",()=>{
  const orders=companies.map((c,i)=>order(c.id,c.id,10000-i*1000));
  const board=calculateBoard(companies,orders,orders.map(o=>event(o)),scope);
  assert.equal(podiumChanged(board,board.map(c=>({...c,supportMinor:c.supportMinor+1}))),false);
  assert.equal(podiumChanged(board,[board[1],board[0],board[2],board[3]]),true);
});
test("verified membership gates writes and company review transitions",()=>{
  const identity={accountId:"owner",workEmailVerifiedAt:1,disabledAt:null};
  const member={accountId:"owner",companyId:"a",role:"owner"} as const;
  // Standing is now the company-scoped claim rather than the account-level
  // timestamp. That is strictly narrower: the old check said "this account
  // proved some company mailbox", this one says "it proved THIS company's".
  const claim={companyId:"a",accountId:"owner",verifiedAt:1};
  assert.throws(()=>authorizeCompany(null,null,"a",true,claim));
  assert.throws(()=>authorizeCompany(identity,member,"a",true,null),
    "no claim for this company is no company access");
  assert.throws(()=>authorizeCompany(identity,member,"a",true,{...claim,companyId:"b"}),
    "a claim proving another company is not proof of this one");
  assert.throws(()=>authorizeCompany(identity,member,"a",true,{...claim,accountId:"someone-else"}),
    "somebody else's claim is not proof of this account");
  assert.throws(()=>authorizeCompany({...identity,disabledAt:5},member,"a",true,claim));
  assert.throws(()=>authorizeCompany(identity,{accountId:"owner",companyId:"b",role:"owner"},"a",true,claim));
  assert.throws(()=>authorizeCompany(identity,{accountId:"owner",companyId:"a",role:"viewer"},"a",true,claim));
  // The account-level timestamp no longer decides company access on its own, so
  // an owner who has started claiming a second company keeps the one they proved.
  assert.equal(authorizeCompany({...identity,workEmailVerifiedAt:null},
    {accountId:"owner",companyId:"a",role:"admin"},"a",true,claim).accountId,"owner");
  assert.equal(authorizeCompany(identity,{accountId:"owner",companyId:"a",role:"admin"},"a",true,claim).accountId,"owner");
  assert.throws(()=>transitionApplication("draft","accepted","company",true));
  assert.throws(()=>transitionApplication("draft","submitted","company",false));
  assert.equal(transitionApplication("under_review","accepted","reviewer",true),"accepted");
  assert.equal(normalizeCompanyDomain(" EXAMPLE.COM "),"example.com");
  assert.throws(()=>normalizeCompanyDomain("https://evil.com/path"));
});
