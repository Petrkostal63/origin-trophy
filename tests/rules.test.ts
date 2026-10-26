import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateBoard, quoteEntry, launchPricing, podiumChanged, type Company, type Order, type PaymentEvent } from "../lib/preseason/rules.ts";
import { authorizeCompany, canWriteAsRole, transitionApplication, normalizeCompanyDomain, WRITE_ROLES, type Role } from "../lib/preseason/authorization.ts";
const ALL:ReadonlySet<string>=new Set(["a","b","c","d"]);
const scope={campaignId:"preseason",mode:"test" as const,currency:"EUR"};
const companies:Company[]=["a","b","c","d"].map(id=>({id,slug:id,name:id,country:"CZ",sector:"Technology",summary:"",website:null,verification:"verified",rankingEligible:true}));
function order(id:string,companyId:string,amountMinor:number,kind:Order["kind"]="entry"):Order {
  return {id,companyId,amountMinor,supportMinor:kind==="advertising"?0:amountMinor,kind,...scope};
}
function event(o:Order,sequence=1,reversedMinor=0,time=100):PaymentEvent {
  return {id:o.id+sequence,providerEventId:"provider-"+o.id+sequence,orderId:o.id,sequence,kind:reversedMinor?"refunded":"confirmed",confirmedMinor:o.amountMinor,reversedMinor,occurredAt:time,recordedAt:time,payloadHash:"hash-"+sequence};
}
test("founding prices use paid company order; boundary counts and campaign checks",()=>{
  for(const[count,minimum]of [[0,2500],[9,2500],[10,5000],[49,5000],[50,5000],[99,5000],[100,10000]])
    assert.equal(quoteEntry(launchPricing,count,1).minimumMinor,minimum);
  assert.equal(quoteEntry(launchPricing,11,1).foundingSpotsRemaining,0);
  assert.throws(()=>quoteEntry(launchPricing,-1,1));
  assert.throws(()=>quoteEntry({...launchPricing,endsAt:100},0,100));
  assert.throws(()=>quoteEntry({...launchPricing,tiers:[{id:"bad",throughOrdinal:1,minimumMinor:0}]},0,1));
});
test("launch tiers by company ordinal: 1-10 EUR 25, 11-100 EUR 50, 101 onward EUR 100 (founder decision 2026-10-05)",()=>{
  // The ordinal is the number of paid companies plus one, so company N is quoted at N-1 paid.
  const forCompany=(ordinal:number)=>quoteEntry(launchPricing,ordinal-1,1);
  for(const [ordinal,minimum,tier] of [[1,2500,"founding-ten"],[10,2500,"founding-ten"],[11,5000,"early-founders"],
    [50,5000,"early-founders"],[51,5000,"early-founders"],[100,5000,"early-founders"],[101,10000,"standard"],[1000,10000,"standard"]] as const) {
    const quote=forCompany(ordinal);
    assert.equal(quote.minimumMinor,minimum,`company ${ordinal}`);
    assert.equal(quote.pricingTierId,tier,`company ${ordinal}`);
    assert.equal(quote.estimatedOrdinal,ordinal);
  }
  // The Founding Ten badge limit is unchanged by the tier change.
  assert.equal(launchPricing.foundingBadgeLimit,10);
  assert.equal(forCompany(10).foundingSpotsRemaining,1);
  assert.equal(forCompany(11).foundingSpotsRemaining,0);
  assert.deepEqual(launchPricing.tiers.map(tier=>tier.throughOrdinal),[10,100,null]);
});
test("higher paid support outranks early founder; ads and test money never pollute live scope",()=>{
  const a=order("a","a",2500),b=order("b","b",5000),ad=order("ad","a",100000,"advertising");
  const board=calculateBoard(companies,[a,b,ad],[event(a),event(b),event(ad)],scope,ALL);
  assert.deepEqual(board.map(x=>[x.id,x.supportMinor]),[["b",5000],["a",2500]]);
  assert.equal(calculateBoard(companies,[a,b],[event(a),event(b)],{...scope,mode:"live"},ALL).length,0);
});
test("topups, partial refunds, full disputes, stale delivery and ties are deterministic",()=>{
  const a=order("a","a",2500),top=order("top","a",2500,"topup"),b=order("b","b",5000);
  const initial=[event(a,1,0,10),event(b,1,0,20),event(top,1,0,30)];
  assert.deepEqual(calculateBoard(companies,[a,top,b],initial,scope,ALL).map(x=>x.id),["b","a"]);
  const refund=event(b,2,1000,40);
  assert.equal(calculateBoard(companies,[a,top,b],[...initial,refund],scope,ALL)[0].id,"a");
  const stale={...event(b,1,0,20),recordedAt:90};
  assert.equal(calculateBoard(companies,[a,top,b],[...initial,refund,stale],scope,ALL)[1].supportMinor,4000);
  assert.equal(calculateBoard(companies,[b],[event(b),event(b,2,5000,110)],scope,ALL).length,0);
});
test("a delayed entry cannot backdate the total reached by a later top-up",()=>{
  const a=order("a-entry","a",1000),top=order("a-topup","a",1000,"topup"),b=order("b-entry","b",2000);
  const delayed={...event(a,1,0,100),recordedAt:400};
  const paid=[delayed,event(top,1,0,300),event(b,1,0,200)];
  for(const events of [paid,[...paid].reverse(),[paid[1],paid[0],paid[2]]]) {
    const board=calculateBoard(companies,[a,top,b],events,scope,ALL);
    assert.deepEqual(board.map(row=>[row.id,row.supportMinor,row.attainedAt]),[["b",2000,200],["a",2000,300]]);
    // Delivery time is not the tie rule either: b keeps its provider attainment
    // even if its only payment is recorded after both of a's orders.
    assert.deepEqual(calculateBoard(companies,[a,top,b],events.map(e=>e.orderId===b.id?{...e,recordedAt:500}:e),scope,ALL)
      .map(row=>[row.id,row.attainedAt]),[["b",200],["a",300]]);
  }
});

test("a delayed contributing payment cannot backdate a total changed by a partial refund",()=>{
  const a=order("a-entry","a",2500),top=order("a-topup","a",2500,"topup"),b=order("b-entry","b",4000);
  const events=[{...event(a,1,0,100),recordedAt:500},event(top,1,0,300),event(top,2,1000,400),event(b,1,0,200)];
  assert.deepEqual(calculateBoard(companies,[a,top,b],events,scope,ALL).map(row=>[row.id,row.supportMinor,row.attainedAt]),
    [["b",4000,200],["a",4000,400]]);
});

test("stale lower sequences and accepted unchanged balances cannot move attainment or resurrect refunded credit",()=>{
  const a=order("a-entry","a",2000),b=order("b-entry","b",1000);
  const paid=[event(a,1,0,100),event(a,2,1000,400),event(b,1,0,300)];
  const expected=[["b",1000,300],["a",1000,400]];
  const stale={...event(a,1,0,900),id:"stale-a",providerEventId:"stale-provider-a",recordedAt:1000};
  const unchanged=event(a,3,1000,800);
  for(const events of [paid,[...paid,stale],[...paid,unchanged,stale]])
    assert.deepEqual(calculateBoard(companies,[a,b],events,scope,ALL).map(row=>[row.id,row.supportMinor,row.attainedAt]),expected);
});

test("refund and reinstatement attain the current total anew without restoring its old tie priority",()=>{
  const a=order("a-entry","a",2000),b=order("b-entry","b",2000);
  const paid=[event(a,1,0,100),event(b,1,0,200)];
  assert.deepEqual(calculateBoard(companies,[a,b],paid,scope,ALL).map(row=>[row.id,row.attainedAt]),[["a",100],["b",200]]);
  const refund=event(a,2,1000,300),restored={...event(a,3,0,400),kind:"reinstated" as const};
  assert.deepEqual(calculateBoard(companies,[a,b],[...paid,refund],scope,ALL).map(row=>[row.id,row.supportMinor,row.attainedAt]),
    [["b",2000,200],["a",1000,300]]);
  const reinstated=[...paid,refund,restored,{...restored,recordedAt:900}];
  assert.deepEqual(calculateBoard(companies,[a,b],reinstated,scope,ALL).map(row=>[row.id,row.supportMinor,row.attainedAt]),
    [["b",2000,200],["a",2000,400]]);
  // A later accepted sequence with an older provider clock still cannot undo
  // the chronology of the refund/reinstatement changes that came before it.
  const backdatedRefund={...event(a,4,2000,50),recordedAt:1000};
  const backdatedRestore={...event(a,5,0,80),kind:"reinstated" as const,recordedAt:1100};
  assert.deepEqual(calculateBoard(companies,[a,b],[...reinstated,backdatedRefund,backdatedRestore],scope,ALL)
    .map(row=>[row.id,row.supportMinor,row.attainedAt]),[["b",2000,200],["a",2000,400]]);
});

test("equal causal attainment uses stable ID; support totals and scope separation still take precedence",()=>{
  const a=order("a-entry","a",1000),top=order("a-topup","a",1000,"topup"),b=order("b-entry","b",2000),c=order("c-entry","c",3000);
  const ad=order("a-ad","a",100000,"advertising");
  const outside=[{...order("a-live","a",100000),mode:"live" as const},
    {...order("a-other-campaign","a",100000),campaignId:"other"},{...order("a-other-currency","a",100000),currency:"USD"}];
  const events=[{...event(a,1,0,100),recordedAt:400},event(top,1,0,300),event(b,1,0,300),event(c,1,0,900),event(ad,1,0,950),
    ...outside.map(o=>event(o,1,0,1000))];
  for(const members of [companies,[...companies].reverse()])
    assert.deepEqual(calculateBoard(members,[a,top,b,c,ad,...outside],[...events].reverse(),scope,ALL)
      .map(row=>[row.id,row.rank,row.supportMinor,row.attainedAt]),[["c",1,3000,900],["a",2,2000,300],["b",3,2000,300]]);
});

test("replays cannot double credit; conflict, overflow and excessive reversal fail",()=>{
  const a=order("a","a",2500),e=event(a);
  assert.equal(calculateBoard(companies,[a],[e,e],scope,ALL)[0].supportMinor,2500);
  assert.throws(()=>calculateBoard(companies,[a],[e,{...e,reversedMinor:1}],scope,ALL));
  assert.throws(()=>calculateBoard(companies,[a],[event(a,2,2501)],scope,ALL));
  assert.throws(()=>calculateBoard(companies,[{...a,amountMinor:Number.MAX_SAFE_INTEGER+1}],[e],scope,ALL));
});
test("unapproved and suspended companies cannot enter board",()=>{
  const a=order("a","a",2500);
  assert.equal(calculateBoard([{...companies[0],verification:"pending"}],[a],[event(a)],scope,ALL).length,0);
  assert.equal(calculateBoard([{...companies[0],rankingEligible:false}],[a],[event(a)],scope,ALL).length,0);
});
test("a company without a live founding entry is not listed, even with top-up credit; the ledger totals are untouched (founder 2026-10-05)",()=>{
  const a=order("a","a",2500),top=order("top","a",5000,"topup"),b=order("b","b",2500);
  const events=[event(a,1,0,10),event(top,1,0,20),event(b,1,0,30)];
  const listed=calculateBoard(companies,[a,top,b],events,scope,new Set(["a","b"]));
  assert.deepEqual(listed.map(x=>[x.id,x.supportMinor]),[["a",7500],["b",2500]]);
  // Entry removed (refunded in full or lost): the top-up credit stays on the ledger, but a is not listed and b moves up.
  const without=calculateBoard(companies,[a,top,b],[event(a,1,0,10),event(a,2,2500,15),event(top,1,0,20),event(b,1,0,30)],scope,new Set(["b"]));
  assert.deepEqual(without.map(x=>[x.id,x.rank]),[["b",1]]);
  assert.equal(calculateBoard(companies,[a,top],events.slice(0,2),scope,new Set()).length,0);
});
test("podium detection ignores support-only and below-podium changes",()=>{
  const orders=companies.map((c,i)=>order(c.id,c.id,10000-i*1000));
  const board=calculateBoard(companies,orders,orders.map(o=>event(o)),scope,ALL);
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
test("the write-role list is exactly owner and admin, and nothing else can write",()=>{
  assert.deepEqual([...WRITE_ROLES].sort(),["admin","owner"]);
  assert.equal(canWriteAsRole("owner"),true);
  assert.equal(canWriteAsRole("admin"),true);
  assert.equal(canWriteAsRole("viewer"),false);
});
test("a viewer may inspect company data but never write it, and a stranger reads nothing",()=>{
  const identity={accountId:"member",workEmailVerifiedAt:1,disabledAt:null};
  const claim={companyId:"a",accountId:"member",verifiedAt:1};
  for(const role of ["owner","admin","viewer"] as Role[]) {
    const member={accountId:"member",companyId:"a",role};
    // Read access (write=false) is open to every membership role, including
    // viewer: inspecting company data is not a write.
    assert.equal(authorizeCompany(identity,member,"a",false,claim).accountId,"member");
    // Write access is open to owner/admin only.
    if(canWriteAsRole(role))
      assert.equal(authorizeCompany(identity,member,"a",true,claim).accountId,"member");
    else
      assert.throws(()=>authorizeCompany(identity,member,"a",true,claim),
        `role ${role} must not be able to write`);
  }
  // No membership at all is no access, read or write.
  assert.throws(()=>authorizeCompany(identity,null,"a",false,claim));
  assert.throws(()=>authorizeCompany(identity,null,"a",true,claim));
  // A membership for a different company is not standing for this one, on
  // either path.
  const elsewhere={accountId:"member",companyId:"b",role:"owner" as const};
  assert.throws(()=>authorizeCompany(identity,elsewhere,"a",false,claim));
  assert.throws(()=>authorizeCompany(identity,elsewhere,"a",true,claim));
  // A disabled account is refused on the read path too - "may inspect" never
  // means an account that is not usable at all.
  const viewer={accountId:"member",companyId:"a",role:"viewer" as const};
  assert.throws(()=>authorizeCompany({...identity,disabledAt:9},viewer,"a",false,claim));
  // The company-scoped claim is required for reads as well as writes: company
  // access is one boundary, not a stricter write check layered on an open read.
  assert.throws(()=>authorizeCompany(identity,viewer,"a",false,null));
  assert.throws(()=>authorizeCompany(identity,viewer,"a",false,{...claim,companyId:"b"}));
});

test("open places per price tier count confirmed ordinals only; the last tier is open-ended",async()=>{
  const {tierAvailability}=await import("../lib/preseason/rules.ts");
  const tiers=[{from:1,through:10,minimumMinor:2500,badge:true},{from:11,through:100,minimumMinor:5000,badge:false},{from:101,through:null,minimumMinor:10000,badge:false}];
  assert.deepEqual(tierAvailability(tiers,[]),[10,90,null]);
  assert.deepEqual(tierAvailability(tiers,[1,2,3,11,12,150]),[7,88,null]);
  assert.deepEqual(tierAvailability(tiers,Array.from({length:12},(_,i)=>i+1)),[0,88,null],"never below zero");
});
