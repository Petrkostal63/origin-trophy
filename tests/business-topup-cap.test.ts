import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { BusinessCheckoutService, DAY_MS, CHECKOUT_SETTLE_MS, type CheckoutOrder, type CheckoutProvider } from "../lib/business/checkout.ts";
import { BusinessTopupService } from "../lib/business/topup.ts";
import { TopupCapService, topupCapStanding } from "../lib/business/topup-cap.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "../lib/business/payment-terms.ts";
import { launchPricing } from "../lib/preseason/rules.ts";
import { PaymentReconciler, type ProviderPayment, type ReconcileOrder } from "../lib/preseason/reconcile.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The daily cap on top-ups (founder decision, issue #6, 2026-10-05): 3 per
 * company per rolling day counting confirmed and still-in-flight top-up orders;
 * a time-limited, audited, operator-only exception raises it. What is under
 * test: the count (confirmed, in flight, settling, closed unpaid, aged out), the
 * statement itself (race-safe), the effective cap with an exception only inside
 * its window, and the grant's authorization, limits and idempotent audit row.
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}

function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {
      bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; },
    };
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

const NOW=1_800_000_000_000;
let ids=0;
const newId=()=>`id-${++ids}`;
const terms={termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION};
const provider:CheckoutProvider={mode:"test",async create(order:CheckoutOrder) {
  return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/c/${order.id}`};
}};
const paid=(orderId:string,amount:number,more:Partial<ProviderPayment>={}):ProviderPayment=>
  ({orderId,companyId:null,checkoutId:`cs_test_${orderId}`,currency:"EUR",receivedMinor:amount,refundedMinor:0,disputes:[],paidAt:NOW+1000,closed:false,...more});
const count=(sql:DatabaseSync,from:string)=>(sql.prepare(`SELECT COUNT(*) AS n FROM ${from}`).get() as {n:number}).n;
const rows=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>sql.prepare(query).all(...values).map(row=>({...row}));
const refusal=(result:{status:string;reason?:string})=>result.status==="rejected"?result.reason:result.status;

function setup({nativeClock=false}={}) {
  const sql=migratedDatabase();
  const clock={value:NOW};
  if(!nativeClock)installDatabaseClock(sql,()=>clock.value);
  const db=adapter(sql);
  const payments=new Map<string,ProviderPayment>();
  const reconciler=new PaymentReconciler(db,newId);
  const fetch=async(order:ReconcileOrder&{providerCheckoutId:string})=>{
    const reading=structuredClone(payments.get(order.id)!);
    return {...reading,companyId:reading.companyId??order.companyId};
  };
  /** An approved, verified, rankable Business with an owner who holds the company's claim. */
  const company=(id:string)=>{
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at)
      VALUES (?,'password',?,?,1,1,1)`).run(`owner-${id}`,`owner-${id}@p.test`,`owner-${id}@p.test`);
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
      VALUES (?,?,?,?,?,?,'CZ','Manufacturing','',1,'verified')`).run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,`${id}.test`);
    sql.prepare("UPDATE companies SET ranking_eligible=1 WHERE id=?").run(id);
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
      verification_state,moderation_state,ranking_eligible,created_at,updated_at)
      VALUES (?,'business',?,?,'CZ','Manufacturing','active','published','verified','clear',0,1,1)`).run(id,id,id);
    sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(id,id);
    sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,revision,updated_at)
      VALUES (?,?,?,'accepted',1,'v1',1,1)`).run(`app-${id}`,id,`owner-${id}`);
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,'owner',1)").run(id,`owner-${id}`);
    sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
      VALUES (?,?,?,?,1,1)`).run(id,`owner-${id}`,`${id}.test`,`owner@${id}.test`);
  };
  const operator=(id:string,{workEmail=true,disabled=false}={})=>{
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,disabled_at,created_at)
      VALUES (?,'password',?,?,1,?,?,1)`).run(id,`${id}@p.test`,`${id}@p.test`,workEmail?1:null,disabled?1:null);
    sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES (?,'operator',1)").run(id);
  };
  const entry=new BusinessCheckoutService(db,newId);
  const topup=new BusinessTopupService(db,newId);
  const caps=new TopupCapService(db);
  const body={companyId:"acme",amountMinor:1000,...terms};
  /** A company with a CONFIRMED entry, paid through the real checkout and reconciler. */
  const entered=async(id:string,amount=2500)=>{
    company(id);
    const result=await entry.start(`owner-${id}`,{companyId:id,amountMinor:amount,...terms},NOW,provider);
    if(result.status!=="created")throw new Error(`entry not created: ${JSON.stringify(result)}`);
    payments.set(result.orderId,paid(result.orderId,amount));
    await reconciler.reconcile({providerEventId:`evt_entry_${id}`,orderId:result.orderId,mode:"test",observedAt:NOW+2000,now:NOW+3000},fetch);
    return result.orderId;
  };
  /** A started top-up and its confirmed payment, through the real service and reconciler. */
  const confirmedTopup=async(id:string,at:number,amount=1000)=>{
    clock.value=NOW+at;
    const result=await topup.start(`owner-${id}`,{companyId:id,amountMinor:amount,...terms},NOW+at,provider);
    if(result.status!=="created")throw new Error(`top-up not created: ${JSON.stringify(result)}`);
    payments.set(result.orderId,paid(result.orderId,amount,{paidAt:NOW+at+1000}));
    await reconciler.reconcile({providerEventId:`evt_${result.orderId}`,orderId:result.orderId,mode:"test",observedAt:NOW+at+2000,now:NOW+at+3000},fetch);
    return result.orderId;
  };
  /** A top-up order written directly: one in flight or confirmed landing from elsewhere. */
  const seed=(id:string,companyId:string,o:{createdAt:number;expiresAt:number;closedAt?:number|null;checkout?:string|null;confirmed?:boolean})=>{
    sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
      pricing_version_id,pricing_tier_id,provider_checkout_id,provider_closed_at,created_at,expires_at)
      VALUES (?,?,?,'preseason','test','topup',1000,1000,'EUR','preseason-eur-v1','topup',?,?,?,?)`)
      .run(id,companyId,companyId,o.checkout===undefined?`cs_${id}`:o.checkout,o.closedAt??null,o.createdAt,o.expiresAt);
    if(o.confirmed)sql.prepare(`INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,occurred_at,recorded_at,payload_hash)
      VALUES (?,?,?,1,'confirmed',1000,0,1,1,'h')`).run(`ev-${id}`,`pev-${id}`,id);
  };
  const grant=(accountId:string,companyId:string,requestId:string,extra:Partial<{cap:unknown;hours:unknown;note:unknown}>={},at=NOW+60_000)=>
    caps.grant(accountId,{companyId,cap:5,hours:24,note:"Agreed with the company by phone",requestId,...extra},at);
  const start=(at:number,companyId="acme",amountMinor=1000)=>{
    clock.value=NOW+at;
    return topup.start(`owner-${companyId}`,{companyId,amountMinor,...terms},NOW+at,provider);
  };
  const left=async(at:number,companyId="acme")=>{
    const quote=await topup.quote(`owner-${companyId}`,companyId,NOW+at);
    return quote.status==="ok"&&quote.value.status==="quotable"?quote.value.dailyLeft:quote.status==="ok"?quote.value.status:quote.reason;
  };
  return {sql,db,clock,company,operator,entry,topup,caps,body,entered,confirmedTopup,seed,grant,start,left,payments};
}

test("three confirmed top-ups, then the fourth is refused topup_daily_cap in quote, start and preview with nothing written; the rolling window frees it; the entry is unaffected",async()=>{
  const {sql,clock,topup,entry,entered,confirmedTopup,body,start,left}=setup();
  try {
    await entered("acme");
    assert.equal(await left(59_000),3);
    for(const [i,at] of [60_000,61_000,62_000].entries()){
      assert.equal(await left(at-500),3-i);
      await confirmedTopup("acme",at);
    }
    assert.deepEqual(await topup.quote("owner-acme","acme",NOW+70_000),{status:"ok",value:{status:"topup_daily_cap",cap:3,used:3},roleMayPay:true});
    const orders=count(sql,"payment_orders"),audits=count(sql,"audit_events");
    const refused=await start(70_000);
    assert.equal(refusal(refused),"topup_daily_cap");
    assert.deepEqual(refused.status==="rejected"&&refused.quote,{status:"topup_daily_cap",cap:3,used:3});
    assert.equal(refusal(await topup.preview("owner-acme",body,NOW+70_000)),"topup_daily_cap");
    assert.equal(count(sql,"payment_orders"),orders,"no order for the refused top-up");
    assert.equal(count(sql,"audit_events"),audits,"and no payment.topup_started audit for it");
    // Rolling, from each order's created_at (created_at>now-day): a millisecond before 24h the first is still inside; at 24h it has aged out and one place is free.
    assert.equal(refusal(await start(60_000+DAY_MS-1)),"topup_daily_cap");
    assert.equal((await start(60_000+DAY_MS)).status,"created");
    // The entry checkout is not subject to the cap: remove the entry and start a new one with three top-ups on record.
    sql.exec("PRAGMA foreign_keys=OFF");
    sql.prepare("DELETE FROM founding_entries WHERE company_id='acme'").run();
    sql.exec("PRAGMA foreign_keys=ON");
    // The independent entry assertion uses its own earlier snapshot consistently.
    clock.value=NOW+70_000;
    const reentry=await entry.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+70_000,provider);
    assert.notEqual(reentry.status,"rejected","three top-ups never block an entry checkout (the entry statement has no top-up cap)");
  } finally {sql.close();}
});

test("what counts, precisely: confirmed, open and settling orders count; closed-unpaid, long-expired and aged-out ones do not; another company or mode never does",async()=>{
  const {sql,db,entered,seed,company}=setup();
  try {
    await entered("acme");
    company("other");
    const used=async(at:number)=>(await topupCapStanding(db,"acme",NOW+at)).used;
    const base=NOW+100_000;
    seed("t-confirmed","acme",{createdAt:base,expiresAt:base+1000,closedAt:base+500,confirmed:true});
    assert.equal(await used(110_000),1,"confirmed counts even though its session is closed");
    seed("t-open","acme",{createdAt:base+1,expiresAt:base+10*CHECKOUT_SETTLE_MS});
    assert.equal(await used(110_000),2,"open (unpaid, still holding) counts");
    seed("t-open-nosession","acme",{createdAt:base+2,expiresAt:base+10*CHECKOUT_SETTLE_MS,checkout:null});
    assert.equal(await used(110_000),3,"open with its session still being created counts");
    seed("t-closed","acme",{createdAt:base+3,expiresAt:base+3_600_000,closedAt:base+4});
    assert.equal(await used(110_000),3,"closed without confirmed money does not count");
    // Expired: settling counts for the settling window, then frees its place.
    seed("t-settling","acme",{createdAt:base+5,expiresAt:base+1000});
    assert.equal(await used(101_010),4,"expired but inside the settling window: a late payment may still be confirmed");
    assert.equal(await used(101_000+CHECKOUT_SETTLE_MS),3,"past the settling window it no longer counts");
    seed("t-expired-nosession","acme",{createdAt:base+6,expiresAt:base+1000,checkout:null});
    assert.equal(await used(101_010),4,"expired with no session cannot be paid: not counted");
    // Rolling day, company and mode scoping.
    seed("t-other","other",{createdAt:base,expiresAt:base+1000,confirmed:true});
    assert.equal(await used(110_000),4,"another company's top-ups never count");
    sql.prepare("UPDATE payment_orders SET mode='live' WHERE id='t-confirmed'").run();
    assert.equal(await used(110_000),3,"only this campaign mode counts");
    assert.equal(count(sql,"payment_orders WHERE kind='entry'"),1,"the entry is never counted");
  } finally {sql.close();}
});

test("a paid top-up later refunded still counts; an open top-up counts and is resumed, never duplicated; closing it unpaid gives the place back",async()=>{
  const {sql,topup,entered,confirmedTopup,start,left,payments,db}=setup();
  try {
    await entered("acme");
    const first=await confirmedTopup("acme",60_000);
    payments.set(first,paid(first,1000,{refundedMinor:1000}));
    await new PaymentReconciler(db,newId).reconcile({providerEventId:"evt_refund",orderId:first,mode:"test",observedAt:NOW+65_000,now:NOW+66_000},
      async(order:ReconcileOrder&{providerCheckoutId:string})=>({...structuredClone(payments.get(order.id)!),companyId:order.companyId}));
    await confirmedTopup("acme",61_000);
    assert.equal(await left(62_000),1,"the refunded payment is still one of today's successful top-ups");
    const third=await start(63_000);
    assert.equal(third.status,"created","the third is in flight (unpaid)");
    if(third.status!=="created")throw new Error("unreachable");
    assert.equal(await left(64_000),0,"none left: the open one is in the count");
    assert.equal((await start(65_000)).status,"resumed","an open top-up can still be continued");
    assert.equal(refusal(await start(65_500,"acme",2000)),"quote_changed","a different amount is not a new top-up");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),3);
    sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+66_000,third.orderId);
    assert.equal(await left(67_000),1,"closed unpaid: its place is free again");
    assert.equal((await start(68_000)).status,"created");
    void topup;
  } finally {sql.close();}
});

test("race: top-ups landing after the quote leave the statement to refuse the fourth, and nothing is written",async()=>{
  const {sql,db,entered,seed}=setup();
  try {
    await entered("acme");
    let release=()=>{}; let arrived=()=>{};
    const gate=new Promise<void>(resolve=>{release=resolve;});
    const reached=new Promise<void>(resolve=>{arrived=resolve;});
    const held:Database={prepare:query=>db.prepare(query),async batch<T>(statements:Statement[]) {arrived();await gate;return db.batch<T>(statements);}};
    const racing=new BusinessTopupService(held,newId).start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+60_000,provider);
    await reached;
    // The quote said there was room; now three confirmed top-ups land (another tab, another member).
    for(const id of ["late-1","late-2","late-3"])seed(id,"acme",{createdAt:NOW+30_000,expiresAt:NOW+31_000,closedAt:NOW+31_000,confirmed:true});
    release();
    const result=await racing;
    assert.equal(refusal(result),"topup_daily_cap");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),3,"the three late ones only: the refused statement wrote no order");
    assert.equal(count(sql,"payment_terms_acceptances"),1,"only the entry's terms acceptance");
    assert.equal(count(sql,"audit_events WHERE action='payment.topup_started'"),0);
  } finally {sql.close();}
});

test("an exception raises the cap, to its own number, only inside its window; an expired or not yet started one has no effect",async()=>{
  const {sql,entered,confirmedTopup,operator,grant,start,left}=setup();
  try {
    await entered("acme");operator("op");
    for(const at of [10_000,11_000,12_000])await confirmedTopup("acme",at);
    assert.equal(refusal(await start(20_000)),"topup_daily_cap");
    // Granted at NOW+60_000 for one hour with a cap of 5.
    assert.equal((await grant("op","acme","req-1",{hours:1})).status,"granted");
    assert.equal(await left(61_000),2);
    await confirmedTopup("acme",62_000);
    assert.equal(await left(63_000),1);
    const ends=60_000+3_600_000;
    assert.equal(await left(ends-1),1,"still active one millisecond before it ends");
    await confirmedTopup("acme",64_000);
    const sixth=await start(65_000);
    assert.equal(refusal(sixth),"topup_daily_cap");
    assert.deepEqual(sixth.status==="rejected"&&sixth.quote,{status:"topup_daily_cap",cap:5,used:5},"the quote states the cap in force");
    // ends_at is exclusive: from that instant the cap is 3 again, whatever was allowed under the exception.
    const expired=await start(ends);
    assert.equal(refusal(expired),"topup_daily_cap");
    assert.deepEqual(expired.status==="rejected"&&expired.quote,{status:"topup_daily_cap",cap:3,used:5});
    // Not yet started: no effect either. Inside its window the exception's own cap applies.
    sql.prepare("DELETE FROM company_topup_cap_exceptions").run();
    sql.prepare(`INSERT INTO company_topup_cap_exceptions(id,company_id,cap,starts_at,ends_at,granted_by,note,created_at)
      VALUES ('future','acme',9,?,?,'op','n',1)`).run(NOW+500_000,NOW+600_000);
    assert.equal(await left(499_999),"topup_daily_cap","not yet started: no effect");
    assert.equal(await left(500_000),4,"9 allowed, 5 used");
    assert.equal(await left(600_000),"topup_daily_cap","ended");
  } finally {sql.close();}
});

test("an exception is granted only by an operator who is not a member of the company; nothing is written otherwise",async()=>{
  const {sql,company,operator,grant,caps}=setup();
  try {
    company("acme");operator("op");operator("nomail",{workEmail:false});operator("off",{disabled:true});
    sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at) VALUES ('plain','password','plain','plain@p.test',1,1,1)").run();
    sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('owner-acme','operator',1)").run();
    const written=()=>[count(sql,"company_topup_cap_exceptions"),count(sql,"audit_events WHERE action='company.topup_cap_exception_granted'")];
    for(const who of ["plain","nomail","off","stranger"])
      assert.equal(refusal(await grant(who,"acme",`req-${who}`)),"forbidden",who);
    assert.equal(refusal(await grant("owner-acme","acme","req-own")),"own_company","an operator may not grant their own company");
    assert.equal(refusal(await grant("op","nope","req-nope")),"not_found");
    assert.deepEqual(written(),[0,0]);
    await assert.rejects(caps.nearCap("plain",NOW),/Platform access denied/);
    assert.equal((await grant("op","acme","req-ok")).status,"granted");
    assert.deepEqual(written(),[1,1]);
  } finally {sql.close();}
});

test("the grant requires a note and keeps to its maximums: cap 4..20, 1..168 hours, valid ids; the table enforces them too",async()=>{
  const {sql,company,operator,grant}=setup();
  try {
    company("acme");operator("op");
    const bad:[string,Partial<{cap:unknown;hours:unknown;note:unknown}>][]=[
      ["no note",{note:""}],["blank note",{note:"   "}],["note not text",{note:7}],["long note",{note:"x".repeat(2001)}],
      ["cap = default",{cap:3}],["cap below",{cap:0}],["cap above max",{cap:21}],["cap fraction",{cap:4.5}],["cap text",{cap:"5"}],
      ["no hours",{hours:0}],["too long",{hours:169}],["hours fraction",{hours:1.5}],["hours text",{hours:"24"}],
    ];
    for(const [name,extra] of bad)assert.equal(refusal(await grant("op","acme",`req-${name.replace(/ /g,"-")}`,extra)),"invalid_request",name);
    assert.equal(refusal(await grant("op","acme","bad id!")),"invalid_request");
    assert.equal(refusal(await grant("op","../acme","req-x")),"invalid_request");
    assert.equal(count(sql,"company_topup_cap_exceptions"),0);
    // The edges themselves are allowed.
    assert.equal((await grant("op","acme","req-min",{cap:4,hours:1})).status,"granted");
    assert.equal((await grant("op","acme","req-max",{cap:20,hours:168})).status,"granted");
    const insert=(cap:number,span:number,note="n")=>sql.prepare(`INSERT INTO company_topup_cap_exceptions(id,company_id,cap,starts_at,ends_at,granted_by,note,created_at)
      VALUES (?,'acme',?,1000,?,'op',?,1)`).run(`direct-${cap}-${span}-${note.length}`,cap,1000+span,note);
    assert.throws(()=>insert(21,1000),/CHECK/);assert.throws(()=>insert(3,1000),/CHECK/);
    assert.throws(()=>insert(5,604_800_001),/CHECK/);assert.throws(()=>insert(5,0),/CHECK/);assert.throws(()=>insert(5,1000,""),/CHECK/);
    assert.doesNotThrow(()=>insert(5,604_800_000));
  } finally {sql.close();}
});

test("the grant's audit row is written with it, once: repeating the request key changes nothing and keeps the first grant",async()=>{
  const {sql,company,operator,grant}=setup();
  try {
    company("acme");company("beta");operator("op");operator("op2");
    const first=await grant("op","acme","req-1",{note:"First note"});
    assert.deepEqual(first,{status:"granted",exceptionId:"topup-cap:req-1"});
    const again=await grant("op2","acme","req-1",{cap:9,hours:100,note:"Different"},NOW+120_000);
    assert.deepEqual(again,{status:"already_granted",exceptionId:"topup-cap:req-1"});
    assert.deepEqual(rows(sql,"SELECT id,company_id,cap,starts_at,ends_at,granted_by,note,created_at FROM company_topup_cap_exceptions"),
      [{id:"topup-cap:req-1",company_id:"acme",cap:5,starts_at:NOW+60_000,ends_at:NOW+60_000+24*3_600_000,granted_by:"op",note:"First note",created_at:NOW+60_000}]);
    const audit=rows(sql,"SELECT id,actor_id,action,target_id,details_json,created_at FROM audit_events WHERE action='company.topup_cap_exception_granted'");
    assert.equal(audit.length,1,"one audit row however often it is repeated");
    assert.equal(audit[0].id,"topup-cap-granted:topup-cap:req-1");
    assert.equal(audit[0].actor_id,"op");assert.equal(audit[0].target_id,"acme");
    assert.deepEqual(JSON.parse(audit[0].details_json as string),{exceptionId:"topup-cap:req-1",cap:5,startsAt:NOW+60_000,endsAt:NOW+60_000+24*3_600_000,note:"First note"});
    // The same key for another company is never reported as that company's grant.
    assert.equal(refusal(await grant("op","beta","req-1")),"invalid_request");
    assert.equal(count(sql,"company_topup_cap_exceptions"),1);
    // A new key is a new grant, with its own audit row.
    assert.equal((await grant("op","acme","req-2")).status,"granted");
    assert.equal(count(sql,"audit_events WHERE action='company.topup_cap_exception_granted'"),2);
  } finally {sql.close();}
});

test("the operator list shows companies at or one below their cap, or holding an exception, fullest first; empty when none",async()=>{
  const {sql,caps,company,operator,seed,grant}=setup();
  try {
    operator("op");
    sql.prepare("INSERT INTO pricing_versions(id,campaign_id,config_json,active,created_at) VALUES ('preseason-eur-v1','preseason',?,1,1)").run(JSON.stringify(launchPricing));
    assert.deepEqual(await caps.nearCap("op",NOW+100_000),[],"empty state");
    company("full");company("near");company("low");company("excepted");
    const at=NOW+50_000;
    for(const [id,n] of [["full",3],["near",2],["low",1]] as const)
      for(let i=0;i<n;i++)seed(`${id}-${i}`,id,{createdAt:at+i,expiresAt:at+1000,closedAt:at+1000,confirmed:true});
    await grant("op","excepted","req-x",{cap:6},NOW+60_000);
    const list=await caps.nearCap("op",NOW+100_000);
    assert.deepEqual(list.map(row=>[row.companyId,row.used,row.cap,row.exceptionCap]),
      [["full",3,3,null],["near",2,3,null],["excepted",0,6,6]]);
    assert.equal(list[2].exceptionEndsAt,NOW+60_000+24*3_600_000);
    // Once the exception ends it drops off the list.
    assert.deepEqual((await caps.nearCap("op",NOW+60_000+24*3_600_000)).map(row=>row.companyId),[]);
    assert.ok(sql);
  } finally {sql.close();}
});


test("delayed winning INSERT uses database time: exception works before expiry but rejects at and after expiry without dependent writes",async()=>{
  for(const offset of [-1,0,1]){
    const {sql,db,clock,entered,operator,grant,seed}=setup();
    try {
      await entered("acme");operator("op");
      const submitted=NOW+60_000,end=submitted+100;
      for(let i=0;i<3;i++)seed("paid-"+i,"acme",{createdAt:submitted-100-i,expiresAt:submitted-50,closedAt:submitted-50,confirmed:true});
      await grant("op","acme","expiry",{cap:5,hours:1},end-3_600_000);
      clock.value=submitted;
      let providerCalls=0;
      const recording:CheckoutProvider={mode:"test",async create(order){providerCalls++;return provider.create(order);}};
      const delayed:Database={prepare:q=>db.prepare(q),async batch<T>(statements:Statement[]){clock.value=end+offset;return db.batch<T>(statements);}};
      const result=await new BusinessTopupService(delayed,newId).start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},submitted,recording);
      if(offset<0){
        assert.equal(result.status,"created");assert.equal(providerCalls,1);
        assert.equal(count(sql,"payment_orders WHERE kind='topup'"),4);
      }else{
        assert.equal(refusal(result),"topup_daily_cap");
        assert.deepEqual(result.status==="rejected"&&result.quote,{status:"topup_daily_cap",used:3,cap:3});
        assert.equal(count(sql,"payment_orders WHERE kind='topup'"),3);
        assert.equal(count(sql,"payment_terms_acceptances"),1,"entry terms only");
        assert.equal(count(sql,"audit_events WHERE action='payment.topup_started'"),0);
        assert.equal(providerCalls,0);
      }
    }finally{sql.close();}
  }
});

test("native SQLite clock rejects an exception that expires while the batch waits, without any provider call",async()=>{
  const {sql,db,entered,operator,grant,seed}=setup({nativeClock:true});
  try {
    await entered("acme");operator("op");
    const submitted=Date.now(),end=submitted+200;
    for(let i=0;i<3;i++)seed("native-paid-"+i,"acme",{createdAt:submitted-100-i,expiresAt:submitted-50,closedAt:submitted-50,confirmed:true});
    await grant("op","acme","native-expiry",{cap:5,hours:1},end-3_600_000);
    let executed=0,providerCalls=0;
    const recording:CheckoutProvider={mode:"test",async create(order){providerCalls++;return provider.create(order);}};
    const delayed:Database={prepare:q=>db.prepare(q),async batch<T>(statements:Statement[]){
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,end-Date.now()+50)));
      executed=Date.now();return db.batch<T>(statements);
    }};
    const result=await new BusinessTopupService(delayed,newId).start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},submitted,recording);
    assert.ok(executed>=end);
    assert.equal(refusal(result),"topup_daily_cap");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),3);
    assert.equal(count(sql,"payment_terms_acceptances"),1);
    assert.equal(count(sql,"audit_events WHERE action='payment.topup_started'"),0);
    assert.equal(providerCalls,0);
  }finally{sql.close();}
});

test("a conflicting audit ID rolls the whole exception grant back instead of silently omitting its audit",async()=>{
  const {sql,company,operator,grant}=setup();
  try {
    company("acme");operator("op");
    sql.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,NULL,'unrelated.fixture','acme','{}',1)")
      .run("topup-cap-granted:topup-cap:audit-collision");
    await assert.rejects(grant("op","acme","audit-collision"),/UNIQUE/);
    assert.equal(count(sql,"company_topup_cap_exceptions"),0);
    assert.equal(count(sql,"audit_events WHERE action='company.topup_cap_exception_granted'"),0);
    assert.equal(count(sql,"audit_events WHERE action='unrelated.fixture'"),1);
  }finally{sql.close();}
});

test("any audit insertion failure rolls the exception back and is not swallowed",async()=>{
  const {sql,company,operator,grant}=setup();
  try {
    company("acme");operator("op");
    sql.exec("CREATE TRIGGER reject_cap_audit BEFORE INSERT ON audit_events WHEN NEW.action='company.topup_cap_exception_granted' BEGIN SELECT RAISE(ABORT,'fixture audit unavailable'); END");
    await assert.rejects(grant("op","acme","audit-failure"),/fixture audit unavailable/);
    assert.equal(count(sql,"company_topup_cap_exceptions"),0);
    assert.equal(count(sql,"audit_events WHERE action='company.topup_cap_exception_granted'"),0);
  }finally{sql.close();}
});

test("concurrent grant retries retain one canonical exception and matching audit, returning granted then already_granted",async()=>{
  const {sql,db,company,operator}=setup();
  try {
    company("acme");operator("op");operator("op2");
    let arrivals=0,release=()=>{};
    const gate=new Promise<void>(resolve=>{release=resolve;});
    let writer:Promise<unknown>=Promise.resolve();
    const serial:Database={prepare:q=>db.prepare(q),async batch<T>(statements:Statement[]){
      arrivals++;if(arrivals===2)release();await gate;
      const result=writer.then(()=>db.batch<T>(statements));
      writer=result.then(()=>undefined,()=>undefined);return result;
    }};
    const service=new TopupCapService(serial);
    const body={companyId:"acme",cap:5,hours:1,note:"Original agreement",requestId:"concurrent"};
    const results=await Promise.all([service.grant("op",body,NOW),service.grant("op2",{...body,cap:9,note:"Later retry"},NOW+1)]);
    assert.deepEqual(results.map(result=>result.status),["granted","already_granted"]);
    assert.equal(count(sql,"company_topup_cap_exceptions"),1);
    assert.equal(count(sql,"audit_events WHERE action='company.topup_cap_exception_granted'"),1);
    const grantRow=rows(sql,"SELECT cap,granted_by,note FROM company_topup_cap_exceptions")[0];
    const audit=rows(sql,"SELECT actor_id,details_json FROM audit_events WHERE action='company.topup_cap_exception_granted'")[0];
    assert.equal(grantRow.cap,5);assert.equal(grantRow.granted_by,"op");
    assert.equal(audit.actor_id,"op");assert.equal(JSON.parse(audit.details_json as string).note,grantRow.note);
  }finally{sql.close();}
});

test("an existing exception with a missing or altered canonical audit cannot be reported as an accepted replay",async()=>{
  for(const alter of ["DELETE FROM audit_events WHERE action='company.topup_cap_exception_granted'","UPDATE audit_events SET details_json='{}' WHERE action='company.topup_cap_exception_granted'"]){
    const {sql,company,operator,grant}=setup();
    try {
      company("acme");operator("op");await grant("op","acme","corrupt-audit");sql.exec(alter);
      await assert.rejects(grant("op","acme","corrupt-audit"),/Top-up cap audit invariant failed/);
      assert.equal(count(sql,"company_topup_cap_exceptions"),1,"no new grant or altered exception");
    }finally{sql.close();}
  }
});
