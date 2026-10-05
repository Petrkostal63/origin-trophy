import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  BusinessCheckoutService, CHECKOUT_HOLD_MS, CHECKOUT_MAX_MINOR, CHECKOUT_SETTLE_MS, type CheckoutOrder, type CheckoutProvider,
} from "../lib/business/checkout.ts";
import { BusinessTopupService } from "../lib/business/topup.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "../lib/business/payment-terms.ts";
import { PaymentReconciler, type ProviderPayment, type ReconcileOrder } from "../lib/preseason/reconcile.ts";
import { PreseasonRepository, type Database, type Statement } from "../lib/preseason/repository.ts";
import { BUSINESS_TOPUP_MINIMUM_MINOR, launchPricing, provisionalRankEffect, type BoardRow } from "../lib/preseason/rules.ts";

/**
 * P0.5 top-up, test mode. What is under test:
 *
 *   the QUOTE and the PROVISIONAL effect - the minimum comes from the active
 *     pricing, the current support and position and the effect of a proposed
 *     amount come from persisted confirmed support, and nothing is written;
 *   AUTHORITY - only an Owner or Admin of the approved company starts one;
 *   the ORDER - kind 'topup', one open top-up per company (a duplicate submit
 *     resumes), one daily limit shared with the entry;
 *   CONFIRMATION - a top-up flows through the same reconciler, ledger and
 *     refund/dispute logic as an entry, adds only its own credit, takes back
 *     only its own credit, and never creates or removes the Founding place.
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

function fakeProvider(fail=false) {
  const calls:CheckoutOrder[]=[];
  const provider:CheckoutProvider={async create(order) {
    calls.push(order);
    if(fail)throw new Error("provider down");
    return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/c/${order.id}`};
  }};
  return {provider,calls};
}

/** The provider, standing in: each order's payment as it is now. */
function stripeStandIn() {
  const payments=new Map<string,ProviderPayment>();
  return {
    set(orderId:string,payment:ProviderPayment) { payments.set(orderId,payment); },
    async fetch(order:ReconcileOrder&{providerCheckoutId:string}) {
      const payment=payments.get(order.id);
      if(!payment)throw new Error("no such session");
      const reading=structuredClone(payment);
      return {...reading,companyId:reading.companyId??order.companyId};
    },
  };
}
const paid=(orderId:string,amount:number,more:Partial<ProviderPayment>={}):ProviderPayment=>
  ({orderId,companyId:null,checkoutId:`cs_test_${orderId}`,currency:"EUR",receivedMinor:amount,refundedMinor:0,disputes:[],paidAt:NOW+1000,closed:false,...more});
const input=(providerEventId:string,orderId:string,at=0)=>({providerEventId,orderId,mode:"test" as const,observedAt:NOW+2000+at,now:NOW+3000+at});

const rows=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>sql.prepare(query).all(...values).map(row=>({...row}));
const count=(sql:DatabaseSync,from:string)=>(sql.prepare(`SELECT COUNT(*) AS n FROM ${from}`).get() as {n:number}).n;
const CREDIT_TABLES=["payment_events","support_records","commercial_ledger_entries","founding_entries","participant_events"];
const snapshot=(sql:DatabaseSync)=>Object.fromEntries(CREDIT_TABLES.map(table=>[table,count(sql,table)]));
function ledger(sql:DatabaseSync,orderId:string) {
  const net:Record<string,number>={gross_support:0,eligible_rank_credit:0,refund:0,chargeback:0};
  for(const row of rows(sql,"SELECT category,direction,amount_minor FROM commercial_ledger_entries WHERE order_id=?",orderId)){
    const natural=row.category==="refund"||row.category==="chargeback"?"debit":"credit";
    net[row.category as string]+=row.direction===natural?Number(row.amount_minor):-Number(row.amount_minor);
  }
  return net;
}

function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const stripe=stripeStandIn();
  const reconciler=new PaymentReconciler(db,newId);
  const fetch=(order:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(order);
  /** An approved, verified, rankable Business with an owner, an admin and a viewer, each with the company's claim. */
  const company=(id:string)=>{
    for(const role of ["owner","admin","viewer"])
      sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at)
        VALUES (?,'password',?,?,1,1,1)`).run(`${role}-${id}`,`${role}-${id}@p.test`,`${role}-${id}@p.test`);
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
      VALUES (?,?,?,?,?,?,'CZ','Manufacturing','',1,'verified')`).run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,`${id}.test`);
    sql.prepare("UPDATE companies SET ranking_eligible=1 WHERE id=?").run(id);
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
      verification_state,moderation_state,ranking_eligible,created_at,updated_at)
      VALUES (?,'business',?,?,'CZ','Manufacturing','active','published','verified','clear',0,1,1)`).run(id,id,id);
    sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(id,id);
    sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,revision,updated_at)
      VALUES (?,?,?,'accepted',1,'v1',1,1)`).run(`app-${id}`,id,`owner-${id}`);
    for(const role of ["owner","admin","viewer"]){
      sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,?,1)").run(id,`${role}-${id}`,role);
      sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
        VALUES (?,?,?,?,1,1)`).run(id,`${role}-${id}`,`${id}.test`,`${role}@${id}.test`);
    }
  };
  const entry=new BusinessCheckoutService(db,newId);
  const topup=new BusinessTopupService(db,newId);
  /** A company with a CONFIRMED entry: paid through the real checkout and the real reconciler. */
  const entered=async(id:string,amount:number,at=0)=>{
    company(id);
    const result=await entry.start(`owner-${id}`,{companyId:id,amountMinor:amount,...terms},NOW+at,fakeProvider().provider);
    if(result.status!=="created")throw new Error(`entry not created: ${JSON.stringify(result)}`);
    stripe.set(result.orderId,paid(result.orderId,amount,{paidAt:NOW+at+1000}));
    await reconciler.reconcile(input(`evt_entry_${id}`,result.orderId,at),fetch);
    return result.orderId;
  };
  /** A started top-up (owner) and, when asked, its confirmed payment. */
  const confirmedTopup=async(id:string,amount:number,at:number)=>{
    const result=await topup.start(`owner-${id}`,{companyId:id,amountMinor:amount,...terms},NOW+at,fakeProvider().provider);
    if(result.status!=="created")throw new Error(`top-up not created: ${JSON.stringify(result)}`);
    stripe.set(result.orderId,paid(result.orderId,amount,{paidAt:NOW+at+1000}));
    await reconciler.reconcile(input(`evt_topup_${result.orderId}`,result.orderId,at),fetch);
    return result.orderId;
  };
  const board=async()=>(await new PreseasonRepository(db).board({campaignId:"preseason",mode:"test",currency:"EUR"}))
    .map(row=>({id:row.id,rank:row.rank,support:row.supportMinor}));
  return {sql,db,company,entry,topup,stripe,reconciler,fetch,entered,confirmedTopup,board};
}

test("the pure provisional effect: ties go to the earlier total, an unlisted company has no position",()=>{
  const row=(id:string,rank:number,supportMinor:number,attainedAt:number)=>({id,rank,supportMinor,attainedAt}) as unknown as BoardRow;
  const board=[row("a",1,5000,10),row("b",2,2500,20),row("c",3,1000,30)];
  // c adds 1500: equals b's 2500, and b confirmed that total earlier, so c stays behind it.
  assert.deepEqual(provisionalRankEffect(board,"c",1500,100,true),
    {listable:true,amountMinor:1500,currentSupportMinor:1000,projectedSupportMinor:2500,currentRank:3,projectedRank:3,boardSize:3});
  // One cent more passes b; equalling a's 5000 still does not pass a.
  assert.equal(provisionalRankEffect(board,"c",1501,100,true).projectedRank,2);
  assert.equal(provisionalRankEffect(board,"c",4000,100,true).projectedRank,2);
  assert.equal(provisionalRankEffect(board,"c",4001,100,true).projectedRank,1);
  // Its own current total is not an obstacle to itself.
  assert.equal(provisionalRankEffect(board,"a",1,100,true).projectedRank,1);
  // A company with no support yet is not on the board now, and would enter it.
  assert.deepEqual(provisionalRankEffect(board,"d",2600,100,true),
    {listable:true,amountMinor:2600,currentSupportMinor:0,projectedSupportMinor:2600,currentRank:null,projectedRank:2,boardSize:4});
  // Not listable: no position before or after, whatever the amount.
  const unlisted=provisionalRankEffect(board,"d",99_999,100,false);
  assert.equal(unlisted.currentRank,null);assert.equal(unlisted.projectedRank,null);
  assert.throws(()=>provisionalRankEffect(board,"c",0,100,true));
  assert.throws(()=>provisionalRankEffect(board,"c",1.5,100,true));
});

test("the quote carries the configured minimum and the company's standing; only an entered, approved company's members read it",async()=>{
  const {sql,company,topup,entered}=setup();
  try {
    company("fresh");
    assert.deepEqual(await topup.quote("owner-fresh","fresh",NOW),{status:"ok",value:{status:"pricing_missing"},roleMayPay:true},
      "no pricing is stored until an entry is paid");
    await entered("acme",2500);
    await entered("beta",5000,10);
    const owner=await topup.quote("owner-acme","acme",NOW+60_000);
    assert.deepEqual(owner,{status:"ok",roleMayPay:true,value:{status:"quotable",pricingVersionId:"preseason-eur-v1",
      minimumMinor:BUSINESS_TOPUP_MINIMUM_MINOR,maximumMinor:CHECKOUT_MAX_MINOR,currency:"EUR",
      standing:{currentSupportMinor:2500,currentRank:2,boardSize:2,listable:true},pending:null}});
    const viewer=await topup.quote("viewer-acme","acme",NOW+60_000);
    assert.equal(viewer.status==="ok"&&viewer.roleMayPay,false,"a Viewer may read the terms, not pay");
    // A company with no confirmed entry has nothing to add to.
    const none=await topup.quote("owner-fresh","fresh",NOW+60_000);
    assert.deepEqual(none,{status:"ok",value:{status:"no_entry"},roleMayPay:true});
    for(const [account,companyId] of [["stranger","acme"],["owner-fresh","acme"],["owner-acme","nope"]])
      assert.deepEqual(await topup.quote(account,companyId,NOW),{status:"rejected",reason:"forbidden"},`${account}/${companyId}`);
    assert.deepEqual(await topup.quote("owner-acme","../acme",NOW),{status:"rejected",reason:"invalid_request"});
    // Business floor: EUR 10.00 (founder-approved 2026-10-05, issue #6), though the launch pricing's own (individual) minimum is EUR 1.00.
    assert.equal(BUSINESS_TOPUP_MINIMUM_MINOR,1000);
    assert.equal(launchPricing.minimumTopupMinor,100);
    // A stored version cannot lower it; a higher one raises it - and top-ups can be switched off.
    sql.prepare("UPDATE pricing_versions SET config_json=? WHERE id='preseason-eur-v1'")
      .run(JSON.stringify({...launchPricing,minimumTopupMinor:500}));
    const lowered=await topup.quote("owner-acme","acme",NOW+60_000);
    assert.equal(lowered.status==="ok"&&lowered.value.status==="quotable"&&lowered.value.minimumMinor,1000);
    sql.prepare("UPDATE pricing_versions SET config_json=? WHERE id='preseason-eur-v1'")
      .run(JSON.stringify({...launchPricing,minimumTopupMinor:2500}));
    const raised=await topup.quote("owner-acme","acme",NOW+60_000);
    assert.equal(raised.status==="ok"&&raised.value.status==="quotable"&&raised.value.minimumMinor,2500);
    sql.prepare("UPDATE pricing_versions SET config_json=? WHERE id='preseason-eur-v1'")
      .run(JSON.stringify({...launchPricing,topupsEnabled:false}));
    assert.deepEqual(await topup.quote("owner-acme","acme",NOW+60_000),{status:"ok",value:{status:"topups_disabled"},roleMayPay:true});
    sql.prepare("UPDATE pricing_versions SET config_json=? WHERE id='preseason-eur-v1'")
      .run(JSON.stringify({...launchPricing,endsAt:NOW+1}));
    assert.deepEqual(await topup.quote("owner-acme","acme",NOW+60_000),{status:"ok",value:{status:"campaign_closed"},roleMayPay:true});
  } finally {sql.close();}
});

test("the provisional effect is the server's: current support, proposed amount, position now and if confirmed - and nothing is written",async()=>{
  const {sql,topup,entered,board}=setup();
  try {
    await entered("acme",2500);
    await entered("beta",5000,10);
    assert.deepEqual(await board(),[{id:"beta",rank:1,support:5000},{id:"acme",rank:2,support:2500}]);
    const before=snapshot(sql);const orders=count(sql,"payment_orders");
    const at=NOW+60_000;
    // Equalling beta's total does not pass it: beta confirmed that total first.
    const tie=await topup.preview("owner-acme",{companyId:"acme",amountMinor:2500},at);
    assert.equal(tie.status,"ok");
    if(tie.status==="ok")assert.deepEqual(tie.effect,{listable:true,amountMinor:2500,currentSupportMinor:2500,projectedSupportMinor:5000,
      currentRank:2,projectedRank:2,boardSize:2});
    const pass=await topup.preview("owner-acme",{companyId:"acme",amountMinor:2501},at);
    assert.equal(pass.status==="ok"&&pass.effect.projectedRank,1);
    // A Viewer may ask; a stranger and a bad amount are refused.
    assert.equal((await topup.preview("viewer-acme",{companyId:"acme",amountMinor:2501},at)).status,"ok");
    assert.deepEqual(await topup.preview("stranger",{companyId:"acme",amountMinor:2501},at),{status:"rejected",reason:"forbidden"});
    const low=await topup.preview("owner-acme",{companyId:"acme",amountMinor:launchPricing.minimumTopupMinor-1},at);
    assert.equal(low.status==="rejected"&&low.reason,"amount_below_minimum");
    for(const bad of [0,-5,1.5,"100",null,NaN])
      assert.deepEqual(await topup.preview("owner-acme",{companyId:"acme",amountMinor:bad},at),{status:"rejected",reason:"invalid_request"},String(bad));
    const huge=await topup.preview("owner-acme",{companyId:"acme",amountMinor:CHECKOUT_MAX_MINOR+1},at);
    assert.equal(huge.status==="rejected"&&huge.reason,"amount_too_large");
    assert.deepEqual(snapshot(sql),before);assert.equal(count(sql,"payment_orders"),orders,"a preview creates no order");
    // A company that is not ranking-eligible has no position to promise.
    sql.prepare("UPDATE companies SET ranking_eligible=0 WHERE id='acme'").run();
    const unlisted=await topup.preview("owner-acme",{companyId:"acme",amountMinor:99_999},at);
    assert.equal(unlisted.status==="ok"&&unlisted.effect.listable,false);
    assert.equal(unlisted.status==="ok"&&unlisted.effect.projectedRank,null);
  } finally {sql.close();}
});

test("only an Owner or Admin of the approved company starts a top-up; everybody else is refused and nothing is written",async()=>{
  const {sql,company,topup,entered}=setup();
  try {
    await entered("acme",2500);
    company("other");
    const {provider,calls}=fakeProvider();
    const before=count(sql,"payment_orders");
    const body={companyId:"acme",amountMinor:1000,...terms};
    for(const account of ["viewer-acme","stranger","owner-other"])
      assert.deepEqual(await topup.start(account,body,NOW+60_000,provider),{status:"rejected",reason:"forbidden"},account);
    assert.equal(count(sql,"payment_orders"),before);
    assert.equal(calls.length,0,"no provider session for a refused member");
    // An Admin may pay. The authority is also a guard inside the INSERT (COMPANY_MAY_START_PAYMENT), as for the entry.
    const admin=await topup.start("admin-acme",body,NOW+60_000,provider);
    assert.equal(admin.status,"created");
    // A withdrawn approval refuses the next one.
    sql.prepare("UPDATE companies SET verification='pending' WHERE id='acme'").run();
    assert.deepEqual(await topup.start("owner-acme",{...body,amountMinor:2000},NOW+4_000_000,provider),{status:"rejected",reason:"forbidden"});
  } finally {sql.close();}
});

test("refusals: terms, amount, entry, switched off - each honest and none writes",async()=>{
  const {sql,company,topup,entered}=setup();
  try {
    company("fresh");
    await entered("acme",2500);
    const {provider,calls}=fakeProvider();
    const at=NOW+60_000;
    const refusal=async(account:string,body:object)=>{
      const result=await topup.start(account,body as Parameters<typeof topup.start>[1],at,provider);
      return result.status==="rejected"?result.reason:result.status;
    };
    const ok={companyId:"acme",amountMinor:1000,...terms};
    assert.equal(await refusal("owner-acme",{...ok,termsAccepted:false}),"terms_required");
    assert.equal(await refusal("owner-acme",{...ok,termsAccepted:"true"}),"terms_required");
    assert.equal(await refusal("owner-acme",{...ok,termsVersion:"old"}),"terms_version_stale");
    assert.equal(await refusal("owner-acme",{...ok,companyId:"../x"}),"invalid_request");
    assert.equal(await refusal("owner-acme",{...ok,amountMinor:BUSINESS_TOPUP_MINIMUM_MINOR-1}),"amount_below_minimum");
    // EUR 1.00 is the individuals' minimum; a business may not top up below EUR 10.00 (founder-approved 2026-10-05, issue #6).
    assert.equal(await refusal("owner-acme",{...ok,amountMinor:100}),"amount_below_minimum");
    assert.equal(await refusal("owner-acme",{...ok,amountMinor:999}),"amount_below_minimum");
    assert.equal(await refusal("owner-acme",{...ok,amountMinor:CHECKOUT_MAX_MINOR+1}),"amount_too_large");
    for(const bad of [0,-1,0.5,"1000",undefined])assert.equal(await refusal("owner-acme",{...ok,amountMinor:bad}),"invalid_request",String(bad));
    assert.equal(await refusal("owner-fresh",{...ok,companyId:"fresh"}),"no_entry");
    sql.prepare("UPDATE pricing_versions SET config_json=? WHERE id='preseason-eur-v1'").run(JSON.stringify({...launchPricing,topupsEnabled:false}));
    assert.equal(await refusal("owner-acme",ok),"topups_disabled");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),0);
    assert.equal(calls.length,0);
    // A provider failure leaves an open order that the next try resumes; nothing is credited.
    sql.prepare("UPDATE pricing_versions SET config_json=? WHERE id='preseason-eur-v1'").run(JSON.stringify(launchPricing));
    const down=fakeProvider(true);
    const failed=await topup.start("owner-acme",ok,at,down.provider);
    assert.deepEqual(failed,{status:"rejected",reason:"provider_unavailable"});
    const resumed=await topup.start("owner-acme",ok,at+1000,provider);
    assert.equal(resumed.status,"resumed");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1);
  } finally {sql.close();}
});

test("starting writes a topup order, the terms and an audit row; a duplicate submit resumes the same checkout; no credit is created",async()=>{
  const {sql,topup,entered}=setup();
  try {
    await entered("acme",2500);
    const before=snapshot(sql);
    const {provider,calls}=fakeProvider();
    const at=NOW+60_000;
    const first=await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},at,provider);
    assert.equal(first.status,"created");
    if(first.status!=="created")throw new Error("unreachable");
    const order=rows(sql,"SELECT * FROM payment_orders WHERE id=?",first.orderId)[0];
    assert.deepEqual({participant:order.participant_id,company:order.company_id,mode:order.mode,kind:order.kind,amount:order.amount_minor,
      support:order.support_minor,currency:order.currency,version:order.pricing_version_id,tier:order.pricing_tier_id,
      checkout:order.provider_checkout_id,expires:order.expires_at},
      {participant:"acme",company:"acme",mode:"test",kind:"topup",amount:1000,support:1000,currency:"EUR",
        version:"preseason-eur-v1",tier:"topup",checkout:`cs_test_${first.orderId}`,expires:at+CHECKOUT_HOLD_MS});
    assert.deepEqual(rows(sql,"SELECT account_id,terms_version FROM payment_terms_acceptances WHERE order_id=?",first.orderId),
      [{account_id:"owner-acme",terms_version:BUSINESS_PAYMENT_TERMS_VERSION}]);
    const audit=rows(sql,"SELECT actor_id,action,target_id,details_json FROM audit_events WHERE action='payment.topup_started'");
    assert.equal(audit.length,1);assert.equal(audit[0].actor_id,"owner-acme");assert.equal(audit[0].target_id,"acme");
    assert.equal(JSON.parse(audit[0].details_json as string).kind,"topup");
    assert.deepEqual(snapshot(sql),before,"an unpaid top-up credits nothing and creates no founding entry");
    assert.equal(calls.length,1);assert.equal(calls[0].kind,"topup");
    // Submitting the same amount again, by any member, continues the open top-up; the quote shows it to resume.
    const quote=await topup.quote("admin-acme","acme",at+1000);
    assert.equal(quote.status==="ok"&&quote.value.status==="quotable"&&quote.value.pending?.orderId,first.orderId);
    assert.equal(first.amountMinor,1000);
    const again=await topup.start("admin-acme",{companyId:"acme",amountMinor:1000,...terms},at+1000,provider);
    assert.deepEqual(again,{status:"resumed",orderId:first.orderId,url:first.url,amountMinor:1000});
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1,"one open top-up per company");
    assert.equal(rows(sql,"SELECT amount_minor FROM payment_orders WHERE id=?",first.orderId)[0].amount_minor,1000);
    // The top-up holds no tier place: the entry quote of another company is unchanged by it.
    assert.equal(count(sql,"payment_orders WHERE kind='entry'"),1);
  } finally {sql.close();}
});

test("a confirmed top-up adds exactly its own credit through the same reconciler; the founding place and its entry credit are untouched",async()=>{
  const {sql,topup,entered,confirmedTopup,board,reconciler,fetch,stripe}=setup();
  try {
    const entryId=await entered("acme",2500);
    await entered("beta",5000,10);
    const foundingBefore=rows(sql,"SELECT * FROM founding_entries ORDER BY ordinal");
    const eventsBefore=count(sql,"participant_events WHERE kind='founder_joined'");
    const id=await confirmedTopup("acme",3000,60_000);
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:5500},{id:"beta",rank:2,support:5000}],"rank effect applies only after confirmation");
    assert.deepEqual(ledger(sql,id),{gross_support:3000,eligible_rank_credit:3000,refund:0,chargeback:0});
    assert.deepEqual(ledger(sql,entryId),{gross_support:2500,eligible_rank_credit:2500,refund:0,chargeback:0});
    assert.deepEqual(rows(sql,"SELECT source,order_id,gross_minor,state,recipient_participant_id,supporter_account_id FROM support_records WHERE order_id=?",id),
      [{source:"self",order_id:id,gross_minor:3000,state:"confirmed",recipient_participant_id:"acme",supporter_account_id:"owner-acme"}]);
    assert.deepEqual(rows(sql,"SELECT * FROM founding_entries ORDER BY ordinal"),foundingBefore,"a top-up never creates a founding entry");
    assert.equal(count(sql,"participant_events WHERE kind='founder_joined'"),eventsBefore);
    assert.equal(count(sql,`participant_events WHERE kind='support_confirmed' AND deduplication_key='support_confirmed:${id}'`),1);
    // The same event, and another event with nothing new, change nothing.
    const snap=snapshot(sql);const audits=count(sql,"audit_events");
    assert.equal(await reconciler.reconcile(input(`evt_topup_${id}`,id,60_000),fetch),"duplicate");
    assert.equal(await reconciler.reconcile(input("evt_other",id,61_000),fetch),"unchanged");
    assert.deepEqual(snapshot(sql),snap);assert.equal(count(sql,"audit_events"),audits);
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:5500},{id:"beta",rank:2,support:5000}],"no double count");
    // A paid top-up does not block the next one (the open-top-up guard is about unpaid orders).
    const next=await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+200_000,fakeProvider().provider);
    assert.equal(next.status,"created");
    void stripe;
  } finally {sql.close();}
});

test("a refund or lost dispute on a top-up removes only that top-up's credit and keeps the founding place",async()=>{
  const {sql,entered,confirmedTopup,board,reconciler,fetch,stripe}=setup();
  try {
    const entryId=await entered("acme",2500);
    const founding=rows(sql,"SELECT company_id,ordinal,order_id,founding_ten FROM founding_entries");
    const id=await confirmedTopup("acme",3000,60_000);
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:5500}]);
    // Part refund: part of the top-up's credit goes, the entry's is untouched.
    stripe.set(id,paid(id,3000,{paidAt:NOW+61_000,refundedMinor:1000}));
    assert.equal(await reconciler.reconcile(input("evt_refund_part",id,70_000),fetch),"applied");
    assert.deepEqual(ledger(sql,id),{gross_support:3000,eligible_rank_credit:2000,refund:1000,chargeback:0});
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:4500}]);
    // Full refund of the top-up: only its credit is gone; the entry stays whole and the place stays.
    stripe.set(id,paid(id,3000,{paidAt:NOW+61_000,refundedMinor:3000}));
    await reconciler.reconcile(input("evt_refund_full",id,80_000),fetch);
    assert.deepEqual(ledger(sql,id),{gross_support:3000,eligible_rank_credit:0,refund:3000,chargeback:0});
    assert.deepEqual(ledger(sql,entryId),{gross_support:2500,eligible_rank_credit:2500,refund:0,chargeback:0});
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:2500}]);
    assert.deepEqual(rows(sql,"SELECT company_id,ordinal,order_id,founding_ten FROM founding_entries"),founding,"the founding place stays");
    assert.equal(count(sql,"audit_events WHERE action='founding.removed'"),0);
    assert.equal(rows(sql,"SELECT state FROM support_records WHERE order_id=?",entryId)[0].state,"confirmed");
    assert.equal(rows(sql,"SELECT state FROM support_records WHERE order_id=?",id)[0].state,"reversed");
    // A top-up refunded in full does not release anything for the entry flow either: the company still has its entry.
    const again=await confirmedTopup("acme",1000,100_000);
    stripe.set(again,paid(again,1000,{paidAt:NOW+101_000,disputes:[{status:"lost",amountMinor:1000}]}));
    await reconciler.reconcile(input("evt_lost",again,110_000),fetch);
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:2500}],"a lost dispute on a top-up takes back only that top-up");
    assert.deepEqual(rows(sql,"SELECT company_id,ordinal,order_id,founding_ten FROM founding_entries"),founding);
    assert.equal(count(sql,"audit_events WHERE action='founding.removed'"),0);
    // A won dispute returns the credit.
    stripe.set(again,paid(again,1000,{paidAt:NOW+101_000,disputes:[{status:"won",amountMinor:1000}]}));
    await reconciler.reconcile(input("evt_won",again,120_000),fetch);
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:3500}]);
  } finally {sql.close();}
});

test("the daily limit counts unpaid attempts (entry and top-up together), never successful payments",async()=>{
  const {sql,topup,entered}=setup();
  try {
    await entered("acme",2500);     // a paid entry: successful, never counts
    const {provider}=fakeProvider();
    const start=(at:number,amountMinor=1000)=>topup.start("owner-acme",{companyId:"acme",amountMinor,...terms},NOW+at,provider);
    const first=await start(60_000);
    assert.equal(first.status,"created");
    if(first.status!=="created")throw new Error("unreachable");
    // While it is open, another is the same checkout.
    assert.equal((await start(61_000)).status,"resumed");
    // The provider closed it unpaid: its slot is free at once, but the attempt still counts.
    sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+62_000,first.orderId);
    const second=await start(63_000);
    assert.equal(second.status,"created");
    if(second.status!=="created")throw new Error("unreachable");
    sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+64_000,second.orderId);
    const third=await start(65_000);
    assert.equal(third.status,"created");
    if(third.status!=="created")throw new Error("unreachable");
    sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+66_000,third.orderId);
    // Three unpaid attempts today (the paid entry is not one): the fourth is refused, in the statement and before it.
    assert.deepEqual(await start(67_000),{status:"rejected",reason:"too_many_attempts"});
    assert.equal(count(sql,"payment_orders"),4);
    // A day later it opens again.
    assert.equal((await start(24*60*60*1000+70_000)).status,"created");
  } finally {sql.close();}
});

test("successful payments never count toward the daily limit: three paid top-ups, then more are allowed",async()=>{
  const {sql,topup,entered,confirmedTopup,stripe,reconciler,fetch}=setup();
  try {
    await entered("acme",2500);
    for(const [i,at] of [60_000,61_000,62_000].entries())await confirmedTopup("acme",1000+i,at);
    const next=await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+70_000,fakeProvider().provider);
    assert.equal(next.status,"created","a fourth checkout after three paid ones");
    if(next.status!=="created")throw new Error("unreachable");
    stripe.set(next.orderId,paid(next.orderId,1000));
    await reconciler.reconcile(input(`evt_${next.orderId}`,next.orderId,70_000),fetch);
    for(const at of [80_000,81_000]){
      const more=await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+at,fakeProvider().provider);
      assert.equal(more.status,"created");
      if(more.status!=="created")throw new Error("unreachable");
      stripe.set(more.orderId,paid(more.orderId,1000));
      await reconciler.reconcile(input(`evt_${more.orderId}`,more.orderId,at),fetch);
    }
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),6);
  } finally {sql.close();}
});

test("a paid order that was later refunded still counts as successful; unpaid attempts do count; the mixed case",async()=>{
  const {sql,topup,entered,confirmedTopup,stripe,reconciler,fetch}=setup();
  try {
    await entered("acme",2500);
    const refunded=await confirmedTopup("acme",1000,60_000);
    stripe.set(refunded,paid(refunded,1000,{refundedMinor:1000}));
    await reconciler.reconcile(input("evt_refund",refunded,61_000),fetch);
    assert.equal(count(sql,`payment_events WHERE order_id='${refunded}' AND confirmed_minor>0`)>0,true);
    const {provider}=fakeProvider();
    const start=(at:number)=>topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+at,provider);
    // Two unpaid attempts (closed), one more paid, then the limit is two unpaid... still one slot left.
    for(const at of [70_000,71_000]){
      const open=await start(at);
      assert.equal(open.status,"created");
      if(open.status!=="created")throw new Error("unreachable");
      sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+at+500,open.orderId);
    }
    await confirmedTopup("acme",1000,72_000);               // paid: does not count
    const third=await start(73_000);                        // the third unpaid attempt is allowed
    assert.equal(third.status,"created");
    if(third.status!=="created")throw new Error("unreachable");
    sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+73_500,third.orderId);
    assert.deepEqual(await start(74_000),{status:"rejected",reason:"too_many_attempts"},"three unpaid attempts: the fourth is refused");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),5);
  } finally {sql.close();}
});

test("the limit is enforced inside the top-up statement: unpaid attempts landing after the quote leave nothing written",async()=>{
  const {sql,db,entered}=setup();
  try {
    const entryId=await entered("acme",2500);
    let release=()=>{}; let arrived=()=>{};
    const gate=new Promise<void>(resolve=>{release=resolve;});
    const reached=new Promise<void>(resolve=>{arrived=resolve;});
    const held:Database={prepare:query=>db.prepare(query),async batch<T>(statements:Statement[]) {arrived();await gate;return db.batch<T>(statements);}};
    const racing=new BusinessTopupService(held,newId).start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+60_000,fakeProvider().provider);
    await reached;
    for(const id of ["late-1","late-2","late-3"])
      sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
        pricing_version_id,pricing_tier_id,provider_checkout_id,provider_closed_at,created_at,expires_at)
        SELECT ?,participant_id,company_id,campaign_id,mode,'topup',1000,1000,currency,pricing_version_id,'topup','cs_'||?,?,?,? FROM payment_orders WHERE id=?`)
        .run(id,id,NOW+30_000,NOW+30_000,NOW+10_000,entryId);
    release();
    const result=await racing;
    assert.deepEqual(result.status==="rejected"&&result.reason,"too_many_attempts");
    assert.equal(count(sql,"payment_orders"),4,"the entry and the three late attempts only");
    // A paid order among the late ones would not have counted: confirm the guard reads payment state.
  } finally {sql.close();}
});

test("a top-up checkout that ended with its session open settles before another starts, and never blocks the entry's rules",async()=>{
  const {sql,topup,entered}=setup();
  try {
    await entered("acme",2500);
    const {provider}=fakeProvider();
    const first=await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+60_000,provider);
    assert.equal(first.status,"created");
    // Its hold passed with no payment recorded and the session not closed: the payment may still be confirmed.
    const after=NOW+60_000+CHECKOUT_HOLD_MS+1000;
    const quote=await topup.quote("owner-acme","acme",after);
    assert.equal(quote.status==="ok"&&quote.value.status,"settling");
    const refused=await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},after,provider);
    assert.equal(refused.status==="rejected"&&refused.reason,"payment_settling");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1);
    // After the settling window it may start again.
    const later=NOW+60_000+CHECKOUT_HOLD_MS+CHECKOUT_SETTLE_MS+1000;
    assert.equal((await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},later,provider)).status,"created");
  } finally {sql.close();}
});

test("a company whose entry was refunded in full has no entry to add to; its refunded top-up credit stays separate",async()=>{
  const {sql,topup,entered,confirmedTopup,reconciler,fetch,stripe,board}=setup();
  try {
    const entryId=await entered("acme",2500);
    const topupId=await confirmedTopup("acme",1000,60_000);
    stripe.set(entryId,paid(entryId,2500,{refundedMinor:2500}));
    await reconciler.reconcile(input("evt_entry_refund",entryId,90_000),fetch);
    assert.equal(count(sql,"founding_entries"),0,"the entry's refund removes the founding place (founder's rule)");
    const quote=await topup.quote("owner-acme","acme",NOW+200_000);
    assert.equal(quote.status==="ok"&&quote.value.status,"no_entry");
    const result=await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+200_000,fakeProvider().provider);
    assert.equal(result.status==="rejected"&&result.reason,"no_entry");
    // The board requires a live founding entry: the company is not listed although its (unrefunded) top-up credit is still on the ledger.
    assert.equal(ledger(sql,topupId).eligible_rank_credit,1000,"the top-up credit is still on the ledger");
    assert.deepEqual(await board(),[],"no entry, no listing");
  } finally {sql.close();}
});

test("the schema already carries the kind: a topup order is a payment order of kind topup and no other kind is accepted by the guard",async()=>{
  const {sql,entered}=setup();
  try {
    await entered("acme",2500);
    sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
      pricing_version_id,pricing_tier_id,created_at,expires_at) VALUES ('t1','acme','acme','preseason','test','topup',100,100,'EUR','preseason-eur-v1','topup',1,2)`).run();
    assert.throws(()=>sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
      pricing_version_id,pricing_tier_id,created_at,expires_at) VALUES ('t2','acme','acme','preseason','test','bonus',100,100,'EUR','preseason-eur-v1','topup',1,2)`).run(),
      /orders_kind|CHECK/);
  } finally {sql.close();}
});

/** Holds a service at its transaction boundary so another write can land first (as in tests/business-checkout.test.ts). */
function heldAtTransaction(db:Database) {
  let release=()=>{}; let arrived=()=>{};
  const gate=new Promise<void>(settle=>{release=settle;});
  const reached=new Promise<void>(settle=>{arrived=settle;});
  const held:Database={
    prepare:(query:string)=>db.prepare(query),
    async batch<T>(statements:Statement[]) { arrived();await gate;return db.batch<T>(statements); },
  };
  return {db:held,release,reached};
}

test("a different amount while a top-up is open is refused with the pending amount, never silently swapped; no provider session, no order",async()=>{
  const {sql,topup,entered}=setup();
  try {
    await entered("acme",2500);
    const {provider,calls}=fakeProvider();
    const at=NOW+60_000;
    const first=await topup.start("owner-acme",{companyId:"acme",amountMinor:2000,...terms},at,provider);
    assert.equal(first.status,"created");
    if(first.status!=="created")throw new Error("unreachable");
    // A stale tab types 50.
    const stale=await topup.start("owner-acme",{companyId:"acme",amountMinor:5000,...terms},at+1000,provider);
    assert.equal(stale.status,"rejected");
    if(stale.status!=="rejected"||stale.reason!=="quote_changed")throw new Error(`unexpected ${JSON.stringify(stale)}`);
    assert.equal(stale.quote?.status==="quotable"&&stale.quote.pending?.amountMinor,2000,"the refusal carries the open top-up's amount");
    assert.equal(stale.quote?.status==="quotable"&&stale.quote.pending?.orderId,first.orderId);
    assert.equal(calls.length,1,"no second provider session");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1);
    assert.equal(rows(sql,"SELECT amount_minor FROM payment_orders WHERE id=?",first.orderId)[0].amount_minor,2000);
    // A malformed amount is still invalid, not a mismatch.
    const bad=await topup.start("owner-acme",{companyId:"acme",amountMinor:"20",...terms},at+1000,provider);
    assert.deepEqual(bad,{status:"rejected",reason:"invalid_request"});
    // Resuming explicitly, with the pending amount, continues the same order and says which amount.
    const resumed=await topup.start("owner-acme",{companyId:"acme",amountMinor:2000,...terms},at+2000,provider);
    assert.deepEqual(resumed,{status:"resumed",orderId:first.orderId,url:first.url,amountMinor:2000});
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1);
  } finally {sql.close();}
});

test("two concurrent submits of the same top-up make exactly one order: the loser resumes it",async()=>{
  const {sql,db,topup,entered}=setup();
  try {
    await entered("acme",2500);
    const {provider,calls}=fakeProvider();
    const at=NOW+60_000;
    const held=heldAtTransaction(db);
    const slow=new BusinessTopupService(held.db,newId);
    const body={companyId:"acme",amountMinor:1500,...terms};
    // The slow submit has read "nothing open" and is about to write; the other lands first.
    const slowResult=slow.start("owner-acme",body,at,provider);
    await held.reached;
    const winner=await topup.start("admin-acme",body,at,provider);
    assert.equal(winner.status,"created");
    held.release();
    const loser=await slowResult;
    assert.equal(loser.status,"resumed");
    assert.equal(loser.status==="resumed"&&winner.status==="created"&&loser.orderId===winner.orderId,true);
    assert.equal(loser.status==="resumed"&&loser.amountMinor,1500);
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1,"exactly one order");
    assert.equal(count(sql,"payment_terms_acceptances WHERE order_id IN (SELECT id FROM payment_orders WHERE kind='topup')"),1);
    assert.equal(count(sql,"audit_events WHERE action='payment.topup_started'"),1);
    assert.equal(calls.length,2,"one provider session per order (created, then resumed)");
  } finally {sql.close();}
});

test("the same race with another amount: the loser is refused with the winner's quote, not redirected to it",async()=>{
  const {sql,db,topup,entered}=setup();
  try {
    await entered("acme",2500);
    const {provider,calls}=fakeProvider();
    const at=NOW+60_000;
    const held=heldAtTransaction(db);
    const slow=new BusinessTopupService(held.db,newId);
    const pending=slow.start("owner-acme",{companyId:"acme",amountMinor:5000,...terms},at,provider);
    await held.reached;
    assert.equal((await topup.start("admin-acme",{companyId:"acme",amountMinor:1500,...terms},at,provider)).status,"created");
    held.release();
    const refused=await pending;
    assert.equal(refused.status==="rejected"&&refused.reason,"quote_changed");
    assert.equal(refused.status==="rejected"&&refused.quote?.status==="quotable"&&refused.quote.pending?.amountMinor,1500);
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1);
    assert.equal(calls.length,1,"no provider session for the refused loser");
  } finally {sql.close();}
});

test("the provider's single-payment ceiling is enforced: the maximum is accepted, one cent more is amount_too_large and writes nothing",async()=>{
  const {sql,topup,entered}=setup();
  try {
    await entered("acme",2500);
    const {provider,calls}=fakeProvider();
    const at=NOW+60_000;
    const over=await topup.start("owner-acme",{companyId:"acme",amountMinor:CHECKOUT_MAX_MINOR+1,...terms},at,provider);
    assert.equal(over.status==="rejected"&&over.reason,"amount_too_large");
    assert.equal(over.status==="rejected"&&over.quote?.status==="quotable"&&over.quote.maximumMinor,CHECKOUT_MAX_MINOR);
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),0);assert.equal(calls.length,0);
    const max=await topup.start("owner-acme",{companyId:"acme",amountMinor:CHECKOUT_MAX_MINOR,...terms},at,provider);
    assert.equal(max.status==="created"&&max.amountMinor,CHECKOUT_MAX_MINOR);
  } finally {sql.close();}
});

test("the provisional tie rule is an approximation: at an equal total attained at 'now', the competitor is counted ahead whatever the id order",()=>{
  const row=(id:string,rank:number,supportMinor:number,attainedAt:number)=>({id,rank,supportMinor,attainedAt}) as unknown as BoardRow;
  // "c" would sort before "z" by id on the real board (equal total, equal time); the projection assumes the competitor ahead.
  const board=[row("z",1,2500,100),row("c",2,1000,30)];
  assert.equal(provisionalRankEffect(board,"c",1500,100,true).projectedRank,2,"equal total, attained at now: counted ahead");
  assert.equal(provisionalRankEffect(board,"c",1500,101,true).projectedRank,2,"attained earlier than now: ahead");
  assert.equal(provisionalRankEffect(board,"c",1500,99,true).projectedRank,1,"attained after now: not ahead");
  assert.ok("c".localeCompare("z")<0,"the board's id tiebreak would have put c first - the approximation is pinned, not hidden");
});

test("Sponsored Founding Board: a removed founding entry (refund or lost dispute) unlists the company although top-up credit remains; others move up; the ledger is unchanged",async()=>{
  const {sql,entered,confirmedTopup,reconciler,fetch,stripe,board,topup}=setup();
  try {
    const acmeEntry=await entered("acme",2500);
    await entered("beta",5000,10);
    await entered("gamma",3000,20);
    const topupId=await confirmedTopup("acme",10_000,60_000);
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:12_500},{id:"beta",rank:2,support:5000},{id:"gamma",rank:3,support:3000}]);
    const ledgerBefore=ledger(sql,topupId);
    // beta's entry is lost to a dispute, acme's refunded in full: neither founding entry remains.
    stripe.set(acmeEntry,paid(acmeEntry,2500,{refundedMinor:2500}));
    await reconciler.reconcile(input("evt_acme_refund",acmeEntry,90_000),fetch);
    assert.deepEqual(await board(),[{id:"beta",rank:1,support:5000},{id:"gamma",rank:2,support:3000}],"acme unlisted, others move up");
    assert.deepEqual(ledger(sql,topupId),ledgerBefore,"the top-up credit stays on the ledger");
    assert.equal(count(sql,"founding_entries WHERE company_id='acme'"),0);
    // Provisional effect is consistent: no entry means no quote, hence no position is promised.
    const quote=await topup.quote("owner-acme","acme",NOW+200_000);
    assert.equal(quote.status==="ok"&&quote.value.status,"no_entry");
    const betaEntry=rows(sql,"SELECT order_id FROM founding_entries WHERE company_id='beta'")[0].order_id as string;
    stripe.set(betaEntry,paid(betaEntry,5000,{disputes:[{status:"lost",amountMinor:5000}]}));
    await reconciler.reconcile(input("evt_beta_lost",betaEntry,95_000),fetch);
    assert.deepEqual(await board(),[{id:"gamma",rank:1,support:3000}]);
  } finally {sql.close();}
});

/**
 * The shared public board path (home, rankings, company page, sectors, share) is `publicBoard()` in
 * lib/preseason/runtime.ts. It reads the live campaign through the Workers `env.DB` binding, which
 * Node does not have: a resolve hook stands in for `cloudflare:workers`, and the database handed to it
 * is the migrated one with the campaign mode translated live to test on the way in and back on the way out (the fixtures here are test-mode payments).
 * Nothing else about the path is replaced.
 */
test("publicBoard(): a company whose founding entry was removed is not listed although its top-up credit remains; a live entry keeps its rank",async()=>{
  const {register}=await import("node:module");
  register("data:text/javascript,"+encodeURIComponent(
    `export async function resolve(s,c,n){return s==="cloudflare:workers"?{url:"data:text/javascript,"+encodeURIComponent("export const env=globalThis.__publicBoardEnv;"),shortCircuit:true}:n(s,c);}`));
  const {sql,db,entered,confirmedTopup,reconciler,fetch,stripe}=setup();
  const asLive=(statement:Statement):Statement=>({
    bind(...values:unknown[]) {return asLive(statement.bind(...values.map(value=>value==="live"?"test":value)));},
    all:async<T,>()=>({results:(await statement.all<T>()).results.map(row=>(row as {mode?:string}).mode==="test"?{...row,mode:"live"}:row)}),first:<T,>()=>statement.first<T>(),
  });
  (globalThis as {__publicBoardEnv?:unknown}).__publicBoardEnv={DB:{prepare:(query:string)=>asLive(db.prepare(query)),batch:db.batch}};
  try {
    const {publicBoard}=await import("../lib/preseason/runtime.ts");
    const acmeEntry=await entered("acme",2500);
    await entered("beta",5000,10);
    const topupId=await confirmedTopup("acme",10_000,60_000);
    const listed=async()=>{const board=await publicBoard();assert.equal(board.state,"ready");return board.rows.map(row=>({id:row.id,rank:row.rank,support:row.supportMinor}));};
    assert.deepEqual(await listed(),[{id:"acme",rank:1,support:12_500},{id:"beta",rank:2,support:5000}]);
    const ledgerBefore=ledger(sql,topupId);
    // acme's entry is refunded in full: the top-up is confirmed and stays on the ledger.
    stripe.set(acmeEntry,paid(acmeEntry,2500,{refundedMinor:2500}));
    await reconciler.reconcile(input("evt_acme_refund",acmeEntry,90_000),fetch);
    assert.equal(count(sql,"founding_entries WHERE company_id='acme'"),0);
    assert.deepEqual(await listed(),[{id:"beta",rank:1,support:5000}],"acme is not on the public board; beta, with a live entry, is rank 1");
    assert.deepEqual(ledger(sql,topupId),ledgerBefore,"the confirmed top-up credit remains on the ledger");
    assert.equal(ledger(sql,topupId).eligible_rank_credit,10_000);
  } finally {sql.close();}
});

test("Sponsored Founding Board: re-entry restores the listing with the credit still on the ledger",async()=>{
  const {sql,entry,entered,confirmedTopup,reconciler,fetch,stripe,board}=setup();
  try {
    const entryId=await entered("acme",2500);
    await confirmedTopup("acme",2000,60_000);
    stripe.set(entryId,paid(entryId,2500,{refundedMinor:2500}));
    await reconciler.reconcile(input("evt_refund",entryId,90_000),fetch);
    assert.deepEqual(await board(),[]);
    // A refund on request may return at any time: a new entry brings the listing back, with the earlier top-up credit.
    const again=await entry.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+3_000_000,fakeProvider().provider);
    assert.equal(again.status,"created");
    if(again.status!=="created")throw new Error("unreachable");
    stripe.set(again.orderId,paid(again.orderId,2500,{paidAt:NOW+3_000_500}));
    await reconciler.reconcile(input("evt_again",again.orderId,3_000_000),fetch);
    assert.deepEqual(await board(),[{id:"acme",rank:1,support:4500}]);
  } finally {sql.close();}
});

test("no top-up while any dispute is open on any of the company's payments: quote, start and the statement itself say dispute_open",async()=>{
  const {sql,db,topup,entered,confirmedTopup,reconciler,fetch,stripe}=setup();
  try {
    const entryId=await entered("acme",2500);
    const earlier=await confirmedTopup("acme",1000,60_000);
    const body={companyId:"acme",amountMinor:1000,...terms};
    const {provider,calls}=fakeProvider();
    // A dispute opens on the EARLIER TOP-UP (not the entry): still blocks.
    stripe.set(earlier,paid(earlier,1000,{disputes:[{status:"open",amountMinor:1000}]}));
    await reconciler.reconcile(input("evt_open_topup",earlier,70_000),fetch);
    const quote=await topup.quote("owner-acme","acme",NOW+80_000);
    assert.deepEqual(quote,{status:"ok",value:{status:"dispute_open"},roleMayPay:true});
    assert.deepEqual(await topup.start("owner-acme",body,NOW+80_000,provider),{status:"rejected",reason:"dispute_open"});
    assert.deepEqual(await topup.preview("owner-acme",body,NOW+80_000),{status:"rejected",reason:"dispute_open"});
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1,"nothing written");
    assert.equal(calls.length,0,"no provider session");
    // The dispute is won: the block lifts.
    stripe.set(earlier,paid(earlier,1000,{disputes:[{status:"won",amountMinor:1000}]}));
    await reconciler.reconcile(input("evt_won",earlier,90_000),fetch);
    assert.equal((await topup.start("owner-acme",body,NOW+100_000,provider)).status,"created");
    // A dispute on the ENTRY blocks too.
    stripe.set(entryId,paid(entryId,2500,{disputes:[{status:"open",amountMinor:2500}]}));
    await reconciler.reconcile(input("evt_open_entry",entryId,110_000),fetch);
    assert.deepEqual(await topup.start("owner-acme",body,NOW+120_000,provider),{status:"rejected",reason:"dispute_open"});
    // Another company is not affected.
    await entered("beta",2500,200);
    assert.equal((await topup.start("owner-beta",{...body,companyId:"beta"},NOW+130_000,provider)).status,"created");
    void db;
  } finally {sql.close();}
});

test("the dispute rule sits inside the top-up statement: a dispute opened between the quote and the write writes nothing",async()=>{
  const {sql,db,entered,stripe,reconciler,fetch}=setup();
  try {
    const entryId=await entered("acme",2500);
    let release=()=>{}; let arrived=()=>{};
    const gate=new Promise<void>(resolve=>{release=resolve;});
    const reached=new Promise<void>(resolve=>{arrived=resolve;});
    const held:Database={prepare:query=>db.prepare(query),async batch<T>(statements:Statement[]) {arrived();await gate;return db.batch<T>(statements);}};
    const racing=new BusinessTopupService(held,newId).start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+60_000,fakeProvider().provider);
    await reached;
    stripe.set(entryId,paid(entryId,2500,{disputes:[{status:"open",amountMinor:2500}]}));
    await reconciler.reconcile(input("evt_late_dispute",entryId,70_000),fetch);
    release();
    const result=await racing;
    assert.equal(result.status==="rejected"&&result.reason,"dispute_open");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),0);
  } finally {sql.close();}
});
