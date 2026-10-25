import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { BusinessCheckoutService, type CheckoutProvider } from "../lib/business/checkout.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "../lib/business/payment-terms.ts";
import { PaymentReconciler, type ProviderPayment, type ReconcileOrder } from "../lib/preseason/reconcile.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import {
  createPaymentMailSender, deliverPendingPaymentMail, formatAmount, projectPaymentMail, type PaymentMailSender,
} from "../lib/email/payment-mail.ts";
import type { TransactionalMessage } from "../lib/email/delivery.ts";
import { testRequestStore } from "./helpers/mail-requests.ts";

/**
 * Payment mail (P0.4): committed payment states become mail exactly once -
 * entry confirmed, top-up confirmed, refund or chargeback - to the payer, in
 * their language, for live orders only (test orders only when captured), and
 * never to a disabled account or a suppressed address.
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

function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const company=(id:string)=>{
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at)
      VALUES (?,'password',?,?,1,1,1)`).run(`owner-${id}`,`owner-${id}@p.test`,`owner-${id}@p.test`);
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
      VALUES (?,?,?,?,?,?,'CZ','Manufacturing','',1,'verified')`).run(id,id,`${id} Ltd`,`${id} s.r.o.`,`CZ-${id}`,`${id}.test`);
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
  /** An unpaid order through the real checkout, then set to the mode and kind under test. */
  const order=async(companyId:string,amountMinor:number,mode:"test"|"live"="live",kind:"entry"|"topup"="entry")=>{
    const result=await new BusinessCheckoutService(db,newId).start(`owner-${companyId}`,
      {companyId,amountMinor,termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION},NOW,checkout);
    if(result.status!=="created")throw new Error(`checkout not created: ${JSON.stringify(result)}`);
    sql.prepare("UPDATE payment_orders SET mode=?,kind=? WHERE id=?").run(mode,kind,result.orderId);
    return result.orderId;
  };
  const payments=new Map<string,ProviderPayment>();
  const reconcile=async(eventId:string,orderId:string,payment:ProviderPayment,at=NOW)=>{
    payments.set(orderId,payment);
    const mode=(sql.prepare("SELECT mode FROM payment_orders WHERE id=?").get(orderId) as {mode:"test"|"live"}).mode;
    return new PaymentReconciler(db,newId).reconcile({providerEventId:eventId,orderId,mode,observedAt:at+2000,now:at+3000},
      async(o:ReconcileOrder)=>({...structuredClone(payments.get(o.id)!),companyId:o.companyId}));
  };
  return {sql,db,company,order,reconcile};
}

const paid=(orderId:string,amount:number,more:Partial<ProviderPayment>={}):ProviderPayment=>
  ({orderId,companyId:null,checkoutId:`cs_test_${orderId}`,currency:"EUR",receivedMinor:amount,refundedMinor:0,disputes:[],
    paidAt:NOW+1000,closed:false,...more});

function recorder(includeTestMode=false) {
  const sent:Parameters<PaymentMailSender["send"]>[0][]=[];
  const sender:PaymentMailSender={includeTestMode,async send(message) { sent.push(message); return {providerMessageId:`re_${sent.length}`}; }};
  return {sent,sender};
}
const outbox=(sql:DatabaseSync)=>sql.prepare(`SELECT purpose,state,mode,recipient_email AS email,company_name AS company,
  amount_text AS amount,locale FROM payment_mail_outbox ORDER BY created_at,purpose`).all().map(row=>({...row}));

test("an entry payment mails payment_confirmed once, however often it is projected",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme");
  const id=await order("acme",2500);
  assert.equal(await reconcile("evt_paid",id,paid(id,2500)),"applied");
  assert.deepEqual(await projectPaymentMail(db,NOW+4000,{includeTestMode:false}),{projected:1,cancelled:0});
  assert.deepEqual(await projectPaymentMail(db,NOW+5000,{includeTestMode:false}),{projected:0,cancelled:0});
  assert.deepEqual(outbox(sql),[{purpose:"payment_confirmed",state:"pending",mode:"live",email:"owner-acme@p.test",
    company:"acme Ltd",amount:formatAmount(2500,"EUR","en"),locale:"en"}]);
  assert.equal(formatAmount(2500,"EUR","en"),"€25.00");
  const {sent,sender}=recorder();
  assert.deepEqual(await deliverPendingPaymentMail(db,NOW+6000,sender),{delivered:1,failed:0,cancelled:0,parked:0});
  assert.deepEqual(await deliverPendingPaymentMail(db,NOW+7000,sender),{delivered:0,failed:0,cancelled:0,parked:0});
  assert.equal(sent.length,1);
  assert.equal(sent[0].deliveryKey,`payment_mail:${(sql.prepare("SELECT id FROM payment_events").get() as {id:string}).id}:payment_confirmed`);
  sql.close();
});

test("a top-up mails support_topup_confirmed, and a refund or chargeback mails payment_refunded for what was taken",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme");
  const id=await order("acme",10000,"live","topup");
  await reconcile("evt_paid",id,paid(id,10000));
  await reconcile("evt_refund",id,paid(id,10000,{refundedMinor:4000}));
  await reconcile("evt_dispute",id,paid(id,10000,{refundedMinor:4000,disputes:[{status:"open",amountMinor:6000}]}));
  // A won dispute returns support: no mail.
  await reconcile("evt_won",id,paid(id,10000,{refundedMinor:4000,disputes:[{status:"won",amountMinor:6000}]}));
  await projectPaymentMail(db,NOW+4000,{includeTestMode:false});
  assert.deepEqual(outbox(sql).map(row=>`${row.purpose} ${row.amount}`).sort(),
    ["payment_refunded €40.00","support_topup_confirmed €100.00"],"an open dispute that is then won mails nothing");
  sql.close();
});

test("a lost dispute mails payment_refunded once; an open one mails nothing (review of #180)",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme");
  const id=await order("acme",10000,"live","topup");
  await reconcile("evt_paid",id,paid(id,10000));
  await reconcile("evt_open",id,paid(id,10000,{disputes:[{status:"open",amountMinor:10000}]}));
  await projectPaymentMail(db,NOW+4000,{includeTestMode:false});
  assert.deepEqual(outbox(sql).map(row=>row.purpose),["support_topup_confirmed"]);
  await reconcile("evt_lost",id,paid(id,10000,{disputes:[{status:"lost",amountMinor:10000}]}));
  await projectPaymentMail(db,NOW+5000,{includeTestMode:false});
  await projectPaymentMail(db,NOW+6000,{includeTestMode:false});
  assert.deepEqual(outbox(sql).map(row=>`${row.purpose} ${row.amount}`).sort(),["payment_refunded €100.00","support_topup_confirmed €100.00"]);
  sql.close();
});

test("test-mode orders are mailed only by a capturing sender; old states are not mailed",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme"); company("beta");
  const testOrder=await order("acme",2500,"test");
  await reconcile("evt_test",testOrder,paid(testOrder,2500));
  assert.deepEqual(await projectPaymentMail(db,NOW+4000,{includeTestMode:false}),{projected:0,cancelled:0});
  // A real sender cancels a test row that reached the outbox anyway.
  assert.deepEqual(await projectPaymentMail(db,NOW+4000,{includeTestMode:true}),{projected:1,cancelled:0});
  const {sent,sender}=recorder(false);
  assert.equal((await deliverPendingPaymentMail(db,NOW+5000,sender)).cancelled,1);
  assert.equal(sent.length,0);
  const old=await order("beta",2500);
  await reconcile("evt_old",old,paid(old,2500));
  assert.deepEqual(await projectPaymentMail(db,NOW+3000+25*60*60*1000,{includeTestMode:false}),{projected:0,cancelled:0});
  sql.close();
});

test("a disabled payer or a suppressed address gets nothing; the payer's language is used",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme"); company("beta"); company("gamma");
  for(const name of ["acme","beta","gamma"]) {
    const id=await order(name,2500);
    await reconcile(`evt_${name}`,id,paid(id,2500));
  }
  sql.prepare("UPDATE accounts SET disabled_at=1 WHERE id='owner-acme'").run();
  sql.prepare("UPDATE accounts SET preferred_locale='cs' WHERE id='owner-gamma'").run();
  sql.prepare("INSERT INTO mail_suppressions(email,reason,source_event_id,created_at) VALUES ('owner-beta@p.test','bounced','x',1)").run();
  assert.deepEqual(await projectPaymentMail(db,NOW+4000,{includeTestMode:false}),{projected:2,cancelled:1});
  const {sent,sender}=recorder();
  assert.deepEqual(await deliverPendingPaymentMail(db,NOW+5000,sender),{delivered:1,failed:0,cancelled:1,parked:0});
  assert.equal(sent.length,1);
  assert.equal(sent[0].email,"owner-gamma@p.test");
  assert.equal(sent[0].locale,"cs");
  assert.equal(sent[0].amount,formatAmount(2500,"EUR","cs"));
  sql.close();
});

test("the capturing sender renders the payment template with the company and amount only",async()=>{
  const {db,company,order,reconcile,sql}=setup();
  company("acme");
  const id=await order("acme",2500,"test");
  await reconcile("evt_paid",id,paid(id,2500));
  const captured:TransactionalMessage[]=[];
  const sender=createPaymentMailSender({APP_ENV:"development",APP_BASE_URL:"http://localhost:3000",MAIL_ENABLED:"true",
    MAIL_PROVIDER:"capture"},{requests:testRequestStore(),capture:message=>{captured.push(message);}});
  assert.equal(sender.includeTestMode,true);
  await projectPaymentMail(db,NOW+4000,{includeTestMode:sender.includeTestMode});
  assert.equal((await deliverPendingPaymentMail(db,NOW+5000,sender)).delivered,1);
  assert.equal(captured.length,1);
  assert.equal(captured[0].to,"owner-acme@p.test");
  assert.match(captured[0].text,/acme Ltd/);
  assert.match(captured[0].text,/€25\.00/);
  assert.match(captured[0].text,/http:\/\/localhost:3000\/join\/business/);
  sql.close();
});
