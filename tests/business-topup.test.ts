import {installDatabaseClock} from "./helpers/database-clock.ts";
import {SessionService} from "../lib/auth/session.ts";
import {mutationDatabase,MutationPermissionError} from "../lib/auth/mutation-database.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  BusinessCheckoutService, CHECKOUT_HOLD_MS, CHECKOUT_MAX_MINOR, CHECKOUT_SETTLE_MS, loadCheckoutOrder, openCheckoutSession, type CheckoutOrder, type CheckoutProvider,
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
  const provider:CheckoutProvider={mode:"test",async create(order) {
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

function setup({nativeClock=false}={}) {
  const sql=migratedDatabase();
  const clock={value:NOW};
  if(!nativeClock)installDatabaseClock(sql,()=>clock.value);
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
  return {sql,db,clock,company,entry,topup,stripe,reconciler,fetch,entered,confirmedTopup,board};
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
      standing:{currentSupportMinor:2500,currentRank:2,boardSize:2,listable:true},pending:null,dailyCap:3,dailyLeft:3}});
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

test("successful payments never count toward the UNPAID limit; the daily TOP-UP cap (3) is what bounds them: three paid, the fourth refused",async()=>{
  const {sql,topup,entered,confirmedTopup}=setup();
  try {
    await entered("acme",2500);
    for(const [i,at] of [60_000,61_000,62_000].entries())await confirmedTopup("acme",1000+i,at);
    const next=await topup.start("owner-acme",{companyId:"acme",amountMinor:1000,...terms},NOW+70_000,fakeProvider().provider);
    assert.equal(next.status,"rejected");
    assert.equal(next.status==="rejected"&&next.reason,"topup_daily_cap","not too_many_attempts: three paid orders are not unpaid attempts");
    assert.equal(count(sql,"payment_orders WHERE kind='topup'"),3);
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


/** Pause at the actual SQL execution boundary, including mutationDatabase batches. */
function interleaveHandoff(db:Database,match:(query:string)=>boolean,action:()=>void|Promise<void>,after=false):Database {
  const inner=new WeakMap<Statement,{statement:Statement;query:string}>();
  let fired=false;
  const run=async(queries:string[])=>{if(!fired&&queries.some(match)){fired=true;await action();}};
  const wrap=(statement:Statement,query:string):Statement=>{
    const outer:Statement={
      bind(...values:unknown[]){return wrap(statement.bind(...values),query);},
      async first<T>(){if(!after)await run([query]);const row=await statement.first<T>();if(after)await run([query]);return row;},
      async all<T>(){if(!after)await run([query]);const rows=await statement.all<T>();if(after)await run([query]);return rows;},
    };
    inner.set(outer,{statement,query});return outer;
  };
  return {prepare:query=>wrap(db.prepare(query),query),async batch<T>(statements:Statement[]){
    const prepared=statements.map(statement=>{const value=inner.get(statement);if(!value)throw new Error("Foreign statement");return value;});
    if(!after)await run(prepared.map(value=>value.query));
    const result=await db.batch<T>(prepared.map(value=>value.statement));
    if(after)await run(prepared.map(value=>value.query));return result;
  }};
}
const topupOrderRead=(query:string)=>query.includes("FROM payment_orders WHERE id=? AND kind=? AND mode=?");
const topupHoldWrite=(query:string)=>query.startsWith("UPDATE payment_orders SET expires_at=?");
const handoffAuthority=(query:string)=>query.startsWith("UPDATE payment_orders SET expires_at=expires_at");
const handoffProviderWrite=(query:string)=>query.startsWith("UPDATE payment_orders SET provider_checkout_id=");
const handoffSnapshot=(sql:DatabaseSync)=>({
  orders:rows(sql,"SELECT * FROM payment_orders"),
  terms:rows(sql,"SELECT * FROM payment_terms_acceptances"),
  audits:rows(sql,"SELECT * FROM audit_events"),
});
const topupBody={companyId:"acme",amountMinor:1000,...terms};
const topupRevocations:Record<string,(sql:DatabaseSync)=>void>={
  demotion:sql=>sql.exec("UPDATE memberships SET role='viewer' WHERE account_id='owner-acme'"),
  membership:sql=>sql.exec("DELETE FROM memberships WHERE account_id='owner-acme'"),
  claim:sql=>sql.exec("DELETE FROM business_work_email_claims WHERE account_id='owner-acme'"),
  disabled:sql=>sql.exec("UPDATE accounts SET disabled_at=1 WHERE id='owner-acme'"),
  lifecycle:sql=>sql.exec("UPDATE accounts SET lifecycle_state='self_deactivated',disabled_at=1 WHERE id='owner-acme'"),
  company:sql=>sql.exec("UPDATE companies SET verification='suspended' WHERE id='acme'"),
  application:sql=>sql.exec("UPDATE applications SET state='rejected' WHERE company_id='acme'"),
  participant:sql=>sql.exec("UPDATE participants SET lifecycle_state='suspended' WHERE id='acme'"),
  moderation:sql=>sql.exec("UPDATE participants SET moderation_state='blocked' WHERE id='acme'"),
  participantType:sql=>sql.exec("UPDATE participants SET type='person' WHERE id='acme'"),
  founding:sql=>sql.exec("DELETE FROM founding_entries WHERE company_id='acme'"),
};
function handoffBoundary(boundary:"order-read"|"hold-write"|"pre-provider"|"provider-return"){
  let checks=0;
  return boundary==="order-read"?topupOrderRead:boundary==="hold-write"?topupHoldWrite:
    boundary==="provider-return"?handoffProviderWrite:(query:string)=>handoffAuthority(query)&&++checks===2;
}
for(const [change,revoke] of Object.entries(topupRevocations)){
  for(const existing of [false,true]){
    for(const boundary of ["order-read","hold-write","pre-provider","provider-return"] as const){
      if(existing&&boundary==="hold-write")continue;
      test("topup "+change+" at "+boundary+" refuses "+(existing?"existing":"new")+" provider session",async()=>{
        const {sql,db,topup,entered}=setup();
        try {
          await entered("acme",2500);
          await topup.start("owner-acme",topupBody,NOW,fakeProvider(!existing).provider);
          let afterChange:ReturnType<typeof handoffSnapshot>|undefined;
          const raced=interleaveHandoff(db,handoffBoundary(boundary),()=>{revoke(sql);afterChange=handoffSnapshot(sql);},boundary==="order-read");
          const {provider,calls}=fakeProvider();
          assert.deepEqual(await new BusinessTopupService(raced,newId).start("owner-acme",topupBody,
            boundary==="hold-write"||boundary==="pre-provider"?NOW+10*60*1000:NOW+1000,provider),
            {status:"rejected",reason:"forbidden"});
          assert.ok(afterChange);
          assert.equal(calls.length,boundary==="provider-return"?1:0);
          assert.deepEqual(handoffSnapshot(sql),afterChange);
          assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1);
        }finally{sql.close();}
      });
    }
  }
}

for(const existing of [false,true])for(const boundary of ["order-read","hold-write","pre-provider","provider-return"] as const){
  if(existing&&boundary==="hold-write")continue;
  for(const offset of [-1,0,1]){
    test("topup SQL expiry "+offset+"ms at "+boundary+" with "+(existing?"existing":"new")+" session",async()=>{
      const {sql,db,clock,topup,entered}=setup();
      try{
        await entered("acme",2500);
        await topup.start("owner-acme",topupBody,NOW,fakeProvider(!existing).provider);
        const before=handoffSnapshot(sql);
        const at=boundary==="hold-write"?NOW+10*60*1000:NOW+1000;
        const raced=interleaveHandoff(db,handoffBoundary(boundary),()=>{clock.value=NOW+CHECKOUT_HOLD_MS+offset;},boundary==="order-read");
        const {provider,calls}=fakeProvider();
        const result=await new BusinessTopupService(raced,newId).start("owner-acme",topupBody,at,provider);
        if(offset<0){
          assert.equal(result.status,"resumed");assert.equal(calls.length,1);
          assert.equal(calls[0].expiresAt,boundary==="hold-write"?at+CHECKOUT_HOLD_MS:NOW+CHECKOUT_HOLD_MS);
        }else{
          assert.deepEqual(result,{status:"rejected",reason:"forbidden"});
          assert.equal(calls.length,boundary==="provider-return"?1:0);
          assert.deepEqual(handoffSnapshot(sql),before);
        }
      }finally{sql.close();}
    });
  }
}
for(const offset of [-1,0,1])test("topup also respects caller expiry "+offset+"ms with an earlier SQL clock",async()=>{
  const {sql,db,topup,entered}=setup();
  try{
    await entered("acme",2500);
    const first=await topup.start("owner-acme",topupBody,NOW,fakeProvider().provider);
    assert.equal(first.status,"created");if(first.status!=="created")throw new Error("Expected order");
    const order=await loadCheckoutOrder(db,first.orderId,"topup");assert.ok(order);
    const before=handoffSnapshot(sql),{provider,calls}=fakeProvider();
    const result=await openCheckoutSession(db,order,provider,"resumed",order.expiresAt+offset,"owner-acme");
    if(offset<0){assert.equal(result.status,"resumed");assert.equal(calls.length,1);}
    else{assert.deepEqual(result,{status:"rejected",reason:"forbidden"});assert.equal(calls.length,0);}
    assert.deepEqual(handoffSnapshot(sql),before);
  }finally{sql.close();}
});
for(const boundary of ["pre-provider","provider-return"] as const)test("extended topup hold expiry at "+boundary+" refuses provider response",async()=>{
  const {sql,db,clock,topup,entered}=setup();
  try{
    await entered("acme",2500);
    await topup.start("owner-acme",topupBody,NOW,fakeProvider(true).provider);
    const at=NOW+10*60*1000;
    let extended:ReturnType<typeof handoffSnapshot>|undefined;
    const raced=interleaveHandoff(db,handoffBoundary(boundary),()=>{extended=handoffSnapshot(sql);clock.value=at+CHECKOUT_HOLD_MS;});
    const {provider,calls}=fakeProvider();
    assert.deepEqual(await new BusinessTopupService(raced,newId).start("owner-acme",topupBody,at,provider),{status:"rejected",reason:"forbidden"});
    assert.ok(extended);
    assert.equal(extended.orders.find(order=>order.kind==="topup")?.expires_at,at+CHECKOUT_HOLD_MS);
    assert.deepEqual(handoffSnapshot(sql),extended);
    assert.equal(calls.length,boundary==="provider-return"?1:0);
  }finally{sql.close();}
});

for(const state of ["revoked","expired","guest","disabled"] as const)for(const existing of [false,true]){
  for(const boundary of ["order-read","hold-write","pre-provider","provider-return"] as const){
    if(existing&&boundary==="hold-write")continue;
    test("topup original session "+state+" at "+boundary+" refuses "+(existing?"existing":"new")+" checkout",async()=>{
      const {sql,db,clock,topup,entered}=setup();
      try{
        await entered("acme",2500);
        await topup.start("owner-acme",topupBody,NOW,fakeProvider(!existing).provider);
        clock.value=NOW+1000;
        const session=await new SessionService(db).create("owner-acme",NOW);
        // A second live session must not lend authority to the original request.
        await new SessionService(db).create("owner-acme",NOW+1);
        let afterChange:ReturnType<typeof handoffSnapshot>|undefined;
        const raced=interleaveHandoff(db,handoffBoundary(boundary),()=>{
          if(state==="revoked")sql.prepare("UPDATE auth_sessions SET revoked_at=1,revoked_reason='signed_out' WHERE id=?").run(session.sessionId);
          if(state==="expired")sql.prepare("UPDATE auth_sessions SET expires_at=? WHERE id=?").run(clock.value,session.sessionId);
          if(state==="guest")sql.exec("UPDATE accounts SET platform_role='guest' WHERE id='owner-acme'");
          if(state==="disabled")sql.exec("UPDATE accounts SET disabled_at=1 WHERE id='owner-acme'");
          afterChange=handoffSnapshot(sql);
        },boundary==="order-read");
        const guarded=mutationDatabase(raced,{sessionId:session.sessionId,accountId:"owner-acme",
          email:"owner-acme@p.test",expiresAt:session.expiresAt,platformRole:"user"});
        const {provider,calls}=fakeProvider();
        await assert.rejects(new BusinessTopupService(guarded,newId).start("owner-acme",topupBody,
          boundary==="hold-write"||boundary==="pre-provider"?NOW+10*60*1000:NOW+1000,provider),MutationPermissionError);
        assert.ok(afterChange);
        assert.equal(calls.length,boundary==="provider-return"?1:0);
        assert.deepEqual(handoffSnapshot(sql),afterChange);
        assert.equal(count(sql,"mutation_authorization_guards"),0);
      }finally{sql.close();}
    });
  }
}

/** SQL-only historical payment states keep handoff races independent of reconciliation. */
function historicalTopupLoss(sql:DatabaseSync,kind:"entry"|"topup",change:"new-loss"|"increased-loss"|"approval-revoked"):()=>void {
  sql.prepare("INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,"+
    "currency,pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at) "+
    "SELECT 'historical',participant_id,company_id,campaign_id,mode,?,amount_minor,support_minor,currency,"+
    "pricing_version_id,pricing_tier_id,'cs_test_historical',?,? FROM payment_orders WHERE kind='topup' LIMIT 1")
    .run(kind,NOW-CHECKOUT_HOLD_MS-CHECKOUT_SETTLE_MS-1,NOW-CHECKOUT_SETTLE_MS-1);
  const event=(sequence:number,lost:number)=>sql.prepare("INSERT INTO payment_events(id,provider_event_id,order_id,sequence,"+
    "kind,confirmed_minor,reversed_minor,lost_minor,occurred_at,recorded_at,payload_hash) "+
    "VALUES (?,?,'historical',?,'disputed',1000,?,?,?,?,'test')")
    .run("historical-"+sequence,"historical-event-"+sequence,sequence,lost,lost,NOW,NOW);
  event(1,change==="new-loss"?0:100);
  if(change!=="new-loss")sql.prepare("INSERT INTO company_reentry_approvals "+
    "(dispute_order_id,lost_minor,company_id,approved_by,approved_at,note) "+
    "VALUES ('historical',100,'acme','admin-acme',?,'Historical test approval')").run(NOW);
  return ()=>{
    if(change==="approval-revoked")sql.exec("DELETE FROM company_reentry_approvals WHERE dispute_order_id='historical'");
    else event(2,change==="new-loss"?100:101);
  };
}
for(const kind of ["entry","topup"] as const)for(const change of ["new-loss","increased-loss","approval-revoked"] as const){
  for(const existing of [false,true])for(const boundary of ["order-read","hold-write","pre-provider","provider-return"] as const){
    if(existing&&boundary==="hold-write")continue;
    test("company-wide lost "+kind+" "+change+" at "+boundary+" blocks "+(existing?"existing":"new")+" topup",async()=>{
      const {sql,db,topup,entered}=setup();
      try{
        await entered("acme",2500);
        await topup.start("owner-acme",topupBody,NOW,fakeProvider(!existing).provider);
        const revoke=historicalTopupLoss(sql,kind,change);
        let afterChange:ReturnType<typeof handoffSnapshot>|undefined;
        const raced=interleaveHandoff(db,handoffBoundary(boundary),()=>{revoke();afterChange=handoffSnapshot(sql);},boundary==="order-read");
        const {provider,calls}=fakeProvider();
        assert.deepEqual(await new BusinessTopupService(raced,newId).start("owner-acme",topupBody,
          boundary==="hold-write"||boundary==="pre-provider"?NOW+10*60*1000:NOW+1000,provider),
          {status:"rejected",reason:"reentry_needs_approval"});
        assert.ok(afterChange);assert.deepEqual(handoffSnapshot(sql),afterChange);
        assert.equal(calls.length,boundary==="provider-return"?1:0);
      }finally{sql.close();}
    });
  }
}

test("a reconciled lost topup blocks quote, preview, new topup INSERT and new entry; valid approval lifts only its loss",async()=>{
  const {sql,db,topup,entry,entered,confirmedTopup,stripe,reconciler,fetch}=setup();
  try{
    await entered("acme",2500);
    const lost=await confirmedTopup("acme",1000,60_000);
    const {provider,calls}=fakeProvider();
    const raced=interleaveHandoff(db,query=>query.startsWith("INSERT INTO payment_orders"),async()=>{
      stripe.set(lost,paid(lost,1000,{disputes:[{status:"lost",amountMinor:1000}]}));
      await reconciler.reconcile(input("evt_topup_loss",lost,70_000),fetch);
    });
    const result=await new BusinessTopupService(raced,newId).start("owner-acme",topupBody,NOW+70_000,provider);
    assert.deepEqual(result,{status:"rejected",reason:"reentry_needs_approval"});
    assert.equal(calls.length,0);assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1);
    assert.deepEqual(await topup.quote("owner-acme","acme",NOW+80_000),{status:"ok",value:{status:"reentry_needs_approval"},roleMayPay:true});
    assert.deepEqual(await topup.preview("owner-acme",topupBody,NOW+80_000),{status:"rejected",reason:"reentry_needs_approval"});
    assert.deepEqual(await topup.start("owner-acme",topupBody,NOW+80_000,provider),{status:"rejected",reason:"reentry_needs_approval"});
    sql.prepare("INSERT INTO company_reentry_approvals(dispute_order_id,lost_minor,company_id,approved_by,approved_at,note) VALUES (?,1000,'acme','admin-acme',?,'Test approval')")
      .run(lost,NOW+81_000);
    assert.equal((await topup.start("admin-acme",topupBody,NOW+82_000,provider)).status,"created");
    sql.exec("DELETE FROM company_reentry_approvals; DELETE FROM founding_entries WHERE company_id='acme'");
    assert.deepEqual(await entry.start("owner-acme",{...topupBody,amountMinor:2500},NOW+83_000,provider),
      {status:"rejected",reason:"reentry_needs_approval"});
  }finally{sql.close();}
});

for(const boundary of ["pre-provider","provider-return"] as const)test("an open company dispute at "+boundary+" refuses a pending topup",async()=>{
  const {sql,db,topup,entered}=setup();
  try{
    await entered("acme",2500);
    await topup.start("owner-acme",topupBody,NOW,fakeProvider(true).provider);
    let afterChange:ReturnType<typeof handoffSnapshot>|undefined;
    const raced=interleaveHandoff(db,handoffBoundary(boundary),()=>{
      sql.exec("UPDATE support_records SET state='disputed' WHERE order_id IN (SELECT id FROM payment_orders WHERE company_id='acme')");
      afterChange=handoffSnapshot(sql);
    });
    const {provider,calls}=fakeProvider();
    assert.deepEqual(await new BusinessTopupService(raced,newId).start("owner-acme",topupBody,NOW+1000,provider),
      {status:"rejected",reason:"dispute_open"});
    assert.deepEqual(handoffSnapshot(sql),afterChange);assert.equal(calls.length,boundary==="provider-return"?1:0);
  }finally{sql.close();}
});

test("native SQLite expiry refuses a topup whose submitted authorization is queued while still live",async()=>{
  const {sql,db,topup,entered}=setup({nativeClock:true});
  try{
    await entered("acme",2500);
    const at=Date.now();
    await topup.start("owner-acme",topupBody,at,fakeProvider(true).provider);
    const expiry=Date.now()+1000;
    sql.prepare("UPDATE payment_orders SET expires_at=? WHERE kind='topup'").run(expiry);
    const before=handoffSnapshot(sql);
    let submittedWhileLive=false;
    const raced=interleaveHandoff(db,handoffAuthority,async()=>{
      submittedWhileLive=Date.now()<expiry;
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,expiry-Date.now()+25)));
      assert.ok(Date.now()>=expiry);
    });
    const {provider,calls}=fakeProvider();
    assert.deepEqual(await new BusinessTopupService(raced,newId).start("owner-acme",topupBody,at,provider),
      {status:"rejected",reason:"forbidden"});
    assert.ok(submittedWhileLive);assert.equal(calls.length,0);assert.deepEqual(handoffSnapshot(sql),before);
  }finally{sql.close();}
});

test("current Admin and original session may resume a late topup with one hold, terms and audit; a competing CAS is reloaded",async()=>{
  const {sql,db,clock,topup,entered}=setup();
  try{
    await entered("acme",2500);
    await topup.start("owner-acme",topupBody,NOW,fakeProvider(true).provider);
    const session=await new SessionService(db).create("admin-acme",NOW);
    clock.value=NOW+10*60*1000;
    const winningExpiry=clock.value+CHECKOUT_HOLD_MS+1000;
    const raced=interleaveHandoff(db,topupHoldWrite,()=>{sql.prepare("UPDATE payment_orders SET expires_at=? WHERE kind='topup'").run(winningExpiry);});
    const guarded=mutationDatabase(raced,{sessionId:session.sessionId,accountId:"admin-acme",email:"admin-acme@p.test",expiresAt:session.expiresAt,platformRole:"user"});
    const {provider,calls}=fakeProvider();
    const result=await new BusinessTopupService(guarded,newId).start("admin-acme",topupBody,clock.value,provider);
    assert.equal(result.status,"resumed");assert.equal(calls[0].expiresAt,winningExpiry);
    const before=handoffSnapshot(sql);
    assert.deepEqual(await new BusinessTopupService(guarded,newId).start("admin-acme",topupBody,clock.value+1,provider),result);
    assert.deepEqual(calls[0],calls[1]);assert.deepEqual(handoffSnapshot(sql),before);
    assert.equal(count(sql,"payment_terms_acceptances"),2);assert.equal(count(sql,"audit_events WHERE action='payment.topup_started'"),1);
    assert.equal(count(sql,"mutation_authorization_guards"),0);
  }finally{sql.close();}
});
for(const conflicting of [false,true])test("concurrent topup provider "+(conflicting?"conflict":"replay")+" retains canonical session",async()=>{
  const {sql,topup,entered}=setup();
  try{
    await entered("acme",2500);
    await topup.start("owner-acme",topupBody,NOW,fakeProvider(true).provider);
    let reached!:()=>void,release!:(session:{id:string;url:string})=>void,asked:CheckoutOrder|undefined;
    const waiting=new Promise<void>(resolve=>{reached=resolve;}),response=new Promise<{id:string;url:string}>(resolve=>{release=resolve;});
    const slow=topup.start("owner-acme",topupBody,NOW+1000,{mode:"test",async create(order){asked=order;reached();return response;}});
    await waiting;
    const fast=await topup.start("admin-acme",topupBody,NOW+1000,fakeProvider().provider);assert.equal(fast.status,"resumed");assert.ok(asked);
    const before=handoffSnapshot(sql);
    release({id:conflicting?"cs_test_conflicting":"cs_test_"+asked.id,url:conflicting?"https://checkout.stripe.test/conflict":"https://checkout.stripe.test/c/"+asked.id});
    const result=await slow;
    if(conflicting)assert.deepEqual(result,{status:"rejected",reason:"provider_unavailable"});else assert.deepEqual(result,fast);
    assert.deepEqual(handoffSnapshot(sql),before);assert.equal(count(sql,"payment_orders WHERE kind='topup'"),1);
  }finally{sql.close();}
});


for(const change of ["closed","confirmed"] as const)for(const existing of [false,true]){
  test("topup "+change+" during provider work refuses "+(existing?"existing":"new")+" canonical URL",async()=>{
    const {sql,db,topup,entered}=setup();
    try{
      await entered("acme",2500);
      await topup.start("owner-acme",topupBody,NOW,fakeProvider(!existing).provider);
      let afterChange:ReturnType<typeof handoffSnapshot>|undefined;
      const raced=interleaveHandoff(db,handoffProviderWrite,()=>{
        const order=rows(sql,"SELECT id FROM payment_orders WHERE kind='topup'")[0].id;
        if(change==="closed")sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+1000,order);
        else sql.prepare("INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,occurred_at,recorded_at,payload_hash) VALUES ('during','during',?,1,'confirmed',1000,0,?,?,'test')")
          .run(order,NOW+1000,NOW+1000);
        afterChange=handoffSnapshot(sql);
      });
      const {provider,calls}=fakeProvider();
      assert.deepEqual(await new BusinessTopupService(raced,newId).start("owner-acme",topupBody,NOW+1000,provider),
        {status:"rejected",reason:"forbidden"});
      assert.equal(calls.length,1);assert.deepEqual(handoffSnapshot(sql),afterChange);
    }finally{sql.close();}
  });
}
test("a still-live first topup session requested late extends exactly once and keeps its canonical identity",async()=>{
  const {sql,clock,topup,entered}=setup();
  try{
    await entered("acme",2500);
    await topup.start("owner-acme",topupBody,NOW,fakeProvider(true).provider);
    clock.value=NOW+10*60*1000;
    const asked:CheckoutOrder[]=[];
    const provider:CheckoutProvider={mode:"test",async create(order){
      asked.push(order);assert.ok(order.expiresAt-clock.value>=30*60*1000);
      return {id:"cs_test_"+order.id,url:"https://checkout.stripe.test/c/"+order.id};
    }};
    const resumed=await topup.start("admin-acme",topupBody,clock.value,provider);
    assert.equal(resumed.status,"resumed");assert.equal(asked[0].expiresAt,clock.value+CHECKOUT_HOLD_MS);
    const before=handoffSnapshot(sql);
    assert.deepEqual(await topup.start("admin-acme",topupBody,clock.value+1,provider),resumed);
    assert.deepEqual(asked[0],asked[1]);assert.deepEqual(handoffSnapshot(sql),before);
  }finally{sql.close();}
});
test("direct topup handoff requires the current caller instead of using the order's original payer",async()=>{
  const {sql,db,topup,entered}=setup();
  try{
    await entered("acme",2500);
    await topup.start("owner-acme",topupBody,NOW,fakeProvider(true).provider);
    const id=String(rows(sql,"SELECT id FROM payment_orders WHERE kind='topup'")[0].id);
    const order=await loadCheckoutOrder(db,id,"topup");assert.ok(order);
    const {provider,calls}=fakeProvider(),before=handoffSnapshot(sql);
    assert.deepEqual(await openCheckoutSession(db,order,provider,"resumed",NOW+1000),{status:"rejected",reason:"forbidden"});
    assert.equal(calls.length,0);assert.deepEqual(handoffSnapshot(sql),before);
  }finally{sql.close();}
});
