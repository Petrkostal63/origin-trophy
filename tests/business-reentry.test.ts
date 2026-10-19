import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { BusinessCheckoutService, type CheckoutProvider } from "../lib/business/checkout.ts";
import { CompanyReentryService } from "../lib/business/reentry.ts";
import { BLOCKED_PAGE_LIMIT } from "../lib/business/reentry-limits.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "../lib/business/payment-terms.ts";
import { PaymentReconciler, type ProviderPayment, type ReconcileOrder } from "../lib/preseason/reconcile.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import {mutationDatabase,MutationPermissionError} from "../lib/auth/mutation-database.ts";
import type {SessionIdentity} from "../lib/auth/session.ts";
import {installDatabaseClock} from "./helpers/database-clock.ts";

/**
 * Founder decision, 2026-10-05: a company that LOST a bank dispute cannot start
 * a new checkout until an operator approves its re-entry, on the record; a
 * company refunded on request may return at once. What is under test: the block
 * is derived from real reconciled payment state, it is enforced inside the
 * order-creating statement, an approval clears one dispute only, and approving
 * is operator-only, idempotent and audited.
 */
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
const rows=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>sql.prepare(query).all(...values).map(row=>({...row}));

function setup() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  const db=adapter(sql);
  const account=(id:string,{verified=true,disabled=false}={})=>sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
    work_email_verified_at,disabled_at,created_at) VALUES (?,'password',?,?,1,?,?,1)`)
    .run(id,`${id}@p.test`,`${id}@p.test`,verified?1:null,disabled?1:null);
  const company=(id:string)=>{
    account(`owner-${id}`);
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
      VALUES (?,?,?,?,?,?,'CZ','Manufacturing','',1,'verified')`).run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,`${id}.test`);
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
  const operator=(id:string,options?:{verified?:boolean;disabled?:boolean})=>{
    account(id,options);
    sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES (?,'operator',1)").run(id);
  };
  const provider:CheckoutProvider={mode:"test",async create(order) { return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/c/${order.id}`}; }};
  const checkout=new BusinessCheckoutService(db,newId);
  const start=(companyId:string,at=NOW)=>checkout.start(`owner-${companyId}`,{companyId,amountMinor:2500,...terms},at,provider);
  /** A started entry order, then the provider's reading of its payment, applied through the real reconciler. */
  const payments=new Map<string,ProviderPayment>();
  let events=0;
  const settle=async(orderId:string,change:Partial<ProviderPayment>)=>{
    payments.set(orderId,{orderId,companyId:null,checkoutId:`cs_test_${orderId}`,currency:"EUR",receivedMinor:2500,refundedMinor:0,
      disputes:[],paidAt:NOW+1000,closed:false,...change});
    return new PaymentReconciler(db,newId).reconcile({providerEventId:`evt_${++events}`,orderId,mode:"test",observedAt:NOW+2000,now:NOW+3000},
      async(order:ReconcileOrder&{providerCheckoutId:string})=>{
        const reading=structuredClone(payments.get(order.id)!);
        return {...reading,companyId:reading.companyId??order.companyId};
      });
  };
  const order=async(companyId:string,at=NOW)=>{
    const result=await start(companyId,at);
    if(result.status!=="created")throw new Error(`checkout not created: ${JSON.stringify(result)}`);
    return result.orderId;
  };
  const lostDispute=async(companyId:string,at=NOW)=>{
    const id=await order(companyId,at);
    await settle(id,{});
    await settle(id,{disputes:[{status:"lost",amountMinor:2500}]});
    return id;
  };
  const approve=(accountId:string,companyId:unknown,orderId:unknown,note:unknown="Reviewed the dispute and the company",at=NOW+10_000)=>
    new CompanyReentryService(db).approve(accountId,companyId,orderId,note,at);
  return {sql,db,company,operator,account,checkout,start,order,settle,lostDispute,approve,service:new CompanyReentryService(db)};
}
const refusal=(result:{status:string;reason?:string})=>result.status==="rejected"?result.reason:result.status;

test("a lost dispute blocks a new checkout - quote and start - with its own reason, and nothing is written or sent",async()=>{
  const {sql,company,lostDispute,checkout,start}=setup();
  try {
    company("acme");
    const disputed=await lostDispute("acme");
    const before=rows(sql,"SELECT COUNT(*) AS n FROM payment_orders");
    const quote=await checkout.quote("owner-acme","acme",NOW+60_000);
    assert.deepEqual(quote.status==="ok"&&quote.value,{status:"reentry_needs_approval"});
    assert.equal(refusal(await start("acme",NOW+60_000)),"reentry_needs_approval");
    assert.deepEqual(rows(sql,"SELECT COUNT(*) AS n FROM payment_orders"),before,"no order for the refused start");
    assert.equal(rows(sql,"SELECT 1 FROM founding_entries").length,0,"the lost dispute took the place back");
    assert.equal(rows(sql,"SELECT 1 FROM company_reentry_approvals WHERE dispute_order_id=?",disputed).length,0);
  } finally {sql.close();}
});

test("a pre-0031 lost dispute (lost_minor 0) blocks only once its order is reconciled again, and reconciling changes no money",async()=>{
  const {sql,company,lostDispute,settle,checkout,start}=setup();
  try {
    company("acme");
    const id=await lostDispute("acme");
    // Simulate rows written before migration 0031: the column defaulted to 0.
    sql.prepare("UPDATE payment_events SET lost_minor=0 WHERE order_id=?").run(id);
    const money=()=>({
      ledger:rows(sql,"SELECT category,direction,SUM(amount_minor) AS total FROM commercial_ledger_entries WHERE order_id=? GROUP BY category,direction ORDER BY category,direction",id),
      support:rows(sql,"SELECT state FROM support_records WHERE order_id=?",id),
      founding:rows(sql,"SELECT COUNT(*) AS n FROM founding_entries"),
    });
    const before=money();
    const quote=await checkout.quote("owner-acme","acme",NOW+60_000);
    assert.notDeepEqual(quote.status==="ok"&&quote.value,{status:"reentry_needs_approval"},"not yet blocked: the lost amount was never recorded");
    // The provider still reports the lost dispute; the next reconcile records it.
    assert.equal(await settle(id,{disputes:[{status:"lost",amountMinor:2500}]}),"applied");
    assert.equal(rows(sql,"SELECT lost_minor FROM payment_events WHERE order_id=? ORDER BY sequence DESC LIMIT 1",id)[0].lost_minor,2500);
    assert.deepEqual(money(),before,"ledger sums, support state and founding places are unchanged");
    assert.equal(refusal(await start("acme",NOW+60_000)),"reentry_needs_approval");
  } finally {sql.close();}
});

test("the block is enforced inside the order statement: a dispute lost between the quote and the write writes nothing",async()=>{
  const {sql,db,company,order,settle,provider}=(()=>{const s=setup();return {...s,provider:{mode:"test",async create(o:{id:string}) {return {id:`cs_test_${o.id}`,url:`https://x.test/${o.id}`};}} as CheckoutProvider};})();
  try {
    company("acme");
    const first=await order("acme");
    await settle(first,{});
    await settle(first,{refundedMinor:2500});
    // Refunded on request: the company is free, so the quote passes.
    let release=()=>{}; let arrived=()=>{};
    const gate=new Promise<void>(resolve=>{release=resolve;});
    const reached=new Promise<void>(resolve=>{arrived=resolve;});
    const held:Database={prepare:query=>db.prepare(query),async batch<T>(statements:Statement[]) {arrived();await gate;return db.batch<T>(statements);}};
    const racing=new BusinessCheckoutService(held,newId).start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+60_000,provider);
    await reached;
    // The bank decides against the company after the quote was read, before the write.
    await settle(first,{disputes:[{status:"lost",amountMinor:2500}]});
    assert.equal(rows(sql,"SELECT kind FROM payment_events WHERE order_id=? ORDER BY sequence DESC LIMIT 1",first)[0].kind,"disputed");
    release();
    assert.equal(refusal(await racing),"reentry_needs_approval");
    assert.deepEqual(rows(sql,"SELECT COUNT(*) AS n FROM payment_orders"),[{n:1}],"only the first order exists");
  } finally {sql.close();}
});

test("merge guard: the same order statement still enforces the daily limit (entry and top-up kinds) beside the dispute block - bindings line up",async()=>{
  const {sql,db,company,order,settle,provider}=(()=>{const s=setup();return {...s,provider:{mode:"test",async create(o:{id:string}) {return {id:`cs_test_${o.id}`,url:`https://x.test/${o.id}`};}} as CheckoutProvider};})();
  try {
    company("acme");
    const first=await order("acme");
    await settle(first,{});
    await settle(first,{refundedMinor:2500});
    let release=()=>{}; let arrived=()=>{};
    const gate=new Promise<void>(resolve=>{release=resolve;});
    const reached=new Promise<void>(resolve=>{arrived=resolve;});
    const held:Database={prepare:query=>db.prepare(query),async batch<T>(statements:Statement[]) {arrived();await gate;return db.batch<T>(statements);}};
    const racing=new BusinessCheckoutService(held,newId).start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+60_000,provider);
    await reached;
    // Three unpaid checkouts (top-ups and an entry) land after the quote was read: three attempts today.
    // (The first order was paid, then refunded: a successful payment, so it is not an attempt.)
    for(const [id,kind] of [["fill-1","topup"],["fill-2","entry"],["fill-3","topup"]])
      sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
        pricing_version_id,pricing_tier_id,provider_checkout_id,provider_closed_at,created_at,expires_at)
        SELECT ?,participant_id,company_id,campaign_id,mode,?,amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,
        'cs_'||?,?,?,? FROM payment_orders WHERE id=?`).run(id,kind,id,NOW+30_000,NOW+30_000,NOW+10_000,first);
    release();
    assert.equal(refusal(await racing),"too_many_attempts");
    assert.deepEqual(rows(sql,"SELECT COUNT(*) AS n FROM payment_orders"),[{n:4}],"the refused statement wrote no order");
  } finally {sql.close();}
});

test("a company refunded on request may return at once; an open or a won dispute does not trigger this rule",async()=>{
  const {sql,company,order,settle,start,service,operator,checkout}=setup();
  try {
    company("refunded"); company("open"); company("won"); operator("op");
    const refunded=await order("refunded");
    await settle(refunded,{}); await settle(refunded,{refundedMinor:2500});
    assert.equal((await start("refunded",NOW+60_000)).status,"created","refunded on request: no approval needed");

    const open=await order("open");
    await settle(open,{}); await settle(open,{disputes:[{status:"open",amountMinor:2500}]});
    // The place is held until the dispute is decided, so the company is "entered" - not blocked for re-entry.
    const quote=await checkout.quote("owner-open","open",NOW+60_000);
    assert.deepEqual(quote.status==="ok"&&quote.value,{status:"entered"});

    const won=await order("won");
    await settle(won,{}); await settle(won,{disputes:[{status:"open",amountMinor:2500}]}); await settle(won,{disputes:[{status:"won",amountMinor:2500}]});
    const wonQuote=await checkout.quote("owner-won","won",NOW+60_000);
    assert.deepEqual(wonQuote.status==="ok"&&wonQuote.value,{status:"entered"});
    assert.deepEqual(await service.blocked("op"),[],"nobody is waiting for approval");
  } finally {sql.close();}
});

test("an operator's approval unblocks that dispute, is audited, and can be repeated without effect",async()=>{
  const {sql,company,operator,lostDispute,approve,start,service}=setup();
  try {
    company("acme"); operator("op"); operator("op2");
    const disputed=await lostDispute("acme");
    const listed=await service.blocked("op");
    assert.deepEqual(listed.map(row=>({company:row.companyId,order:row.disputeOrderId,amount:row.amountMinor})),
      [{company:"acme",order:disputed,amount:2500}]);
    assert.deepEqual(await approve("op","acme",disputed),{status:"approved",disputeOrderId:disputed});
    assert.deepEqual(rows(sql,"SELECT company_id,approved_by,approved_at,note FROM company_reentry_approvals"),
      [{company_id:"acme",approved_by:"op",approved_at:NOW+10_000,note:"Reviewed the dispute and the company"}]);
    const audit=()=>rows(sql,"SELECT actor_id,action,target_id,details_json,created_at FROM audit_events WHERE action='company.reentry_approved'");
    assert.equal(audit().length,1);
    assert.deepEqual({...audit()[0],details_json:JSON.parse(String(audit()[0].details_json))},
      {actor_id:"op",action:"company.reentry_approved",target_id:"acme",created_at:NOW+10_000,
        details_json:{disputeOrderId:disputed,lostMinor:2500,note:"Reviewed the dispute and the company"}});
    assert.deepEqual(await service.blocked("op"),[]);
    // Repeating - by anyone - changes nothing and keeps the first approver.
    assert.deepEqual(await approve("op2","acme",disputed,"second note",NOW+20_000),{status:"already_approved",disputeOrderId:disputed});
    assert.equal(rows(sql,"SELECT approved_by FROM company_reentry_approvals")[0].approved_by,"op");
    assert.equal(audit().length,1);
    assert.equal((await start("acme",NOW+60_000)).status,"created","approved: the company may check out again");
  } finally {sql.close();}
});

test("an approval clears one dispute only: a second lost dispute blocks again",async()=>{
  const {sql,company,operator,lostDispute,approve,start,service}=setup();
  try {
    company("acme"); operator("op");
    const first=await lostDispute("acme");
    await approve("op","acme",first);
    const second=await lostDispute("acme",NOW+60_000);
    assert.notEqual(second,first);
    assert.equal(refusal(await start("acme",NOW+120_000)),"reentry_needs_approval");
    assert.deepEqual((await service.blocked("op")).map(row=>row.disputeOrderId),[second]);
    // The old approval cannot be reused for the new dispute.
    assert.deepEqual(await approve("op","acme",first),{status:"already_approved",disputeOrderId:first});
    assert.equal(refusal(await start("acme",NOW+120_000)),"reentry_needs_approval");
    await approve("op","acme",second);
    assert.equal((await start("acme",NOW+180_000)).status,"created");
  } finally {sql.close();}
});

test("only a verified, enabled operator who is not a member may approve; every refusal writes nothing",async()=>{
  const {sql,company,operator,account,lostDispute,approve,service}=setup();
  try {
    company("acme"); company("other");
    operator("op"); operator("unverified",{verified:false}); operator("disabled",{disabled:true});
    account("plain");
    // An operator who belongs to the company may not approve for it.
    operator("member-op");
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('acme','member-op','admin',1)").run();
    const disputed=await lostDispute("acme");
    for(const who of ["plain","unverified","disabled","owner-acme","nobody"])
      assert.deepEqual(await approve(who,"acme",disputed),{status:"rejected",reason:"forbidden"},who);
    assert.deepEqual(await approve("member-op","acme",disputed),{status:"rejected",reason:"own_company"});
    // Wrong company for the dispute, an unknown order, and malformed input.
    assert.deepEqual(await approve("op","other",disputed),{status:"rejected",reason:"not_found"});
    assert.deepEqual(await approve("op","acme","no-such-order"),{status:"rejected",reason:"not_found"});
    for(const [company_,order,note] of [["acme",disputed,"   "],["acme",disputed,""],["acme",disputed,"x".repeat(2001)],["acme",disputed,7],
      ["acme",42,"ok"],["a b",disputed,"ok"],[null,disputed,"ok"]])
      assert.deepEqual(await approve("op",company_,order,note),{status:"rejected",reason:"invalid_request"},String(note).slice(0,10));
    assert.equal(rows(sql,"SELECT 1 FROM company_reentry_approvals").length,0);
    assert.equal(rows(sql,"SELECT 1 FROM audit_events WHERE action='company.reentry_approved'").length,0);
    // Listing is operator-only too.
    for(const who of ["plain","unverified","owner-acme"])await assert.rejects(()=>service.blocked(who),/Platform access denied|Verified work-email/,who);
    // An order that was merely refunded, not lost, cannot be approved either.
  } finally {sql.close();}
});

test("a refunded-not-lost order cannot be approved: nothing there to approve",async()=>{
  const {sql,company,operator,order,settle,approve}=setup();
  try {
    company("acme"); operator("op");
    const id=await order("acme");
    await settle(id,{}); await settle(id,{refundedMinor:2500});
    assert.deepEqual(await approve("op","acme",id),{status:"rejected",reason:"not_found"});
    assert.equal(rows(sql,"SELECT 1 FROM company_reentry_approvals").length,0);
  } finally {sql.close();}
});

const blockedBy=async(service:CompanyReentryService)=>(await service.blocked("op")).map(row=>row.disputeOrderId);

test("lost dispute plus a second still-open dispute on the same payment blocks; an open dispute alone does not",async()=>{
  const {sql,company,operator,order,settle,start,service,checkout}=setup();
  try {
    company("acme"); company("open-only"); operator("op");
    const id=await order("acme");
    await settle(id,{});
    // The support record says "disputed" (one is open) - the lost 1000 still blocks.
    await settle(id,{disputes:[{status:"lost",amountMinor:1000},{status:"open",amountMinor:1500}]});
    assert.equal(rows(sql,"SELECT state FROM support_records WHERE order_id=?",id)[0].state,"disputed");
    assert.equal(rows(sql,"SELECT lost_minor FROM payment_events WHERE order_id=? ORDER BY sequence DESC LIMIT 1",id)[0].lost_minor,1000);
    assert.deepEqual(await blockedBy(service),[id]);
    // Blocked ahead of "entered": the founding place is still held, but re-entry needs approval first once the open one is decided.
    await settle(id,{disputes:[{status:"lost",amountMinor:1000},{status:"won",amountMinor:1500}]});
    assert.deepEqual(await blockedBy(service),[id],"the open one won; the lost one still stands");

    const open=await order("open-only");
    await settle(open,{}); await settle(open,{disputes:[{status:"open",amountMinor:2500}]});
    assert.deepEqual(await blockedBy(service),[id],"an open dispute alone is not a block");
    const quote=await checkout.quote("owner-open-only","open-only",NOW+60_000);
    assert.deepEqual(quote.status==="ok"&&quote.value,{status:"entered"});
    void start;
  } finally {sql.close();}
});

test("a partial-amount lost dispute blocks, and the block names the amount lost",async()=>{
  const {sql,company,operator,order,settle,start,service}=setup();
  try {
    company("acme"); operator("op");
    const id=await order("acme");
    await settle(id,{}); await settle(id,{disputes:[{status:"lost",amountMinor:700}]});
    const listed=await service.blocked("op");
    assert.deepEqual(listed.map(row=>({order:row.disputeOrderId,amount:row.amountMinor})),[{order:id,amount:700}]);
    // A partial loss leaves the company its place, so it is "entered" and cannot start another order anyway.
    assert.notEqual(refusal(await start("acme",NOW+60_000)),"created");
  } finally {sql.close();}
});

test("a dispute lost and then won (reinstated) no longer blocks",async()=>{
  const {sql,company,operator,order,settle,service,checkout}=setup();
  try {
    company("acme"); operator("op");
    const id=await order("acme");
    await settle(id,{}); await settle(id,{disputes:[{status:"lost",amountMinor:2500}]});
    assert.deepEqual(await blockedBy(service),[id]);
    await settle(id,{disputes:[{status:"won",amountMinor:2500}]});
    assert.equal(rows(sql,"SELECT kind,lost_minor FROM payment_events WHERE order_id=? ORDER BY sequence DESC LIMIT 1",id)[0].lost_minor,0);
    assert.deepEqual(await blockedBy(service),[]);
    const quote=await checkout.quote("owner-acme","acme",NOW+60_000);
    assert.deepEqual(quote.status==="ok"&&quote.value,{status:"entered"},"reinstated: the company holds its place again");
  } finally {sql.close();}
});

test("a refund after a lost dispute does not lift the block",async()=>{
  const {sql,company,operator,order,settle,start,service}=setup();
  try {
    company("acme"); operator("op");
    const id=await order("acme");
    await settle(id,{}); await settle(id,{disputes:[{status:"lost",amountMinor:2500}]});
    await settle(id,{disputes:[{status:"lost",amountMinor:2500}],refundedMinor:2500});
    assert.equal(rows(sql,"SELECT kind FROM payment_events WHERE order_id=? ORDER BY sequence DESC LIMIT 1",id)[0].kind,"disputed");
    assert.deepEqual(await blockedBy(service),[id]);
    assert.equal(refusal(await start("acme",NOW+60_000)),"reentry_needs_approval");
    // Also for a partial loss followed by a refund of the rest.
    company("beta");
    const beta=await order("beta");
    await settle(beta,{}); await settle(beta,{disputes:[{status:"lost",amountMinor:1000}]});
    await settle(beta,{disputes:[{status:"lost",amountMinor:1000}],refundedMinor:1500});
    assert.ok((await blockedBy(service)).includes(beta));
  } finally {sql.close();}
});

test("an approval covers the amount lost when it was given: a further loss on the same order blocks again",async()=>{
  const {sql,company,operator,order,settle,approve,start,service}=setup();
  try {
    company("acme"); operator("op");
    const id=await order("acme");
    await settle(id,{}); await settle(id,{disputes:[{status:"lost",amountMinor:1000},{status:"open",amountMinor:1500}]});
    assert.deepEqual(await approve("op","acme",id),{status:"approved",disputeOrderId:id});
    assert.deepEqual(await blockedBy(service),[]);
    assert.deepEqual(await approve("op","acme",id,"again"),{status:"already_approved",disputeOrderId:id});
    // The open dispute is lost after the approval.
    await settle(id,{disputes:[{status:"lost",amountMinor:1000},{status:"lost",amountMinor:1500}]});
    assert.deepEqual((await service.blocked("op")).map(row=>({order:row.disputeOrderId,amount:row.amountMinor})),[{order:id,amount:2500}]);
    assert.equal(refusal(await start("acme",NOW+60_000)),"reentry_needs_approval");
    assert.deepEqual(await approve("op","acme",id,"second loss reviewed",NOW+30_000),{status:"approved",disputeOrderId:id});
    assert.deepEqual(rows(sql,"SELECT lost_minor FROM company_reentry_approvals ORDER BY lost_minor"),[{lost_minor:1000},{lost_minor:2500}]);
    assert.deepEqual(rows(sql,"SELECT id FROM audit_events WHERE action='company.reentry_approved' ORDER BY id"),
      [{id:`reentry-approved:${id}:1000`},{id:`reentry-approved:${id}:2500`}]);
    assert.deepEqual(await blockedBy(service),[]);
    assert.equal((await start("acme",NOW+60_000)).status,"created");
  } finally {sql.close();}
});

test("the existing-approval lookup is scoped to the company: a mismatched company is not_found, never already_approved",async()=>{
  const {sql,company,operator,lostDispute,approve}=setup();
  try {
    company("acme"); company("other"); operator("op");
    const id=await lostDispute("acme");
    assert.equal((await approve("op","acme",id)).status,"approved");
    assert.deepEqual(await approve("op","other",id),{status:"rejected",reason:"not_found"});
    assert.deepEqual(await approve("op","acme",id),{status:"already_approved",disputeOrderId:id});
    assert.equal(rows(sql,"SELECT 1 FROM company_reentry_approvals").length,1);
  } finally {sql.close();}
});

test("the queue lists at most its page limit, oldest first, and the limit is what the page announces",async()=>{
  const {sql,company,operator,lostDispute,service}=setup();
  try {
    operator("op");
    company("a"); company("b");
    const a=await lostDispute("a",NOW); const b=await lostDispute("b",NOW+5000);
    assert.deepEqual(await blockedBy(service),[a,b]);
    assert.equal(BLOCKED_PAGE_LIMIT,200);
    assert.match(await (await import("node:fs/promises")).readFile("components/reentry-workspace.tsx","utf8"),/companies\.length>=BLOCKED_PAGE_LIMIT/);
  } finally {sql.close();}
});

const approvalState=(sql:DatabaseSync)=>({
  approvals:rows(sql,"SELECT * FROM company_reentry_approvals ORDER BY dispute_order_id,lost_minor"),
  audits:rows(sql,"SELECT * FROM audit_events ORDER BY id"),
  permits:rows(sql,"SELECT * FROM mutation_authorization_guards ORDER BY id"),
});

/** Queue a call after all its prechecks, immediately before its atomic batch. */
function heldApproval(db:Database){
  let release=()=>{};let arrived=()=>{};
  const gate=new Promise<void>(settle=>{release=settle;});
  const reached=new Promise<void>(settle=>{arrived=settle;});
  const held:Database={prepare:query=>db.prepare(query),async batch<T>(statements:Statement[]){arrived();await gate;return db.batch<T>(statements);}};
  return {db:held,release,reached};
}

/** Explicit order fixture copied from the real checkout; all provider changes still use the reconciler. */
function copyOrder(sql:DatabaseSync,from:string,id:string,kind="topup",mode="test",campaign="preseason"){
  sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
    pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at)
    SELECT ?,participant_id,company_id,?,?,?,amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,?,created_at,expires_at
    FROM payment_orders WHERE id=?`).run(id,campaign,mode,kind,`cs_test_${id}`,from);
}

function originalSession(sql:DatabaseSync,accountId:string):SessionIdentity{
  installDatabaseClock(sql,()=>NOW);
  sql.prepare(`INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at)
    VALUES ('original-reentry','fixture-original',?,?,?,?)`).run(accountId,NOW-1000,NOW+120_000,NOW-1000);
  return {sessionId:"original-reentry",accountId,email:`${accountId}@p.test`,expiresAt:NOW+120_000,platformRole:"user"};
}

test("a lost top-up appears in the company-wide queue and receives its own audited approval",async()=>{
  const {sql,db,company,operator,order,settle,approve,service}=setup();
  try{
    company("acme");operator("op");
    const entry=await order("acme");await settle(entry,{});
    copyOrder(sql,entry,"topup-lost");
    await settle("topup-lost",{});await settle("topup-lost",{disputes:[{status:"lost",amountMinor:700}]});
    assert.deepEqual((await service.blocked("op")).map(row=>({order:row.disputeOrderId,amount:row.amountMinor})),[{order:"topup-lost",amount:700}]);
    const money=()=>({ledger:rows(sql,"SELECT * FROM commercial_ledger_entries ORDER BY id"),founding:rows(sql,"SELECT * FROM founding_entries"),
      support:rows(sql,"SELECT * FROM support_records ORDER BY id")});
    const before=money();
    assert.deepEqual(await approve("op","acme","topup-lost"),{status:"approved",disputeOrderId:"topup-lost"});
    assert.deepEqual(await service.blocked("op"),[]);
    assert.deepEqual(money(),before,"approval grants no money, support or founding place");
    assert.deepEqual(rows(sql,"SELECT company_id,lost_minor FROM company_reentry_approvals"),[{company_id:"acme",lost_minor:700}]);
    assert.deepEqual(await new CompanyReentryService(db).approve("op","acme","topup-lost","Replay",NOW+20_000),
      {status:"already_approved",disputeOrderId:"topup-lost"});
    assert.equal(rows(sql,"SELECT * FROM mutation_authorization_guards").length,0);
  }finally{sql.close();}
});

test("the re-entry queue and approval reject other company, campaign, mode and non-support order kinds",async()=>{
  const {sql,company,operator,order,approve,service}=setup();
  try{
    company("acme");company("other");operator("op");
    const source=await order("acme");
    for(const [id,kind,mode,campaign] of [
      ["foreign-live","topup","live","preseason"],["foreign-campaign","entry","test","another-campaign"],
      ["ad-order","advertising","test","preseason"],["games-order","games","test","preseason"],
    ]){
      copyOrder(sql,source,id,kind,mode,campaign);
      sql.prepare(`INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,
        occurred_at,recorded_at,payload_hash,lost_minor) VALUES (?,?,?,1,'disputed',2500,700,1,1,'fixture',700)`)
        .run(`event-${id}`,`provider-${id}`,id);
      const before=approvalState(sql);
      assert.deepEqual(await approve("op","acme",id),{status:"rejected",reason:"not_found"});
      assert.deepEqual(approvalState(sql),before);
    }
    assert.deepEqual(await service.blocked("op"),[]);
    assert.deepEqual(await approve("op","other",source),{status:"rejected",reason:"not_found"});
  }finally{sql.close();}
});

test("an unrelated deterministic audit-ID collision rolls the new approval and all permits back",async()=>{
  const {sql,company,operator,lostDispute,approve}=setup();
  try{
    company("acme");operator("op");const id=await lostDispute("acme");
    sql.prepare("INSERT INTO audit_events(id,action,target_id,details_json,created_at) VALUES (?,'unrelated','acme','{}',1)")
      .run(`reentry-approved:${id}:2500`);
    const before=approvalState(sql);
    await assert.rejects(approve("op","acme",id),/UNIQUE constraint failed: audit_events.id/);
    assert.deepEqual(approvalState(sql),before);
  }finally{sql.close();}
});

for(const failure of ["abort","ignore"] as const)test(`an audit ${failure} cannot commit an unaudited approval`,async()=>{
  const {sql,company,operator,lostDispute,approve}=setup();
  try{
    company("acme");operator("op");const id=await lostDispute("acme");
    sql.exec(`CREATE TEMP TRIGGER fail_reentry_audit BEFORE INSERT ON audit_events WHEN NEW.action='company.reentry_approved'
      BEGIN SELECT RAISE(${failure==="abort"?"ABORT,'injected audit failure'":"IGNORE"}); END`);
    const before=approvalState(sql);
    await assert.rejects(approve("op","acme",id),failure==="abort"?/injected audit failure/:/NOT NULL constraint failed: mutation_authorization_guards.id/);
    assert.deepEqual(approvalState(sql),before);
  }finally{sql.close();}
});

for(const corrupt of ["missing","actor","action","target","details","timestamp"] as const)
  test(`an already-approved replay fails closed with a ${corrupt} canonical audit`,async()=>{
    const {sql,company,operator,lostDispute,approve}=setup();
    try{
      company("acme");operator("op");operator("op2");const id=await lostDispute("acme");
      await approve("op","acme",id);
      const auditId=`reentry-approved:${id}:2500`;
      if(corrupt==="missing")sql.prepare("DELETE FROM audit_events WHERE id=?").run(auditId);
      if(corrupt==="actor")sql.prepare("UPDATE audit_events SET actor_id='op2' WHERE id=?").run(auditId);
      if(corrupt==="action")sql.prepare("UPDATE audit_events SET action='unrelated' WHERE id=?").run(auditId);
      if(corrupt==="target")sql.prepare("UPDATE audit_events SET target_id='different-company' WHERE id=?").run(auditId);
      if(corrupt==="details")sql.prepare("UPDATE audit_events SET details_json='{}' WHERE id=?").run(auditId);
      if(corrupt==="timestamp")sql.prepare("UPDATE audit_events SET created_at=1 WHERE id=?").run(auditId);
      const before=approvalState(sql);
      await assert.rejects(approve("op2","acme",id,"Changed caller note",NOW+20_000),/NOT NULL constraint failed: mutation_authorization_guards.id/);
      assert.deepEqual(approvalState(sql),before,"replay neither blesses nor repairs an invalid prior pair");
    }finally{sql.close();}
  });

test("concurrent retries retain the winning approver and its matching complete audit",async()=>{
  const {sql,db,company,operator,lostDispute,approve}=setup();
  try{
    company("acme");operator("op");operator("op2");const id=await lostDispute("acme");
    const held=heldApproval(db);
    const losing=new CompanyReentryService(held.db).approve("op","acme",id,"Losing note",NOW+20_000);
    await held.reached;
    assert.deepEqual(await approve("op2","acme",id,"Winning note",NOW+10_000),{status:"approved",disputeOrderId:id});
    const before=approvalState(sql);
    held.release();
    assert.deepEqual(await losing,{status:"already_approved",disputeOrderId:id});
    assert.deepEqual(approvalState(sql),before);
    assert.equal(before.approvals[0].approved_by,"op2");
    const audit=before.audits.find(row=>row.id===`reentry-approved:${id}:2500`)!;
    assert.equal(audit.actor_id,"op2");assert.equal(audit.created_at,NOW+10_000);
    assert.deepEqual(JSON.parse(String(audit.details_json)),{disputeOrderId:id,lostMinor:2500,note:"Winning note"});
  }finally{sql.close();}
});

test("a replay queued before a larger top-up loss cannot bless the old coverage; a fresh approval covers the new amount",async()=>{
  const {sql,db,company,operator,order,settle,approve,service}=setup();
  try{
    company("acme");operator("op");const entry=await order("acme");await settle(entry,{});
    copyOrder(sql,entry,"topup-growing");await settle("topup-growing",{disputes:[{status:"lost",amountMinor:700}]});
    await approve("op","acme","topup-growing");
    const held=heldApproval(db);
    const replay=new CompanyReentryService(held.db).approve("op","acme","topup-growing","Stale replay",NOW+20_000);
    await held.reached;
    await settle("topup-growing",{disputes:[{status:"lost",amountMinor:1500}]});
    const before=approvalState(sql);held.release();
    assert.deepEqual(await replay,{status:"rejected",reason:"not_found"});
    assert.deepEqual(approvalState(sql),before);
    assert.deepEqual((await service.blocked("op")).map(row=>({order:row.disputeOrderId,amount:row.amountMinor})),[{order:"topup-growing",amount:1500}]);
    assert.deepEqual(await approve("op","acme","topup-growing","Larger loss reviewed",NOW+30_000),{status:"approved",disputeOrderId:"topup-growing"});
    assert.deepEqual(rows(sql,"SELECT lost_minor FROM company_reentry_approvals ORDER BY lost_minor"),[{lost_minor:700},{lost_minor:1500}]);
    assert.deepEqual(await service.blocked("op"),[]);
  }finally{sql.close();}
});

for(const replay of [false,true])for(const revoked of ["role","disabled","work-proof","membership"] as const)
  test(`${replay?"replay":"fresh approval"} rechecks operator ${revoked} at the batch boundary without dependent writes`,async()=>{
    const {sql,db,company,operator,lostDispute,approve}=setup();
    try{
      company("acme");operator("op");const id=await lostDispute("acme");
      if(replay)await approve("op","acme",id);
      const held=heldApproval(db);
      const request=new CompanyReentryService(held.db).approve("op","acme",id,"Delayed request",NOW+20_000);
      await held.reached;
      if(revoked==="role")sql.exec("DELETE FROM platform_roles WHERE account_id='op' AND role='operator'");
      if(revoked==="disabled")sql.prepare("UPDATE accounts SET disabled_at=? WHERE id='op'").run(NOW);
      if(revoked==="work-proof")sql.exec("UPDATE accounts SET work_email_verified_at=NULL WHERE id='op'");
      if(revoked==="membership")sql.exec("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('acme','op','admin',1)");
      const before=approvalState(sql);held.release();
      assert.deepEqual(await request,{status:"rejected",reason:revoked==="membership"?"own_company":"forbidden"});
      assert.deepEqual(approvalState(sql),before);
    }finally{sql.close();}
  });

for(const replay of [false,true])test(`${replay?"already-approved replay":"fresh approval"} uses the original mutation-context session even when a replacement is valid`,async()=>{
  const {sql,db,company,operator,lostDispute,approve}=setup();
  try{
    company("acme");operator("op");const id=await lostDispute("acme");
    if(replay)await approve("op","acme",id);
    const identity=originalSession(sql,"op");const held=heldApproval(db);
    const request=new CompanyReentryService(mutationDatabase(held.db,identity)).approve("op","acme",id,"Delayed request",NOW+20_000);
    await held.reached;
    sql.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='rotated' WHERE id='original-reentry'").run(NOW);
    sql.prepare(`INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at)
      VALUES ('replacement-reentry','fixture-replacement','op',?,?,?)`).run(NOW,NOW+120_000,NOW);
    const before=approvalState(sql);held.release();
    await assert.rejects(request,MutationPermissionError);
    assert.equal(rows(sql,"SELECT revoked_at FROM auth_sessions WHERE id='replacement-reentry'")[0].revoked_at,null);
    assert.deepEqual(approvalState(sql),before);
  }finally{sql.close();}
});

for(const scope of ["mode","campaign","kind"] as const)test(`winning approval rechecks ${scope} after its precheck`,async()=>{
  const {sql,db,company,operator,lostDispute}=setup();
  try{
    company("acme");operator("op");const id=await lostDispute("acme");const held=heldApproval(db);
    const request=new CompanyReentryService(held.db).approve("op","acme",id,"Delayed request",NOW+20_000);
    await held.reached;
    if(scope==="mode")sql.prepare("UPDATE payment_orders SET mode='live' WHERE id=?").run(id);
    if(scope==="campaign")sql.prepare("UPDATE payment_orders SET campaign_id='another-campaign' WHERE id=?").run(id);
    if(scope==="kind")sql.prepare("UPDATE payment_orders SET kind='advertising' WHERE id=?").run(id);
    const before=approvalState(sql);held.release();
    assert.deepEqual(await request,{status:"rejected",reason:"not_found"});
    assert.deepEqual(approvalState(sql),before);
  }finally{sql.close();}
});

test("a valid original mutation context approves and replays the canonical pair without retaining permits",async()=>{
  const {sql,db,company,operator,lostDispute}=setup();
  try{
    company("acme");operator("op");const id=await lostDispute("acme");const identity=originalSession(sql,"op");
    const service=new CompanyReentryService(mutationDatabase(db,identity));
    assert.deepEqual(await service.approve("op","acme",id,"Canonical note",NOW+10_000),{status:"approved",disputeOrderId:id});
    const before=approvalState(sql);
    assert.deepEqual(await service.approve("op","acme",id,"Replay note",NOW+20_000),{status:"already_approved",disputeOrderId:id});
    assert.deepEqual(approvalState(sql),before);
    assert.deepEqual(before.permits,[]);
    assert.equal(before.approvals[0].note,"Canonical note");
  }finally{sql.close();}
});

for(const failure of ["collision","missing"] as const)test(`a ${failure} audit in a valid mutation context fails atomically without being relabelled as session denial`,async()=>{
  const {sql,db,company,operator,lostDispute,approve}=setup();
  try{
    company("acme");operator("op");const id=await lostDispute("acme");const auditId=`reentry-approved:${id}:2500`;
    if(failure==="missing"){
      await approve("op","acme",id);
      sql.prepare("DELETE FROM audit_events WHERE id=?").run(auditId);
    }else sql.prepare("INSERT INTO audit_events(id,action,target_id,details_json,created_at) VALUES (?,'unrelated','acme','{}',1)").run(auditId);
    const identity=originalSession(sql,"op");const before=approvalState(sql);
    await assert.rejects(new CompanyReentryService(mutationDatabase(db,identity)).approve("op","acme",id,"Reviewed",NOW+20_000),
      error=>error instanceof Error&&!(error instanceof MutationPermissionError)&&
        (failure==="collision"?/UNIQUE constraint failed: audit_events.id/:/NOT NULL constraint failed: mutation_authorization_guards.id/).test(error.message));
    assert.deepEqual(approvalState(sql),before);
  }finally{sql.close();}
});
