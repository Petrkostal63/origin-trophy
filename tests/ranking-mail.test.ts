import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { BusinessCheckoutService, type CheckoutProvider } from "../lib/business/checkout.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "../lib/business/payment-terms.ts";
import { PaymentReconciler, type ProviderPayment, type ReconcileOrder } from "../lib/preseason/reconcile.ts";
import { pendingRankEvents, recordRankEvents } from "../lib/preseason/rank-events.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import {
  createRankingMailSender, deliverPendingRankingMail, projectRankingMail, rankingPosition, RANKING_MAIL_WINDOW_MS,
  type RankingMailSender,
} from "../lib/email/ranking-mail.ts";
import type { TransactionalMessage } from "../lib/email/delivery.ts";
import { testRequestStore } from "./helpers/mail-requests.ts";

/**
 * Ranking movement mail (P0.4): rank events become mail to the company's real
 * members, at most one per member per window (the most important first), never
 * for a test board unless captured, never to a disabled, unverified, opted-out
 * or suppressed recipient, and exactly once however often it is projected.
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
    const outcome=await new PaymentReconciler(db,newId).reconcile({providerEventId:eventId,orderId,mode,observedAt:at+2000,now:at+3000},
      async(o:ReconcileOrder)=>({...structuredClone(payments.get(o.id)!),companyId:o.companyId}));
    if(outcome==="applied")await recordRankEvents(db,orderId,eventId,at+3000);
    return outcome;
  };
  return {sql,db,company,order,reconcile};
}

const HOUR=60*60*1000;
const paid=(orderId:string,amount:number,at=NOW):ProviderPayment=>
  ({orderId,companyId:null,checkoutId:`cs_test_${orderId}`,currency:"EUR",receivedMinor:amount,refundedMinor:0,disputes:[],
    paidAt:at+1000,closed:false});

function recorder(includeTestMode=false) {
  const sent:Parameters<RankingMailSender["send"]>[0][]=[];
  const sender:RankingMailSender={includeTestMode,async send(message) { sent.push(message); return {providerMessageId:`re_${sent.length}`}; }};
  return {sent,sender};
}
const outbox=(sql:DatabaseSync)=>sql.prepare(`SELECT r.purpose,r.state,r.skip_reason AS reason,r.position,c.slug AS company
  FROM ranking_mail_outbox r JOIN companies c ON c.id=r.company_id ORDER BY r.event_at,r.state,r.purpose`).all()
  .map(row=>`${String(row.company)} ${String(row.purpose)} ${String(row.state)}${row.reason?`/${String(row.reason)}`:""} #${String(row.position)}`);
const live={includeTestMode:false};

test("one payment mails the most important movement once; the rest are recorded as rate limited",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme");
  const a=await order("acme",2500);
  await reconcile("evt_a",a,paid(a,2500));
  assert.deepEqual(await projectRankingMail(db,NOW+4000,live),{projected:1,skipped:1,cancelled:0});
  assert.deepEqual(await projectRankingMail(db,NOW+5000,live),{projected:0,skipped:0,cancelled:0},"projecting again adds nothing");
  assert.deepEqual(outbox(sql),["acme ranking_new_number_one pending #1","acme ranking_entered_top_three skipped/rate_limited #1"]);
  const {sent,sender}=recorder();
  assert.deepEqual(await deliverPendingRankingMail(db,NOW+6000,sender),{delivered:1,failed:0,cancelled:0,parked:0});
  assert.deepEqual(await deliverPendingRankingMail(db,NOW+7000,sender),{delivered:0,failed:0,cancelled:0,parked:0});
  assert.equal(sent.length,1);
  assert.equal(sent[0].email,"owner-acme@p.test");
  assert.equal(sent[0].position,1);
  assert.match(sent[0].deliveryKey,/^ranking_mail:[^:]+:owner-acme$/);
  sql.close();
});

test("being overtaken within the window is skipped; after the window it mails",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme"); company("beta"); company("gamma");
  const a=await order("acme",2500);
  await reconcile("evt_a",a,paid(a,2500));
  await projectRankingMail(db,NOW+4000,live);
  const b=await order("beta",5000);
  await reconcile("evt_b",b,paid(b,5000,NOW+HOUR),NOW+HOUR);
  await projectRankingMail(db,NOW+HOUR+4000,live);
  const later=NOW+RANKING_MAIL_WINDOW_MS+HOUR;
  const g=await order("gamma",10000);
  await reconcile("evt_g",g,paid(g,10000,later),later);
  await projectRankingMail(db,later+4000,live);
  const acme=outbox(sql).filter(row=>row.startsWith("acme ranking_overtaken")||row.startsWith("acme ranking_left"));
  assert.ok(acme.includes("acme ranking_overtaken skipped/rate_limited #2"),acme.join("\n"));
  assert.ok(outbox(sql).some(row=>/^acme ranking_(overtaken|left_top_three) pending #3$/.test(row)),outbox(sql).join("\n"));
  assert.ok(outbox(sql).includes("beta ranking_new_number_one pending #1"));
  sql.close();
});

test("test boards mail only under capture; disabled, unverified, opted-out and suppressed members get nothing",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme"); company("beta"); company("gamma"); company("delta"); company("eps");
  const t=await order("acme",2500,"test");
  await reconcile("evt_t",t,paid(t,2500));
  assert.deepEqual(await projectRankingMail(db,NOW+4000,live),{projected:0,skipped:0,cancelled:0});
  let amount=2000;
  for(const name of ["beta","gamma","delta","eps"]) {
    const id=await order(name,amount+=1000);
    await reconcile(`evt_${name}`,id,paid(id,amount));
  }
  sql.prepare("UPDATE accounts SET disabled_at=1 WHERE id='owner-beta'").run();
  sql.prepare("UPDATE accounts SET email_verified_at=NULL WHERE id='owner-gamma'").run();
  sql.prepare("INSERT INTO account_notification_preferences(account_id,category,state,updated_at) VALUES ('owner-delta','ranking','disabled',1)").run();
  sql.prepare("INSERT INTO mail_suppressions(email,reason,source_event_id,created_at) VALUES ('owner-eps@p.test','bounced','x',1)").run();
  await projectRankingMail(db,NOW+4000,live);
  const rows=outbox(sql);
  assert.ok(!rows.some(row=>row.startsWith("gamma ")),"an unverified address is not a recipient");
  assert.ok(rows.every(row=>!row.startsWith("beta ")||row.includes(" cancelled")));
  assert.ok(rows.every(row=>!row.startsWith("delta ")||row.includes("skipped/")));
  assert.ok(rows.some(row=>row.startsWith("delta ")&&row.includes("preference_off")));
  const {sent,sender}=recorder();
  await deliverPendingRankingMail(db,NOW+5000,sender);
  assert.deepEqual(sent.map(m=>m.email),[],"the only pending row was the suppressed one");
  sql.close();
});

test("a member who leaves or switches ranking mail off before delivery is not mailed",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme");
  const a=await order("acme",2500);
  await reconcile("evt_a",a,paid(a,2500));
  await projectRankingMail(db,NOW+4000,live);
  sql.prepare("INSERT INTO account_notification_preferences(account_id,category,state,updated_at) VALUES ('owner-acme','ranking','disabled',1)").run();
  const {sent,sender}=recorder();
  assert.equal((await deliverPendingRankingMail(db,NOW+5000,sender)).cancelled,1);
  assert.equal(sent.length,0);
  sql.close();
});

test("the position comes from the event; a movement off the board has none",()=>{
  assert.equal(rankingPosition("new_number_one","{}"),1);
  assert.equal(rankingPosition("participant_overtaken",JSON.stringify({by:"x",rank:4})),4);
  assert.equal(rankingPosition("left_top_3",JSON.stringify({rank:null})),null);
  assert.equal(rankingPosition("left_top_3","not json"),null);
});

test("the capturing sender renders the ranking template with company and position only",async()=>{
  const {db,company,order,reconcile,sql}=setup();
  company("acme");
  const id=await order("acme",2500,"test");
  await reconcile("evt_a",id,paid(id,2500));
  const captured:TransactionalMessage[]=[];
  const sender=createRankingMailSender({APP_ENV:"development",APP_BASE_URL:"http://localhost:3000",MAIL_ENABLED:"true",
    MAIL_PROVIDER:"capture"},{requests:testRequestStore(),capture:message=>{captured.push(message);}});
  assert.equal(sender.includeTestMode,true);
  await projectRankingMail(db,NOW+4000,{includeTestMode:sender.includeTestMode});
  assert.equal((await deliverPendingRankingMail(db,NOW+5000,sender)).delivered,1);
  assert.equal(captured.length,1);
  assert.equal(captured[0].to,"owner-acme@p.test");
  assert.match(captured[0].text,/acme Ltd/);
  assert.match(captured[0].text,/#1/);
  assert.doesNotMatch(captured[0].text,/€/);
  assert.match(captured[0].text,/http:\/\/localhost:3000\/rankings/);
  sql.close();
});

test("a board whose rank events went unwritten is seen as behind, and catching up clears it",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme");
  const a=await order("acme",2500);
  await reconcile("evt_a",a,paid(a,2500));
  const scope={campaignId:"preseason",mode:"live" as const,currency:"EUR"};
  assert.equal((await pendingRankEvents(db,scope))!.events.length,0);
  sql.prepare("DELETE FROM participant_events WHERE kind IN ('rank_changed','highest_rank_reached')").run();
  assert.ok((await pendingRankEvents(db,scope))!.events.length>0,"lost events are visible");
  await recordRankEvents(db,a,"evt_catch_up",NOW+9000);
  assert.equal((await pendingRankEvents(db,scope))!.events.length,0);
  sql.close();
});

test("an 'overtaken' mail does not swallow the 'number one' that follows within the window (review of #182, F1)",async()=>{
  const {sql,db,company,order,reconcile}=setup();
  company("acme"); company("beta");
  const a=await order("acme",2500);
  await reconcile("evt_a",a,paid(a,2500));
  await projectRankingMail(db,NOW+4000,live);
  const t1=NOW+13*HOUR;
  const b=await order("beta",5000);
  await reconcile("evt_b",b,paid(b,5000,t1),t1);
  await projectRankingMail(db,t1+4000,live);
  const t2=NOW+14*HOUR;
  const top=await order("acme",10000,"live","topup");
  await reconcile("evt_top",top,paid(top,10000,t2),t2);
  await projectRankingMail(db,t2+4000,live);
  const acme=outbox(sql).filter(row=>row.startsWith("acme "));
  assert.ok(acme.includes("acme ranking_overtaken pending #2"),acme.join("\n"));
  assert.ok(acme.filter(row=>row==="acme ranking_new_number_one pending #1").length===2,acme.join("\n"));
  sql.close();
});
