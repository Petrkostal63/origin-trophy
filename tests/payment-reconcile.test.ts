import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type Stripe from "stripe";
import { BusinessCheckoutService, CHECKOUT_HOLD_MS, type CheckoutProvider } from "../lib/business/checkout.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "../lib/business/payment-terms.ts";
import { PaymentReconciler, ReconcileError, type ProviderPayment, type ReconcileOrder } from "../lib/preseason/reconcile.ts";
import { PreseasonRepository, type Database, type Statement } from "../lib/preseason/repository.ts";
import { recordRankEvents } from "../lib/preseason/rank-events.ts";
import { reconcileTestEvent, recordWebhook, testPayment, type StripeReader } from "../lib/preseason/stripe-test.ts";

/**
 * P0.5 reconciliation. What is under test: a verified provider event brings
 * the order up to what the provider holds now - one payment state, and with
 * it the support record, the ledger, the Founding place and the participant's
 * events - exactly once; refunds and disputes take the credit back and a won
 * dispute returns it; events that arrive twice, late, out of order or at the
 * same time converge on the provider's latest state; and a provider state
 * that disagrees with the order credits nothing and waits for an operator.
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

/** Holds a writer at its transaction boundary so another write can land first. */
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

const NOW=1_800_000_000_000;
let ids=0;
const newId=()=>`id-${++ids}`;

function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  /** An approved, verified, rankable Business with an owner who may pay. */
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
  const checkout:CheckoutProvider={mode:"test",async create(order) { return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/c/${order.id}`}; }};
  /** An unpaid entry order with its Checkout Session, started through the real checkout. */
  const order=async(companyId:string,amountMinor:number)=>{
    const result=await new BusinessCheckoutService(db,newId).start(`owner-${companyId}`,
      {companyId,amountMinor,termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION},NOW,checkout);
    if(result.status!=="created")throw new Error(`checkout not created: ${JSON.stringify(result)}`);
    return result.orderId;
  };
  return {sql,db,company,order,repository:new PreseasonRepository(db)};
}

/** The provider, standing in: each order's payment as it is now. */
function provider() {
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
const input=(providerEventId:string,orderId:string)=>({providerEventId,orderId,mode:"test" as const,observedAt:NOW+2000,now:NOW+3000});

const rows=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>sql.prepare(query).all(...values).map(row=>({...row}));
const count=(sql:DatabaseSync,from:string)=>(sql.prepare(`SELECT COUNT(*) AS n FROM ${from}`).get() as {n:number}).n;
const CREDIT_TABLES=["payment_events","support_records","commercial_ledger_entries","founding_entries","participant_events","audit_events"];
const snapshot=(sql:DatabaseSync)=>Object.fromEntries(CREDIT_TABLES.map(table=>[table,count(sql,table)]));
/** The ledger's net per category, each in its own direction. */
function ledger(sql:DatabaseSync,orderId:string) {
  const net:Record<string,number>={gross_support:0,eligible_rank_credit:0,refund:0,chargeback:0};
  for(const row of rows(sql,"SELECT category,direction,amount_minor FROM commercial_ledger_entries WHERE order_id=?",orderId)){
    const natural=row.category==="refund"||row.category==="chargeback"?"debit":"credit";
    net[row.category as string]+=row.direction===natural?Number(row.amount_minor):-Number(row.amount_minor);
  }
  return net;
}
const latest=(sql:DatabaseSync,orderId:string)=>rows(sql,
  "SELECT sequence,kind,confirmed_minor,reversed_minor FROM payment_events WHERE order_id=? ORDER BY sequence DESC LIMIT 1",orderId)[0];
const testBoard=async(repository:PreseasonRepository)=>(await repository.board({campaignId:"preseason",mode:"test",currency:"EUR"}))
  .map(row=>({id:row.id,rank:row.rank,support:row.supportMinor}));

test("a verified payment is confirmed once: its state, support, ledger, Founding place and events, on the test board only",async()=>{
  const {sql,db,company,order,repository}=setup();
  try {
    company("acme");
    const id=await order("acme",2500);
    const stripe=provider(); stripe.set(id,paid(id,2500));
    const reconciler=new PaymentReconciler(db,newId);
    assert.equal(await reconciler.reconcile(input("evt_paid",id),order=>stripe.fetch(order)),"applied");
    assert.deepEqual(rows(sql,"SELECT sequence,kind,confirmed_minor,reversed_minor,occurred_at FROM payment_events"),
      [{sequence:1,kind:"confirmed",confirmed_minor:2500,reversed_minor:0,occurred_at:NOW+1000}],"the state is dated when the payment succeeded");
    assert.deepEqual(rows(sql,"SELECT universe_id,recipient_participant_id,supporter_account_id,source,order_id,gross_minor,currency,state FROM support_records"),
      [{universe_id:"business-preseason-test",recipient_participant_id:"acme",supporter_account_id:"owner-acme",source:"self",order_id:id,
        gross_minor:2500,currency:"EUR",state:"confirmed"}]);
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:2500,refund:0,chargeback:0});
    assert.deepEqual(rows(sql,"SELECT company_id,campaign_id,mode,ordinal,founding_ten,order_id,confirmed_at FROM founding_entries"),
      [{company_id:"acme",campaign_id:"preseason",mode:"test",ordinal:1,founding_ten:1,order_id:id,confirmed_at:NOW+1000}]);
    assert.deepEqual(rows(sql,"SELECT kind,universe_id,payload_json FROM participant_events ORDER BY kind"),[
      {kind:"founder_joined",universe_id:"business-preseason-test",payload_json:JSON.stringify({orderId:id,ordinal:1,foundingTen:1})},
      {kind:"support_confirmed",universe_id:"business-preseason-test",payload_json:JSON.stringify({orderId:id,amountMinor:2500})}]);
    assert.equal(count(sql,"audit_events WHERE action='payment.state' AND target_id=?".replace("?",`'${id}'`)),1);
    assert.deepEqual(await testBoard(repository),[{id:"acme",rank:1,support:2500}]);
    assert.deepEqual(await repository.board({campaignId:"preseason",mode:"live",currency:"EUR"}),[],"test money never reaches the live board");
    // The same event again, and another event with nothing new, write nothing.
    const before=snapshot(sql);
    assert.equal(await reconciler.reconcile(input("evt_paid",id),order=>stripe.fetch(order)),"duplicate");
    assert.equal(await reconciler.reconcile(input("evt_session",id),order=>stripe.fetch(order)),"unchanged");
    assert.deepEqual(snapshot(sql),before);
  } finally {sql.close();}
});

test("refunds and disputes take the credit back, a won dispute returns it, and a full refund removes the Founding place",async()=>{
  const {sql,db,company,order,repository}=setup();
  try {
    company("acme");
    const id=await order("acme",2500);
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    const reconciler=new PaymentReconciler(db,newId);
    const supportState=()=>rows(sql,"SELECT state FROM support_records")[0].state;
    stripe.set(id,paid(id,2500));
    await reconciler.reconcile(input("evt_paid",id),fetch);
    // Part refunded: the rest still counts.
    stripe.set(id,paid(id,2500,{refundedMinor:1000}));
    assert.equal(await reconciler.reconcile(input("evt_refund",id),fetch),"applied");
    assert.deepEqual(latest(sql,id),{sequence:2,kind:"refunded",confirmed_minor:2500,reversed_minor:1000});
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:1500,refund:1000,chargeback:0});
    assert.equal(supportState(),"partially_reversed");
    assert.deepEqual(await testBoard(repository),[{id:"acme",rank:1,support:1500}]);
    // The rest disputed: while the dispute is open, nothing is left to rank.
    stripe.set(id,paid(id,2500,{refundedMinor:1000,disputes:[{status:"open",amountMinor:1500}]}));
    assert.equal(await reconciler.reconcile(input("evt_dispute",id),fetch),"applied");
    assert.deepEqual(latest(sql,id),{sequence:3,kind:"disputed",confirmed_minor:2500,reversed_minor:2500});
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:0,refund:1000,chargeback:1500});
    assert.equal(supportState(),"disputed");
    assert.deepEqual(await testBoard(repository),[]);
    // Won: the disputed money and its credit come back.
    stripe.set(id,paid(id,2500,{refundedMinor:1000,disputes:[{status:"won",amountMinor:1500}]}));
    assert.equal(await reconciler.reconcile(input("evt_won",id),fetch),"applied");
    assert.deepEqual(latest(sql,id),{sequence:4,kind:"reinstated",confirmed_minor:2500,reversed_minor:1000});
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:1500,refund:1000,chargeback:0});
    assert.equal(supportState(),"partially_reversed");
    assert.deepEqual(await testBoard(repository),[{id:"acme",rank:1,support:1500}]);
    // Refunded in full: off the board, and out of the founding order as if it never joined.
    stripe.set(id,paid(id,2500,{refundedMinor:2500,disputes:[{status:"won",amountMinor:1500}]}));
    assert.equal(await reconciler.reconcile(input("evt_full",id),fetch),"applied");
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:0,refund:2500,chargeback:0});
    assert.equal(supportState(),"reversed");
    assert.deepEqual(await testBoard(repository),[]);
    assert.deepEqual(rows(sql,"SELECT ordinal,founding_ten FROM founding_entries"),[]);
    assert.equal(count(sql,"audit_events WHERE action='founding.removed'"),1,"the removal is audited; the payment stays in the ledger");
    assert.equal(count(sql,"participant_events WHERE kind='support_reversed'"),3,"each time more was taken back");
    // A lost dispute keeps the money away for good.
    company("beta");
    const lost=await order("beta",2500);
    stripe.set(lost,paid(lost,2500,{disputes:[{status:"lost",amountMinor:2500}]}));
    assert.equal(await reconciler.reconcile(input("evt_lost",lost),fetch),"applied");
    assert.deepEqual(ledger(sql,lost),{gross_support:2500,eligible_rank_credit:0,refund:0,chargeback:2500});
    assert.equal(count(sql,"founding_entries WHERE company_id='beta'"),0,"money taken back for good gives no Founding place, whenever it is first read");
  } finally {sql.close();}
});

test("events that arrive out of order or at the same time converge on the provider's latest state",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme"); company("beta");
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    const reconciler=new PaymentReconciler(db,newId);
    // Out of order: the refund's event is read first, when the payment is already partly refunded.
    const a=await order("acme",2500);
    stripe.set(a,paid(a,2500,{refundedMinor:500}));
    assert.equal(await reconciler.reconcile(input("evt_refund_a",a),fetch),"applied");
    assert.equal(await reconciler.reconcile(input("evt_paid_a",a),fetch),"unchanged");
    assert.deepEqual(rows(sql,"SELECT sequence,kind,confirmed_minor,reversed_minor FROM payment_events WHERE order_id=?",a),
      [{sequence:1,kind:"refunded",confirmed_minor:2500,reversed_minor:500}]);
    // At the same time: a reading of "paid" is held at its write while the
    // provider moves on to "refunded" and another event lands first.
    const b=await order("beta",2500);
    stripe.set(b,paid(b,2500));
    const held=heldAtTransaction(db);
    const stale=new PaymentReconciler(held.db,newId).reconcile(input("evt_paid_b",b),fetch);
    await held.reached;
    stripe.set(b,paid(b,2500,{refundedMinor:2500}));
    assert.equal(await reconciler.reconcile(input("evt_refund_b",b),fetch),"applied");
    held.release();
    assert.equal(await stale,"unchanged","the held write conflicts, reads again and finds nothing new");
    assert.deepEqual(rows(sql,"SELECT sequence,kind,confirmed_minor,reversed_minor FROM payment_events WHERE order_id=?",b),
      [{sequence:1,kind:"refunded",confirmed_minor:2500,reversed_minor:2500}]);
    assert.deepEqual(ledger(sql,b),{gross_support:2500,eligible_rank_credit:0,refund:2500,chargeback:0});
    assert.equal(count(sql,"founding_entries WHERE company_id='beta'"),0,"a refunded entry holds no Founding place");
  } finally {sql.close();}
});

test("the first ten entries confirmed are the Founding Ten, in the order they were confirmed",async()=>{
  const {sql,db,company,order,repository}=setup();
  try {
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    const reconciler=new PaymentReconciler(db,newId);
    for(let i=1;i<=11;i++){
      company(`c${i}`);
      const id=await order(`c${i}`,10000);
      stripe.set(id,paid(id,10000,{paidAt:NOW+i}));
      assert.equal(await reconciler.reconcile(input(`evt_${i}`,id),fetch),"applied");
    }
    assert.deepEqual(rows(sql,"SELECT company_id,ordinal,founding_ten FROM founding_entries ORDER BY ordinal"),
      Array.from({length:11},(_,i)=>({company_id:`c${i+1}`,ordinal:i+1,founding_ten:i<10?1:0})));
    assert.equal(await repository.foundingTenTaken({campaignId:"preseason",mode:"test"}),10);
    assert.equal(await repository.foundingTenTaken({campaignId:"preseason",mode:"live"}),0);
    // A full refund removes its company as if it never joined; the next entry moves into the Founding Ten.
    const third=rows(sql,"SELECT order_id FROM founding_entries WHERE company_id='c3'")[0].order_id as string;
    stripe.set(third,paid(third,10000,{paidAt:NOW+3,refundedMinor:10000}));
    assert.equal(await reconciler.reconcile(input("evt_refund_3",third),fetch),"applied");
    assert.deepEqual(rows(sql,"SELECT company_id,founding_ten FROM founding_entries WHERE company_id IN ('c3','c10','c11') ORDER BY ordinal"),
      [{company_id:"c10",founding_ten:1},{company_id:"c11",founding_ten:1}]);
    assert.equal(await repository.foundingTenTaken({campaignId:"preseason",mode:"test"}),10);
  } finally {sql.close();}
});

test("a provider state that disagrees with the order credits nothing and is left to an operator",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme");
    const id=await order("acme",2500);
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    const reconciler=new PaymentReconciler(db,newId);
    const refused=(reason:string)=>(error:unknown)=>error instanceof ReconcileError&&error.reason===reason;
    // Nothing received yet: nothing to record.
    stripe.set(id,paid(id,0,{paidAt:null}));
    assert.equal(await reconciler.reconcile(input("evt_open",id),fetch),"unpaid");
    const cases:[string,ProviderPayment,string][]=[
      ["another order",paid("other",2500,{checkoutId:`cs_test_${id}`}),"provider_mismatch"],
      ["another checkout",paid(id,2500,{checkoutId:"cs_test_other"}),"provider_mismatch"],
      ["another currency",paid(id,2500,{currency:"USD"}),"money_mismatch"],
      ["another amount",paid(id,2400),"money_mismatch"],
      ["a fraction",paid(id,2500,{refundedMinor:0.5}),"money_mismatch"],
    ];
    for(const [label,payment,reason] of cases){
      stripe.set(id,payment);
      await assert.rejects(reconciler.reconcile(input(`evt_${label}`,id),fetch),refused(reason),label);
    }
    await assert.rejects(reconciler.reconcile(input("evt_unknown","nope"),fetch),refused("unknown_order"));
    await assert.rejects(reconciler.reconcile({...input("evt_live",id),mode:"live"},fetch),refused("mode_mismatch"));
    assert.deepEqual(snapshot(sql),{payment_events:0,support_records:0,commercial_ledger_entries:0,founding_entries:0,participant_events:0,
      audit_events:count(sql,"audit_events")});
    assert.equal(count(sql,"audit_events WHERE action='payment.state'"),0);
    // Money received cannot be un-received.
    stripe.set(id,paid(id,2500));
    await reconciler.reconcile(input("evt_paid",id),fetch);
    stripe.set(id,paid(id,0,{paidAt:null}));
    await assert.rejects(reconciler.reconcile(input("evt_unpaid",id),fetch),refused("money_mismatch"));
  } finally {sql.close();}
});

test("Stripe's own objects name the order and its payment; the inbox records how each event went",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme");
    const id=await order("acme",2500);
    const intent={id:"pi_1",object:"payment_intent",livemode:false,status:"succeeded",amount_received:2500,metadata:{order_id:id},
      latest_charge:{id:"ch_1",object:"charge",amount_refunded:0,created:1_800_000_100}};
    const session={id:`cs_test_${id}`,object:"checkout.session",livemode:false,currency:"eur",metadata:{order_id:id,company_id:"acme"},client_reference_id:id,payment_intent:intent};
    let disputes:{status:string;amount:number}[]=[];
    const stripe:StripeReader={
      checkout:{sessions:{async retrieve(checkoutId) { assert.equal(checkoutId,session.id); return session as unknown as Stripe.Checkout.Session; }}},
      paymentIntents:{async retrieve(intentId) { assert.equal(intentId,"pi_1"); return intent as unknown as Stripe.PaymentIntent; }},
      disputes:{async list(params) { assert.equal(params.payment_intent,"pi_1"); return {data:disputes as unknown as Stripe.Dispute[]}; }},
    };
    const event=(eventId:string,type:string,object:object)=>
      ({id:eventId,object:"event",type,created:1_800_000_200,livemode:false,data:{object}}) as unknown as Stripe.Event;
    const deliver=async(e:Stripe.Event)=>{ await recordWebhook(db,e); return reconcileTestEvent(db,stripe,e,NOW,newId); };
    assert.equal(await deliver(event("evt_c","checkout.session.completed",{id:session.id,object:"checkout.session",metadata:{order_id:id}})),"applied");
    assert.deepEqual(rows(sql,"SELECT kind,confirmed_minor,occurred_at FROM payment_events"),
      [{kind:"confirmed",confirmed_minor:2500,occurred_at:1_800_000_100_000}],"dated by the charge");
    // A dispute names its order through the PaymentIntent; an inquiry moves no money.
    disputes=[{status:"warning_needs_response",amount:2500}];
    assert.deepEqual((await testPayment(stripe,session.id)).disputes,[{status:"inquiry",amountMinor:2500}]);
    assert.equal(await deliver(event("evt_i","charge.dispute.created",{id:"dp_0",object:"dispute",payment_intent:"pi_1"})),"unchanged");
    disputes=[{status:"needs_response",amount:2500}];
    assert.equal(await deliver(event("evt_d","charge.dispute.created",{id:"dp_1",object:"dispute",payment_intent:"pi_1"})),"applied");
    assert.deepEqual(latest(sql,id),{sequence:2,kind:"disputed",confirmed_minor:2500,reversed_minor:2500});
    // Events about anything else are recorded and left; one naming no order of ours goes to an operator.
    assert.equal(await deliver(event("evt_o","customer.created",{id:"cus_1",object:"customer"})),"ignored");
    assert.equal(await deliver(event("evt_f","checkout.session.completed",{id:"cs_test_x",object:"checkout.session",metadata:{order_id:"nope"}})),"failed");
    assert.deepEqual(rows(sql,"SELECT provider_event_id,state FROM webhook_inbox ORDER BY provider_event_id"),[
      {provider_event_id:"evt_c",state:"processed"},{provider_event_id:"evt_d",state:"processed"},{provider_event_id:"evt_f",state:"failed"},
      {provider_event_id:"evt_i",state:"processed"},{provider_event_id:"evt_o",state:"ignored"}]);
    assert.deepEqual(rows(sql,"SELECT target_id,details_json FROM audit_events WHERE action='payment.reconcile_failed'"),
      [{target_id:"nope",details_json:JSON.stringify({providerEventId:"evt_f",type:"checkout.session.completed",reason:"unknown_order"})}]);
    // The webhook records first, then reconciles; a transient failure asks Stripe to deliver again.
    // Both endpoints are the one handler (tests/stripe-webhook.test.ts drives it).
    const handler=fs.readFileSync("lib/preseason/stripe-webhook.ts","utf8");
    assert.ok(handler.indexOf("recordWebhook(")<handler.indexOf("reconcileTestEvent("));
    assert.ok(handler.includes("reconciliation will be retried`,503)"));
    for(const [file,mode] of [["app/api/payments/stripe-test/route.ts","test"],["app/api/payments/stripe/route.ts","live"]]) {
      const route=fs.readFileSync(file,"utf8");
      assert.ok(route.includes("handleStripeWebhook(request,")&&route.includes(`mode:"${mode}"`),file);
    }
  } finally {sql.close();}
});

test("an order that lost its session id is reconciled by the event's own session; a session it does not record waits for an operator once paid",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme"); company("beta");
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    const reconciler=new PaymentReconciler(db,newId);
    const refused=(reason:string)=>(error:unknown)=>error instanceof ReconcileError&&error.reason===reason;
    // The answer to the checkout was lost: no session id stored.
    const lost=await order("acme",2500);
    sql.prepare("UPDATE payment_orders SET provider_checkout_id=NULL WHERE id=?").run(lost);
    stripe.set(lost,paid(lost,2500));
    await assert.rejects(reconciler.reconcile(input("evt_charge",lost),fetch),refused("no_checkout"),"a charge event names no session");
    assert.equal(await reconciler.reconcile({...input("evt_completed",lost),checkoutId:`cs_test_${lost}`},fetch),"applied");
    assert.equal((sql.prepare("SELECT provider_checkout_id AS id FROM payment_orders WHERE id=?").get(lost) as {id:string}).id,`cs_test_${lost}`);
    // A session the order does not record: nothing while unpaid, an operator's question once paid.
    const other=await order("beta",2500);
    stripe.set(other,paid(other,0,{checkoutId:"cs_test_orphan",paidAt:null}));
    assert.equal(await reconciler.reconcile({...input("evt_orphan_open",other),checkoutId:"cs_test_orphan"},fetch),"unpaid");
    stripe.set(other,paid(other,2500,{checkoutId:"cs_test_orphan"}));
    await assert.rejects(reconciler.reconcile({...input("evt_orphan_paid",other),checkoutId:"cs_test_orphan"},fetch),refused("provider_mismatch"));
    assert.equal(count(sql,`payment_events WHERE order_id='${other}'`),0);
  } finally {sql.close();}
});

test("a stale reading that lands after a newer one is corrected by the writer that landed it, in either order",async()=>{
  const {sql,db,company,order}=setup();
  try {
    for(const [label,id] of [["the newer reading returns first","acme"],["the newer reading waits on the provider","beta"]] as const){
      company(id);
      const o=await order(id,2500);
      const stripe=provider(); const fetch=(x:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(x);
      stripe.set(o,paid(o,2500));
      await new PaymentReconciler(db,newId).reconcile(input(`evt_paid_${id}`,o),fetch);
      // X reads a refund and is held at its write; then the refund fails and Stripe is back where it was.
      stripe.set(o,paid(o,2500,{refundedMinor:1000}));
      const held=heldAtTransaction(db);
      const x=new PaymentReconciler(held.db,newId).reconcile(input(`evt_refund_${id}`,o),fetch);
      await held.reached;
      stripe.set(o,paid(o,2500));
      if(id==="acme"){
        assert.equal(await new PaymentReconciler(db,newId).reconcile(input(`evt_failed_${id}`,o),fetch),"unchanged");
        held.release();
        assert.equal(await x,"applied");
      } else {
        // Y has read the store and waits on the provider while X lands.
        let answer=()=>{}; const asked=new Promise<void>(settle=>{answer=settle;});
        let reached=()=>{}; const waiting=new Promise<void>(settle=>{reached=settle;});
        const y=new PaymentReconciler(db,newId).reconcile(input(`evt_failed_${id}`,o),async read=>{ reached(); await asked; return fetch(read); });
        await waiting;
        held.release();
        assert.equal(await x,"applied");
        answer();
        assert.equal(await y,"unchanged");
      }
      assert.deepEqual(latest(sql,o),{sequence:3,kind:"reinstated",confirmed_minor:2500,reversed_minor:0},label);
      assert.deepEqual(ledger(sql,o),{gross_support:2500,eligible_rank_credit:2500,refund:0,chargeback:0},label);
    }
  } finally {sql.close();}
});

test("a refund replacing part of a dispute, and a dispute lost, are new states though the totals stay",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme");
    const o=await order("acme",2500);
    const stripe=provider(); const fetch=(x:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(x);
    const reconciler=new PaymentReconciler(db,newId);
    const supportState=()=>rows(sql,"SELECT state FROM support_records")[0].state;
    stripe.set(o,paid(o,2500,{disputes:[{status:"open",amountMinor:2500}]}));
    assert.equal(await reconciler.reconcile(input("evt_dispute",o),fetch),"applied");
    assert.deepEqual(ledger(sql,o),{gross_support:2500,eligible_rank_credit:0,refund:0,chargeback:2500});
    stripe.set(o,paid(o,2500,{refundedMinor:1000,disputes:[{status:"open",amountMinor:2500}]}));
    assert.equal(await reconciler.reconcile(input("evt_refund",o),fetch),"applied");
    assert.deepEqual(ledger(sql,o),{gross_support:2500,eligible_rank_credit:0,refund:1000,chargeback:1500});
    assert.equal(supportState(),"disputed");
    stripe.set(o,paid(o,2500,{refundedMinor:1000,disputes:[{status:"lost",amountMinor:2500}]}));
    assert.equal(await reconciler.reconcile(input("evt_lost",o),fetch),"applied");
    assert.equal(supportState(),"reversed");
    assert.equal(await reconciler.reconcile(input("evt_again",o),fetch),"unchanged");
  } finally {sql.close();}
});

test("an open dispute moving to lost at the same reversed amount adds exactly one event and moves no money; replaying it writes nothing",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme");
    const o=await order("acme",2500);
    const stripe=provider(); const fetch=(x:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(x);
    const reconciler=new PaymentReconciler(db,newId);
    stripe.set(o,paid(o,2500,{disputes:[{status:"open",amountMinor:2500}]}));
    assert.equal(await reconciler.reconcile(input("evt_open",o),fetch),"applied");
    const sums=()=>({
      ledger:rows(sql,"SELECT category,direction,SUM(amount_minor) AS total FROM commercial_ledger_entries GROUP BY category,direction ORDER BY category,direction"),
      support:rows(sql,"SELECT order_id,state FROM support_records ORDER BY order_id"),
      founding:rows(sql,"SELECT * FROM founding_entries ORDER BY order_id"),
    });
    const events=()=>count(sql,"payment_events");
    const before=sums(); const eventsBefore=events(); const reversed=latest(sql,o).reversed_minor;
    stripe.set(o,paid(o,2500,{disputes:[{status:"lost",amountMinor:2500}]}));
    assert.equal(await reconciler.reconcile(input("evt_lost",o),fetch),"applied");
    assert.equal(events(),eventsBefore+1,"exactly one new payment event");
    assert.equal(latest(sql,o).reversed_minor,reversed,"the reversed amount did not move");
    assert.equal(rows(sql,"SELECT lost_minor FROM payment_events WHERE order_id=? ORDER BY sequence DESC LIMIT 1",o)[0].lost_minor,2500);
    assert.deepEqual(sums().ledger,before.ledger);
    // Not money: losing the dispute is what releases the place and reverses the record.
    assert.deepEqual(before.support.map(r=>r.state),["disputed"]);
    assert.deepEqual(sums().support.map(r=>r.state),["reversed"]);
    assert.equal(before.founding.length,1);
    assert.equal(sums().founding.length,0,"the lost dispute takes the Founding place back");
    const after=snapshot(sql);
    assert.equal(await reconciler.reconcile(input("evt_lost",o),fetch),"duplicate");
    assert.deepEqual(snapshot(sql),after,"the replay writes nothing");
  } finally {sql.close();}
});

test("only rank-support orders are reconciled; a payment link's typed reference names no order; a permanent refusal goes to an operator",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme");
    const o=await order("acme",2500);
    const stripe=provider(); const fetch=(x:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(x);
    const refused=(reason:string)=>(error:unknown)=>error instanceof ReconcileError&&error.reason===reason;
    sql.prepare("UPDATE payment_orders SET kind='advertising' WHERE id=?").run(o);
    stripe.set(o,paid(o,2500));
    await assert.rejects(new PaymentReconciler(db,newId).reconcile(input("evt_ad",o),fetch),refused("kind_unsupported"));
    sql.prepare("UPDATE payment_orders SET kind='entry' WHERE id=?").run(o);
    const reader=(retrieve:()=>Promise<unknown>):StripeReader=>({
      checkout:{sessions:{retrieve:async()=>await retrieve() as Stripe.Checkout.Session}},
      paymentIntents:{async retrieve() { throw new Error("not asked"); }},
      disputes:{async list() { return {data:[]}; }},
    });
    // A session we did not create, with the order's id typed in as its reference, names no order.
    const link=reader(async()=>({id:"cs_test_link",livemode:false,currency:"eur",client_reference_id:o,metadata:{},payment_intent:null}));
    assert.equal((await testPayment(link,"cs_test_link")).orderId,null);
    // Stripe refusing for good (404) goes to an operator; a server error is delivered again.
    const event=(eventId:string)=>({id:eventId,object:"event",type:"checkout.session.completed",created:1_800_000_200,livemode:false,
      data:{object:{id:`cs_test_${o}`,object:"checkout.session",metadata:{order_id:o}}}}) as unknown as Stripe.Event;
    const failing=(statusCode:number)=>reader(async()=>{ throw Object.assign(new Error("stripe"),{statusCode,type:"StripeAPIError"}); });
    await recordWebhook(db,event("evt_404"));
    assert.equal(await reconcileTestEvent(db,failing(404),event("evt_404"),NOW,newId),"failed");
    await recordWebhook(db,event("evt_500"));
    await assert.rejects(reconcileTestEvent(db,failing(500),event("evt_500"),NOW,newId));
    assert.deepEqual(rows(sql,"SELECT provider_event_id,state FROM webhook_inbox ORDER BY provider_event_id"),
      [{provider_event_id:"evt_404",state:"failed"},{provider_event_id:"evt_500",state:"pending"}]);
    assert.equal(count(sql,"payment_events"),0);
  } finally {sql.close();}
});

test("Stripe's word that an unpaid checkout closed releases its company at once",async()=>{
  const {db,company,order,sql}=setup();
  try {
    company("acme");
    const o=await order("acme",2500);
    const stripe=provider(); const fetch=(x:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(x);
    const checkout=new BusinessCheckoutService(db,newId);
    const later=NOW+CHECKOUT_HOLD_MS+1;
    const before=await checkout.quote("owner-acme","acme",later);
    assert.equal(before.status==="ok"&&before.value.status,"settling","a payment made at the last moment may still be confirmed");
    stripe.set(o,paid(o,0,{paidAt:null,closed:true}));
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_expired",o),fetch),"unpaid");
    const after=await checkout.quote("owner-acme","acme",later);
    assert.equal(after.status==="ok"&&after.value.status,"quotable","closed and unpaid: nothing left to wait for");
    assert.equal(count(sql,"payment_events"),0);
  } finally {sql.close();}
});

test("a paid order is never released by a close; a reinstated order whose company holds another's place is audited and skipped",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme");
    const first=await order("acme",2500);
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    const reconciler=new PaymentReconciler(db,newId);
    // Paid, then (wrongly or late) marked closed: the payment state keeps it from being released.
    stripe.set(first,paid(first,2500));
    await reconciler.reconcile(input("evt_paid_1",first),fetch);
    sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+4000,first);
    const checkout=new BusinessCheckoutService(db,newId);
    const quote=await checkout.quote("owner-acme","acme",NOW+60_000);
    assert.equal(quote.status==="ok"&&quote.value.status,"entered");
    // Refunded in full: the place is freed; a second order is paid and takes it.
    stripe.set(first,paid(first,2500,{refundedMinor:2500}));
    await reconciler.reconcile(input("evt_refund_1",first),fetch);
    assert.equal(count(sql,"founding_entries"),0);
    sql.prepare("UPDATE payment_orders SET expires_at=1 WHERE id=?").run(first);
    const secondId=await order("acme",3000);
    stripe.set(secondId,paid(secondId,3000));
    await reconciler.reconcile(input("evt_paid_2",secondId),fetch);
    assert.deepEqual(rows(sql,"SELECT order_id FROM founding_entries"),[{order_id:secondId}]);
    // The first order is reinstated (refund reversed) while the second holds the place.
    stripe.set(first,paid(first,2500));
    await reconciler.reconcile(input("evt_reinstate_1",first),fetch);
    assert.deepEqual(rows(sql,"SELECT order_id FROM founding_entries"),[{order_id:secondId}],"one founding place per company");
    const skipped=rows(sql,"SELECT id,target_id,details_json FROM audit_events WHERE action='founding.reinstate_skipped'");
    assert.equal(skipped.length,1);
    assert.equal(skipped[0].target_id,"acme");
    const details=JSON.parse(skipped[0].details_json as string);
    assert.equal(details.orderId,first);
    assert.equal(details.heldByOrderId,secondId);
    // Delivering the same event again writes nothing more.
    assert.equal(await reconciler.reconcile(input("evt_reinstate_1",first),fetch),"duplicate");
    assert.equal(count(sql,"audit_events WHERE action='founding.reinstate_skipped'"),1);
  } finally {sql.close();}
});

const quoteOf=async(db:Database,company:string,at:number)=>{
  const quote=await new BusinessCheckoutService(db,newId).quote(`owner-${company}`,company,at);
  return quote.status==="ok"?quote.value:null;
};
const startAt=(db:Database,company:string,at:number,amountMinor:number)=>new BusinessCheckoutService(db,newId).start(`owner-${company}`,
  {companyId:company,amountMinor,termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION},at,
  {mode:"test",async create(order) { return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/c/${order.id}`}; }});

test("a paid order without a founding place of its own, closed inside the hold, still holds: the payment state alone keeps it from release",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme");
    const id=await order("acme",2500);
    // Paid (a payment state exists) but no founding entry for this order, as while an async payment is pending.
    sql.prepare(`INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,occurred_at,recorded_at,payload_hash)
      VALUES ('pe-1','evt_pe_1',?,1,'confirmed',2500,0,?,?,'h')`).run(id,NOW+1000,NOW+1000);
    sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(NOW+2000,id);
    assert.equal(count(sql,"founding_entries"),0);
    const at=NOW+60_000;
    assert.ok(at<NOW+CHECKOUT_HOLD_MS);
    const quote=await quoteOf(db,"acme",at);
    assert.equal(quote?.status,"quotable");
    assert.equal(quote?.status==="quotable"&&quote.pending?.orderId,id,"still pending: money is recorded for it");
    const again=await startAt(db,"acme",at,2500);
    assert.deepEqual([again.status,again.status==="resumed"&&again.orderId],["resumed",id]);
    assert.equal(count(sql,"payment_orders"),1,"no second order");
  } finally {sql.close();}
});

test("a session closed unpaid, reconciled for real inside the hold, frees the company to start a new order with a new URL",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme");
    const first=await order("acme",2500);
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    const at=NOW+60_000;
    stripe.set(first,paid(first,0,{paidAt:null,closed:true}));
    assert.equal(await new PaymentReconciler(db,newId).reconcile({...input("evt_closed",first),now:at},fetch),"unpaid");
    assert.equal(count(sql,"payment_events"),0);
    const quote=await quoteOf(db,"acme",at);
    assert.equal(quote?.status==="quotable"&&quote.pending,null);
    const next=await startAt(db,"acme",at,2500);
    assert.equal(next.status,"created");
    if(next.status!=="created")return;
    assert.notEqual(next.orderId,first);
    assert.equal(next.url,`https://checkout.stripe.test/c/${next.orderId}`);
    assert.notEqual(next.url,`https://checkout.stripe.test/c/${first}`);
  } finally {sql.close();}
});

test("an order whose money was all taken back is released inside its hold; a partial refund still holds",async()=>{
  const {sql,db,company,order}=setup();
  try {
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    const reconciler=new PaymentReconciler(db,newId);
    const at=NOW+60_000;
    const reverse=async(companyId:string,more:Partial<ProviderPayment>,event:string)=>{
      company(companyId);
      const id=await order(companyId,2500);
      stripe.set(id,paid(id,2500)); await reconciler.reconcile(input(`${event}_paid`,id),fetch);
      stripe.set(id,paid(id,2500,more)); await reconciler.reconcile(input(`${event}_back`,id),fetch);
      return id;
    };
    // Partial refund: the rest still counts, and so does the place.
    const partial=await reverse("part",{refundedMinor:1000},"evt_part");
    assert.equal(count(sql,"founding_entries WHERE company_id='part'"),1);
    assert.equal((await quoteOf(db,"part",at))?.status,"entered","its place stands");
    // An open dispute keeps the place until decided.
    const open=await reverse("open",{refundedMinor:1000,disputes:[{status:"open",amountMinor:1500}]},"evt_open");
    assert.equal((await quoteOf(db,"open",at))?.status,"entered");
    // Full refund: pending null, and a new order is created with a new URL.
    const full=await reverse("full",{refundedMinor:2500},"evt_full");
    assert.equal(count(sql,"founding_entries WHERE company_id='full'"),0);
    const quote=await quoteOf(db,"full",at);
    assert.equal(quote?.status==="quotable"&&quote.pending,null);
    const next=await startAt(db,"full",at,2500);
    assert.equal(next.status,"created");
    assert.notEqual(next.status==="created"&&next.orderId,full);
    // Lost dispute: all of it taken back for good, so the order is released and
    // holds nothing - but the company starts no new checkout until an operator
    // approves its re-entry (founder decision, 2026-10-05; tests/business-reentry.test.ts).
    await reverse("lost",{disputes:[{status:"lost",amountMinor:2500}]},"evt_lost");
    assert.equal(count(sql,"founding_entries WHERE company_id='lost'"),0);
    assert.equal((await quoteOf(db,"lost",at))?.status,"reentry_needs_approval");
    const lostStart=await startAt(db,"lost",at,2500);
    assert.deepEqual(lostStart.status==="rejected"&&lostStart.reason,"reentry_needs_approval");
    assert.equal(count(sql,"payment_orders WHERE company_id='lost'"),1,"no second order");
    // Partly refunded with no place of its own: still counted, still held.
    sql.prepare("DELETE FROM founding_entries WHERE order_id=?").run(partial);
    const held=await quoteOf(db,"part",at);
    assert.equal(held?.status==="quotable"&&held.pending?.orderId,partial,"partly refunded: still held");
    // Open dispute, every unit taken back for now, no place of its own: not released until the dispute is decided.
    sql.prepare("DELETE FROM founding_entries WHERE order_id=?").run(open);
    const disputed=await quoteOf(db,"open",at);
    assert.equal(disputed?.status==="quotable"&&disputed.pending?.orderId,open,"open dispute: still held");
  } finally {sql.close();}
});

/** Full rows also detect unwanted audit and update timestamp changes. */
const storedRows=(sql:DatabaseSync)=>Object.fromEntries(CREDIT_TABLES.map(table=>[table,rows(sql,`SELECT * FROM ${table} ORDER BY rowid`)]));

test("a committed stale reading followed by a failed postcommit fetch converges on same-event replay",async()=>{
  const {sql,db,company,order,repository}=setup();
  try {
    company("acme"); const id=await order("acme",2500);
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    stripe.set(id,paid(id,2500,{refundedMinor:1000}));
    await new PaymentReconciler(db,newId).reconcile(input("evt_canonical_refund",id),fetch);
    assert.deepEqual(await testBoard(repository),[{id:"acme",rank:1,support:1500}]);
    // An injected conditional failure, not evidence of a real Stripe incident.
    let reads=0; const failure=new Error("injected postcommit provider failure");
    await assert.rejects(new PaymentReconciler(db,newId).reconcile(input("evt_stale",id),async o=>{
      if(++reads===1)return {...paid(id,2500),companyId:o.companyId};
      throw failure;
    }),error=>error===failure);
    assert.equal(reads,2);
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:2500,refund:0,chargeback:0});
    assert.deepEqual(latest(sql,id),{sequence:2,kind:"reinstated",confirmed_minor:2500,reversed_minor:0});
    const original=rows(sql,"SELECT * FROM payment_events WHERE provider_event_id='evt_stale'");
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_stale",id),fetch),"applied");
    assert.deepEqual(latest(sql,id),{sequence:3,kind:"refunded",confirmed_minor:2500,reversed_minor:1000});
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:1500,refund:1000,chargeback:0});
    assert.deepEqual(await testBoard(repository),[{id:"acme",rank:1,support:1500}]);
    assert.deepEqual(rows(sql,"SELECT * FROM payment_events WHERE provider_event_id='evt_stale'"),original);
    assert.deepEqual(rows(sql,"SELECT provider_event_id FROM payment_events ORDER BY sequence"),[
      {provider_event_id:"evt_canonical_refund"},{provider_event_id:"evt_stale"},{provider_event_id:"evt_stale#2"}]);
    assert.deepEqual(rows(sql,"SELECT state,universe_id FROM support_records"),[{state:"partially_reversed",universe_id:"business-preseason-test"}]);
    assert.equal(count(sql,"founding_entries"),1);
    assert.equal(count(sql,"audit_events WHERE action='payment.state'"),3);
    assert.equal(count(sql,"participant_events WHERE kind='support_confirmed'"),1);
    assert.equal(count(sql,"participant_events WHERE kind='founder_joined'"),1);
    assert.equal(count(sql,"support_records WHERE universe_id LIKE 'person-%'"),0);
    assert.equal(count(sql,"participant_events WHERE universe_id LIKE 'person-%'"),0);
    assert.deepEqual(await repository.board({campaignId:"preseason",mode:"live",currency:"EUR"}),[]);
    const after=storedRows(sql); let replayReads=0;
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_stale",id),async o=>{replayReads++;return fetch(o);}),"duplicate");
    assert.equal(replayReads,1,"even an unchanged replay asks the provider");
    assert.deepEqual(storedRows(sql),after,"no booking, audit, event or timestamp changes");
  } finally {sql.close();}
});

test("a replay's provider failure stays retryable before and after a correction commits",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme"); const id=await order("acme",2500);
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    stripe.set(id,paid(id,2500));
    await new PaymentReconciler(db,newId).reconcile(input("evt_retry",id),fetch);
    stripe.set(id,paid(id,2500,{refundedMinor:1000}));
    const before=storedRows(sql); const failure=new Error("injected retry provider outage"); let failedReads=0;
    for(let attempt=0;attempt<2;attempt++)
      await assert.rejects(new PaymentReconciler(db,newId).reconcile(input("evt_retry",id),async()=>{failedReads++;throw failure;}),error=>error===failure);
    assert.equal(failedReads,2);
    assert.deepEqual(storedRows(sql),before);
    let reads=0;
    await assert.rejects(new PaymentReconciler(db,newId).reconcile(input("evt_retry",id),async o=>{
      if(++reads===1)return fetch(o);
      throw failure;
    }),error=>error===failure);
    assert.equal(reads,2);
    assert.deepEqual(rows(sql,"SELECT provider_event_id FROM payment_events ORDER BY sequence"),[
      {provider_event_id:"evt_retry"},{provider_event_id:"evt_retry#2"}]);
    const correction=rows(sql,"SELECT * FROM payment_events WHERE provider_event_id='evt_retry#2'");
    stripe.set(id,paid(id,2500,{refundedMinor:1500}));
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_retry",id),fetch),"applied");
    assert.deepEqual(rows(sql,"SELECT provider_event_id FROM payment_events ORDER BY sequence"),[
      {provider_event_id:"evt_retry"},{provider_event_id:"evt_retry#2"},{provider_event_id:"evt_retry#3"}]);
    assert.deepEqual(rows(sql,"SELECT * FROM payment_events WHERE provider_event_id='evt_retry#2'"),correction);
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:1000,refund:1500,chargeback:0});
    const after=storedRows(sql);
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_retry",id),fetch),"duplicate");
    assert.deepEqual(storedRows(sql),after);
  } finally {sql.close();}
});

test("replay corrections race safely with the same event and a distinct event",async()=>{
  const {sql,db,company,order}=setup();
  try {
    for(const sameEvent of [true,false]){
      const companyId=sameEvent?"acme":"beta";
      company(companyId); const id=await order(companyId,2500);
      const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
      const eventId=`evt_race_${companyId}`;
      stripe.set(id,paid(id,2500));
      await new PaymentReconciler(db,newId).reconcile(input(eventId,id),fetch);
      stripe.set(id,paid(id,2500,{refundedMinor:1000}));
      const held=heldAtTransaction(db);
      const replay=new PaymentReconciler(held.db,newId).reconcile(input(eventId,id),fetch);
      await held.reached;
      stripe.set(id,paid(id,2500,{refundedMinor:1500}));
      assert.equal(await new PaymentReconciler(db,newId).reconcile(input(sameEvent?eventId:"evt_other",id),fetch),"applied");
      const before=storedRows(sql);
      held.release();
      assert.equal(await replay,"duplicate","the losing transaction refetches and makes no extra correction");
      assert.deepEqual(storedRows(sql),before,"the losing batch rolled back completely");
      assert.deepEqual(latest(sql,id),{sequence:2,kind:"refunded",confirmed_minor:2500,reversed_minor:1500});
      assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:1000,refund:1500,chargeback:0});
      assert.deepEqual(rows(sql,"SELECT provider_event_id FROM payment_events WHERE order_id=? ORDER BY sequence",id),[
        {provider_event_id:eventId},{provider_event_id:sameEvent?`${eventId}#2`:"evt_other"}]);
    }
  } finally {sql.close();}
});

test("a replay after existing #2 preserves that row and applies full-refund and reinstatement rules",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme"); const first=await order("acme",2500);
    const stripe=provider(); const fetch=(o:ReconcileOrder&{providerCheckoutId:string})=>stripe.fetch(o);
    stripe.set(first,paid(first,2500,{refundedMinor:1000})); let reads=0;
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_lineage",first),async o=>{
      if(++reads===1)return {...paid(first,2500),companyId:o.companyId};
      return fetch(o);
    }),"applied");
    const correction=rows(sql,"SELECT * FROM payment_events WHERE provider_event_id='evt_lineage#2'");
    assert.equal(correction.length,1,"the existing in-invocation #2 format is retained");
    stripe.set(first,paid(first,2500,{refundedMinor:2500}));
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_lineage",first),fetch),"applied");
    assert.equal(count(sql,"founding_entries"),0);
    assert.equal(count(sql,"audit_events WHERE action='founding.removed'"),1);
    assert.deepEqual(ledger(sql,first),{gross_support:2500,eligible_rank_credit:0,refund:2500,chargeback:0});
    const second=await order("acme",3000);
    stripe.set(second,paid(second,3000));
    await new PaymentReconciler(db,newId).reconcile(input("evt_second",second),fetch);
    stripe.set(first,paid(first,2500));
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_lineage",first),fetch),"applied");
    assert.deepEqual(rows(sql,"SELECT order_id FROM founding_entries"),[{order_id:second}],"the replacement entry keeps its one place");
    assert.equal(count(sql,"audit_events WHERE action='founding.reinstate_skipped'"),1);
    assert.deepEqual(rows(sql,"SELECT * FROM payment_events WHERE provider_event_id='evt_lineage#2'"),correction);
    assert.deepEqual(rows(sql,"SELECT provider_event_id FROM payment_events WHERE order_id=? ORDER BY sequence",first),[
      {provider_event_id:"evt_lineage"},{provider_event_id:"evt_lineage#2"},{provider_event_id:"evt_lineage#3"},{provider_event_id:"evt_lineage#4"}]);
    assert.deepEqual(ledger(sql,first),{gross_support:2500,eligible_rank_credit:2500,refund:0,chargeback:0});
    const after=storedRows(sql);
    assert.equal(await new PaymentReconciler(db,newId).reconcile(input("evt_lineage",first),fetch),"duplicate");
    assert.deepEqual(storedRows(sql),after);
  } finally {sql.close();}
});

test("replay still validates company isolation and integer money before any correction",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme"); company("beta"); const id=await order("acme",2500);
    const stripe=provider(); stripe.set(id,paid(id,2500));
    await new PaymentReconciler(db,newId).reconcile(input("evt_validate",id),o=>stripe.fetch(o));
    const before=storedRows(sql);
    for(const [payment,reason] of [
      [paid(id,2500,{companyId:"beta"}),"provider_mismatch"],
      [paid(id,2500,{companyId:"acme",refundedMinor:0.5}),"money_mismatch"],
    ] as const){
      await assert.rejects(new PaymentReconciler(db,newId).reconcile(input("evt_validate",id),async()=>payment),
        error=>error instanceof ReconcileError&&error.reason===reason);
      assert.deepEqual(storedRows(sql),before);
    }
  } finally {sql.close();}
});

test("the webhook inbox stays pending through postcommit and replay provider failures, then marks convergence",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme"); const id=await order("acme",2500);
    const canonical=provider(); canonical.set(id,paid(id,2500,{refundedMinor:1000}));
    await new PaymentReconciler(db,newId).reconcile(input("evt_inbox_refund",id),o=>canonical.fetch(o));
    const session=(refund:number)=>({id:`cs_test_${id}`,object:"checkout.session",livemode:false,currency:"eur",
      metadata:{order_id:id,company_id:"acme"},client_reference_id:id,payment_intent:{id:"pi_retry",object:"payment_intent",livemode:false,
        status:"succeeded",amount_received:2500,metadata:{order_id:id},latest_charge:{id:"ch_retry",object:"charge",amount_refunded:refund,created:1_800_000_001}}});
    let reads=0; let phase:"initial"|"outage"|"fresh"="initial";
    const failure=Object.assign(new Error("injected provider failure"),{statusCode:500,type:"StripeAPIError"});
    const stripe:StripeReader={
      checkout:{sessions:{async retrieve(){
        reads++;
        if(phase==="outage"||(phase==="initial"&&reads>1))throw failure;
        return session(phase==="fresh"?1000:0) as unknown as Stripe.Checkout.Session;
      }}},
      paymentIntents:{async retrieve(){throw new Error("expanded intent expected");}},
      disputes:{async list(){return {data:[]};}},
    };
    const event={id:"evt_inbox_retry",object:"event",type:"checkout.session.completed",created:1_800_000_002,livemode:false,
      data:{object:{id:`cs_test_${id}`,object:"checkout.session",metadata:{order_id:id}}}} as unknown as Stripe.Event;
    const deliver=async()=>{await recordWebhook(db,event);return reconcileTestEvent(db,stripe,event,NOW,newId);};
    await assert.rejects(deliver(),error=>error===failure);
    assert.equal(reads,2);
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:2500,refund:0,chargeback:0});
    assert.deepEqual(rows(sql,"SELECT state FROM webhook_inbox"),[{state:"pending"}]);
    const before=storedRows(sql);
    phase="outage";
    await assert.rejects(deliver(),error=>error===failure);
    assert.deepEqual(rows(sql,"SELECT state FROM webhook_inbox"),[{state:"pending"}]);
    assert.deepEqual(storedRows(sql),before);
    phase="fresh";
    assert.equal(await deliver(),"applied");
    assert.deepEqual(ledger(sql,id),{gross_support:2500,eligible_rank_credit:1500,refund:1000,chargeback:0});
    assert.deepEqual(rows(sql,"SELECT state FROM webhook_inbox"),[{state:"processed"}]);
    assert.equal(count(sql,"audit_events WHERE action='payment.reconcile_failed'"),0,"transient failures are not operator refusals");
    const after=storedRows(sql);
    assert.equal(await deliver(),"duplicate");
    assert.deepEqual(storedRows(sql),after);
  } finally {sql.close();}
});

test("rank events follow the board after each applied payment, and a replay writes nothing",async()=>{
  const {sql,db,company,order}=setup();
  try {
    company("acme"); company("beta");
    const a=await order("acme",2500), b=await order("beta",2500);
    const stripe=provider(), reconciler=new PaymentReconciler(db,newId);
    const kinds=(participant:string)=>rows(sql,"SELECT kind FROM participant_events WHERE participant_id=? AND kind NOT IN ('founder_joined','support_confirmed','support_reversed') ORDER BY kind",participant).map(r=>r.kind);
    stripe.set(a,paid(a,2500)); await reconciler.reconcile(input("evt_a",a),o=>stripe.fetch(o));
    assert.equal(await recordRankEvents(db,a,"evt_a",NOW+3000),6);
    assert.deepEqual(kinds("acme"),["entered_top_10","entered_top_3","highest_rank_reached","new_number_one","podium_changed","rank_changed"]);
    assert.equal(await recordRankEvents(db,a,"evt_a",NOW+3000),0,"nothing changed, nothing written");
    assert.equal(await recordRankEvents(db,a,"evt_again",NOW+3000),0,"a later run with the same board writes nothing either");
    // beta pays later at the same amount: second, the earlier total stays ahead.
    stripe.set(b,paid(b,2500,{paidAt:NOW+5000})); await reconciler.reconcile(input("evt_b",b),o=>stripe.fetch(o));
    await recordRankEvents(db,b,"evt_b",NOW+6000);
    assert.deepEqual(rows(sql,"SELECT payload_json FROM participant_events WHERE participant_id='beta' AND kind='rank_changed'"),[{payload_json:JSON.stringify({from:null,to:1+1})}]);
    // acme's entry is refunded in full: it leaves the board and beta becomes number one.
    stripe.set(a,paid(a,2500,{refundedMinor:2500})); await reconciler.reconcile(input("evt_refund",a),o=>stripe.fetch(o));
    await recordRankEvents(db,a,"evt_refund",NOW+7000);
    assert.ok(kinds("acme").includes("left_top_3"));
    assert.ok(kinds("beta").includes("new_number_one"));
    assert.equal(await recordRankEvents(db,a,"evt_refund",NOW+7000),0);
  } finally {sql.close();}
});
