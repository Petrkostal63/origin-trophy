import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type AuthMailSender } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { TRANSACTIONAL_SUPPRESSION_REASONS } from "../lib/email/delivery-events.ts";
import {
  MAX_WEBHOOK_BYTES, WEBHOOK_TOLERANCE_SECONDS, WebhookSignatureError, handleResendWebhook, verifyResendSignature,
} from "../lib/email/resend-webhook.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The Resend webhook (P0.4 slice 4). What is pinned: the Svix signature is
 * checked on the raw body before anything is parsed, in every way it can be
 * wrong; a replayed or retried event changes nothing; a row's delivery status
 * only moves forward; **only a Permanent bounce** (Resend's word) or a provider
 * suppression stops later transactional mail to the address, while Transient,
 * Undetermined and anything unrecognised never do, and a complaint alone does
 * not; nothing about the person is stored from the event; and every answer is
 * the one that makes Resend do the right thing (200 accepted, 401 refused,
 * 503 retry).
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");
  // Historical fixture epochs use an explicit SQL clock. Native-clock handoff tests do not.
  installDatabaseClock(sql,()=>1000);sql.exec("PRAGMA foreign_keys=ON");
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

const KEY=randomBytes(32);
const SECRET=`whsec_${KEY.toString("base64")}`;
const NOW=Date.UTC(2026,8,24,15,0);
const SECONDS=Math.floor(NOW/1000);
const EMAIL="Founder@Example.org";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

const sign=(id:string,timestamp:number|string,body:string,key:Buffer=KEY)=>
  `v1,${createHmac("sha256",key).update(`${id}.${timestamp}.${body}`).digest("base64")}`;

/** A delivery as Resend sends it, signed unless told otherwise. */
function delivery(id:string,event:unknown,options:{timestamp?:number;signature?:string;headers?:Record<string,string>}={}) {
  const body=typeof event==="string"?event:JSON.stringify(event);
  const timestamp=options.timestamp??SECONDS;
  return new Request("https://origin-trophy.petrko63.workers.dev/api/webhooks/resend",{method:"POST",body,
    headers:{"content-type":"application/json","svix-id":id,"svix-timestamp":String(timestamp),
      "svix-signature":options.signature??sign(id,timestamp,body),...options.headers}});
}

const event=(type:string,emailId:string,extra:Record<string,unknown>={},createdAt="2026-09-24T14:59:00.000Z")=>
  ({type,created_at:createdAt,data:{email_id:emailId,created_at:createdAt,from:"Origin Trophy <notifications@mail.origintrophy.com>",
    to:[EMAIL],subject:"Reset your password",...extra}});

/** A migrated database with one reset mail the provider accepted as `re_1`. */
async function withSentMail(run:(sql:DatabaseSync,db:Database,accounts:AccountService)=>Promise<void>) {
  const sql=migratedDatabase();
  try {
    const db=adapter(sql);
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:"correct horse battery staple"},1_000,"account-1");
    await prepareReset(accounts,"reset-request-000001");
    await accounts.deliverPendingAuthMail(NOW-60_000,PROTECTOR,accepting("re_1"));
    await run(sql,db,accounts);
  } finally { sql.close(); }
}
const accepting=(id:string):AuthMailSender=>({async send() { return {providerMessageId:id}; }});
async function prepareReset(accounts:AccountService,requestId:string) {
  const outcome=await accounts.preparePasswordResetFulfilment({kind:"password_reset_request",requestId,
    email:EMAIL.toLowerCase(),requestedAt:NOW-90_000},NOW-90_000,PROTECTOR);
  assert.deepEqual(outcome,{status:"prepared"});
}
const statusOf=(sql:DatabaseSync,requestId:string)=>({...sql.prepare(`SELECT state,delivery_status AS status,
  delivery_status_at AS at FROM auth_mail_outbox WHERE request_id=?`).get(requestId) as Record<string,unknown>});
const post=async(db:Database|undefined,request:Request,secret:string|undefined=SECRET)=>{
  const response=await handleResendWebhook(request,{db,secret,now:NOW});
  return {status:response.status,body:await response.json() as Record<string,string>,
    cache:response.headers.get("Cache-Control")};
};

test("the signature is Svix's, on the raw body, and every way it can be wrong is refused alike",async()=>{
  const body=JSON.stringify(event("email.delivered","re_1"));
  const headers=(overrides:Partial<{id:string|null;timestamp:string|null;signature:string|null}>={})=>({
    id:"msg_2abcDEF",timestamp:String(SECONDS),signature:sign("msg_2abcDEF",SECONDS,body),...overrides});
  assert.deepEqual(await verifyResendSignature(body,headers(),SECRET,NOW),{id:"msg_2abcDEF",timestamp:SECONDS});
  // Several signatures (during a secret rotation): any valid v1 one will do.
  assert.ok(await verifyResendSignature(body,headers({signature:`v1,${Buffer.alloc(32).toString("base64")} ${
    sign("msg_2abcDEF",SECONDS,body)}`}),SECRET,NOW));
  // At the edge of the window, both ways.
  for(const skew of [-WEBHOOK_TOLERANCE_SECONDS,WEBHOOK_TOLERANCE_SECONDS]) {
    const at=SECONDS+skew;
    assert.ok(await verifyResendSignature(body,headers({timestamp:String(at),signature:sign("msg_2abcDEF",at,body)}),
      SECRET,NOW));
  }
  const refused:[string,string,Partial<{id:string|null;timestamp:string|null;signature:string|null}>,string][]=[
    ["one changed byte",body.replace("delivered","delivereD"),{},SECRET],
    ["a whitespace change",body+" ",{},SECRET],
    ["another secret",body,{},`whsec_${randomBytes(32).toString("base64")}`],
    ["a secret without its prefix",body,{},KEY.toString("base64")],
    ["a secret too short to be one",body,{},`whsec_${randomBytes(8).toString("base64")}`],
    ["the signature under v2",body,{signature:sign("msg_2abcDEF",SECONDS,body).replace("v1,","v2,")},SECRET],
    ["the signature without a version",body,{signature:sign("msg_2abcDEF",SECONDS,body).slice(3)},SECRET],
    ["another event id",body,{id:"msg_other"},SECRET],
    ["another timestamp",body,{timestamp:String(SECONDS+1)},SECRET],
    ["too old",body,{timestamp:String(SECONDS-WEBHOOK_TOLERANCE_SECONDS-1),
      signature:sign("msg_2abcDEF",SECONDS-WEBHOOK_TOLERANCE_SECONDS-1,body)},SECRET],
    ["from the future",body,{timestamp:String(SECONDS+WEBHOOK_TOLERANCE_SECONDS+1),
      signature:sign("msg_2abcDEF",SECONDS+WEBHOOK_TOLERANCE_SECONDS+1,body)},SECRET],
    ["no signature",body,{signature:null},SECRET],
    ["no id",body,{id:null},SECRET],
    ["no timestamp",body,{timestamp:null},SECRET],
    ["an id that is not one",body,{id:"msg 1;drop"},SECRET],
    ["a timestamp that is not one",body,{timestamp:"1e9"},SECRET],
  ];
  for(const [label,raw,overrides,secret] of refused)
    await assert.rejects(verifyResendSignature(raw,headers(overrides),secret,NOW),
      (error:unknown)=>error instanceof WebhookSignatureError&&error.message==="Webhook signature rejected",label);
});

test("an event is recorded once, whatever Resend retries or replays, and moves its mail forward",()=>withSentMail(
  async(sql,db)=>{
    const delivered=await post(db,delivery("msg_delivered",event("email.delivered","re_1")));
    assert.deepEqual(delivered,{status:200,body:{status:"recorded"},cache:"no-store"});
    assert.deepEqual(statusOf(sql,"reset-request-000001"),
      {state:"delivered",status:"delivered",at:Date.parse("2026-09-24T14:59:00.000Z")});
    // The same event again: a Resend retry, or a replay from the dashboard.
    const again=await post(db,delivery("msg_delivered",event("email.delivered","re_1")));
    assert.deepEqual(again.body,{status:"duplicate"});
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM mail_webhook_events").get() as {n:number}).n,1);
    // A late "sent" arrives after "delivered": recorded, but the row does not
    // move backwards. A tracking event changes nothing either.
    for(const [id,type] of [["msg_sent","email.sent"],["msg_opened","email.opened"]])
      assert.deepEqual((await post(db,delivery(id,event(type,"re_1",{},"2026-09-24T14:58:00.000Z")))).body,
        {status:"recorded"});
    assert.equal(statusOf(sql,"reset-request-000001").status,"delivered");
    // A complaint after delivery is further along, and is recorded.
    await post(db,delivery("msg_complained",event("email.complained","re_1")));
    assert.equal(statusOf(sql,"reset-request-000001").status,"complained");
    // Nothing about the person is kept from the events.
    const stored=JSON.stringify(sql.prepare("SELECT * FROM mail_webhook_events").all());
    for(const personal of [EMAIL,EMAIL.toLowerCase(),"Reset your password"])assert.ok(!stored.includes(personal));
  }));

test("only a Permanent bounce suppresses: Transient and Undetermined never do",()=>withSentMail(
  async(sql,db)=>{
    // Resend's three documented classifications, by their exact words.
    const suppressions=()=>(sql.prepare("SELECT COUNT(*) AS n FROM mail_suppressions").get() as {n:number}).n;
    const cases:[string,Record<string,unknown>,string][]=[
      // Transient: a soft bounce. It may work later, so it is only a delay.
      ["msg_transient_full",{type:"Transient",subType:"MailboxFull",message:"Mailbox full"},"delivery_delayed"],
      ["msg_transient_big",{type:"Transient",subType:"MessageTooLarge"},"delivery_delayed"],
      ["msg_transient_gen",{type:"Transient",subType:"General"},"delivery_delayed"],
      // Undetermined: the provider could not say why. Recorded, never suppressed.
      ["msg_undetermined",{type:"Undetermined",subType:"Undetermined"},"failed"],
      // Neither of the two known words: read as undetermined, for the same reason.
      ["msg_missing_type",{subType:"General"},"failed"],
      ["msg_unknown_type",{type:"SomethingNew"},"failed"],
      ["msg_empty_type",{type:""},"failed"],
    ];
    for(const [id,bounce,expected] of cases) {
      await post(db,delivery(id,event("email.bounced","re_1",{bounce})));
      assert.equal(statusOf(sql,"reset-request-000001").status,expected,id);
      assert.equal(suppressions(),0,`${id} must not suppress the address`);
      // Wound back, so each case is judged on its own and not on the rank of
      // whatever the previous one left behind.
      sql.prepare("UPDATE auth_mail_outbox SET delivery_status=NULL,delivery_status_at=NULL").run();
    }
    // The provider writes the classification capitalised in webhooks and lower
    // case in its API; both mean the same thing.
    for(const [id,type] of [["msg_lower_transient","transient"],["msg_spaced_transient"," Transient "]]) {
      await post(db,delivery(id,event("email.bounced","re_1",{bounce:{type}})));
      assert.equal(statusOf(sql,"reset-request-000001").status,"delivery_delayed",id);
      assert.equal(suppressions(),0,id);
      sql.prepare("UPDATE auth_mail_outbox SET delivery_status=NULL,delivery_status_at=NULL").run();
    }
    for(const [id,type] of [["msg_lower_permanent","permanent"],["msg_spaced_permanent"," Permanent "]]) {
      await post(db,delivery(id,event("email.bounced","re_1",{bounce:{type}})));
      assert.equal(statusOf(sql,"reset-request-000001").status,"bounced",id);
      assert.equal(suppressions(),1,id);
      sql.prepare("DELETE FROM mail_suppressions").run();
      sql.prepare("UPDATE auth_mail_outbox SET delivery_status=NULL,delivery_status_at=NULL").run();
    }
  }));

test("a Permanent bounce stops later transactional mail to the address",()=>withSentMail(
  async(sql,db,accounts)=>{
    await post(db,delivery("msg_hard",event("email.bounced","re_1",{bounce:{type:"Permanent",subType:"General",
      message:"The mailbox does not exist"}})));
    assert.equal(statusOf(sql,"reset-request-000001").status,"bounced");
    assert.deepEqual({...sql.prepare("SELECT email,reason,source_event_id AS source FROM mail_suppressions").get() as object},
      {email:EMAIL.toLowerCase(),reason:"bounced",source:"msg_hard"});
    // Only the classification of the bounce is kept, not the server's message.
    const details=(sql.prepare("SELECT details_json AS d FROM mail_webhook_events WHERE id='msg_hard'").get() as {d:string}).d;
    assert.deepEqual(JSON.parse(details),{type:"Permanent",subType:"General"});

    // The next mail to that address is cancelled before it is sent.
    await prepareReset(accounts,"reset-request-000002");
    assert.equal(await accounts.cancelSuppressedAuthMail(NOW),1);
    assert.deepEqual(statusOf(sql,"reset-request-000002"),{state:"cancelled",status:"suppressed",at:NOW});
    let sent=0;
    await accounts.deliverPendingAuthMail(NOW,PROTECTOR,{async send() { sent++; return {providerMessageId:"re_2"}; }});
    assert.equal(sent,0);
  }));

test("a complaint is recorded but does not stop account mail, until a bounce or suppression upgrades it",()=>withSentMail(
  async(sql,db,accounts)=>{
    await post(db,delivery("msg_complaint",event("email.complained","re_1")));
    assert.equal((sql.prepare("SELECT reason FROM mail_suppressions").get() as {reason:string}).reason,"complained");
    await prepareReset(accounts,"reset-request-000003");
    assert.equal(await accounts.cancelSuppressedAuthMail(NOW),0);
    assert.equal(statusOf(sql,"reset-request-000003").state,"pending");
    // The provider later suppresses the address: that does stop it.
    await post(db,delivery("msg_suppressed",event("email.suppressed","re_1")));
    assert.equal((sql.prepare("SELECT reason FROM mail_suppressions").get() as {reason:string}).reason,"suppressed");
    assert.equal(await accounts.cancelSuppressedAuthMail(NOW),1);
    // The reasons that stop transactional mail are the ones the query uses.
    assert.deepEqual([...TRANSACTIONAL_SUPPRESSION_REASONS],["bounced","suppressed"]);
  }));

test("an event about mail that is not ours is recorded and changes nothing",()=>withSentMail(async(sql,db)=>{
  assert.deepEqual((await post(db,delivery("msg_foreign",event("email.bounced","re_unknown",
    {bounce:{type:"Permanent"}})))).body,{status:"recorded"});
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM mail_suppressions").get() as {n:number}).n,0);
  const row=sql.prepare("SELECT outbox_id AS outbox FROM mail_webhook_events WHERE id='msg_foreign'").get() as {outbox:null};
  assert.equal(row.outbox,null);
  assert.equal(statusOf(sql,"reset-request-000001").status,null);
  // Authentic, but not an event at all: accepted and ignored, so Resend does
  // not retry it for a day.
  for(const [id,body] of [["msg_list","[]"],["msg_shape",JSON.stringify({hello:"there"})],["msg_text","not json"]])
    assert.deepEqual((await post(db,delivery(id,body))).body,{status:"ignored"});
}));

test("refused, oversized, unreadable or unconfigured deliveries change nothing, and say so plainly",async t=>{
  const sql=migratedDatabase();
  try {
    const db=adapter(sql);
    const count=()=>(sql.prepare("SELECT COUNT(*) AS n FROM mail_webhook_events").get() as {n:number}).n;
    const body=JSON.stringify(event("email.delivered","re_1"));
    assert.deepEqual(await post(db,delivery("msg_1",body,{signature:sign("msg_1",SECONDS,body,randomBytes(32))})),
      {status:401,body:{error:"invalid_signature"},cache:"no-store"});
    assert.equal((await post(db,delivery("msg_1",body,{headers:{"svix-signature":""}}))).status,401);
    assert.deepEqual((await post(undefined,delivery("msg_1",body))).body,{error:"webhook_unavailable"});
    assert.equal((await post(db,delivery("msg_1",body),"")).status,503);
    const huge="x".repeat(MAX_WEBHOOK_BYTES+1);
    assert.equal((await post(db,delivery("msg_1",huge))).status,413);
    assert.equal((await post(db,delivery("msg_1",body,{headers:{"content-length":String(MAX_WEBHOOK_BYTES+1)}}))).status,413);
    const invalid=new Request("https://origin-trophy.petrko63.workers.dev/api/webhooks/resend",{method:"POST",
      body:new Uint8Array([0xff,0xfe,0xfd]),headers:{"svix-id":"msg_1","svix-timestamp":String(SECONDS),
        "svix-signature":"v1,AAAA"}});
    assert.deepEqual((await post(db,invalid)).body,{error:"bad_body"});
    assert.equal(count(),0);
    // Storage failing is a retry for Resend, and the log names no one.
    const logged:string[]=[];
    t.mock.method(console,"error",(line:string)=>{ logged.push(line); });
    const broken:Database={...db,async batch() { throw new Error("D1 unavailable"); }};
    assert.deepEqual(await post(broken,delivery("msg_2",body)),
      {status:503,body:{error:"storage_unavailable"},cache:"no-store"});
    assert.deepEqual(logged,[JSON.stringify({event:"mail.webhook.store_failed"})]);
  } finally { sql.close(); }
});

test("the route hands the request to the reviewed handler with this Worker's secret and database",()=>{
  const route=readFileSync("app/api/webhooks/resend/route.ts","utf8");
  assert.match(route,/export async function POST\(request:Request\)/);
  assert.match(route,/handleResendWebhook\(request,/);
  assert.match(route,/RESEND_WEBHOOK_SECRET/);
  // Only POST: nothing to read or list here.
  assert.doesNotMatch(route,/export (async )?function (GET|PUT|PATCH|DELETE)/);
});
