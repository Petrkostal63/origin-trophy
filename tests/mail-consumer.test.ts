import {installDatabaseClock} from './helpers/database-clock.ts';
import { testRequestStore } from "./helpers/mail-requests.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector, type SecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { BusinessOnboardingService } from "../lib/business/onboarding.ts";
import { createApplicationMailSender } from "../lib/email/application-mail.ts";
import { createAuthMailSender } from "../lib/email/auth-mail-sender.ts";
import {
  DELIVERY_RETRY_DELAYS_MS, MAX_DELIVERY_ATTEMPTS, drainAuthMail, handleMailBatch, prepareIntent, retryDelaySeconds,
  type MailServices, type QueueMessageLike,
} from "../lib/email/mail-consumer.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The mail queue consumer (P0.4 slice 3) on a migrated database, with a Resend
 * stand-in. What is pinned: an intent is prepared by the reviewed method for its
 * kind, once, however often the queue delivers it; every settled intent is
 * acknowledged and only a failed preparation is retried, with a growing delay;
 * a failed delivery waits out its delay and is then retried byte for byte under
 * the same key; after MAX_DELIVERY_ATTEMPTS failures a row is parked and never
 * offered to the provider again; and a failing drain never undoes the
 * acknowledgements.
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  // Default synthetic fixture epoch; explicit race clocks override this, and native expiry tests install no override.
  installDatabaseClock(sql,()=>1_000);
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

const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const EMAIL="founder@example.org";
const PASSWORD="correct horse battery staple";
const NOW=Date.UTC(2026,8,24,12,0);
const preview={APP_ENV:"production",APP_BASE_URL:"https://origin-trophy.petrko63.workers.dev",
  COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-key"};

/** A queue message as the consumer sees it, recording what was done with it. */
function queued(body:unknown,attempts=1) {
  const seen={acked:0,retries:[] as (number|undefined)[]};
  const message:QueueMessageLike={body,attempts,
    ack() { seen.acked++; },
    retry(options) { seen.retries.push(options?.delaySeconds); }};
  return {message,seen};
}

/** A Resend stand-in answering with the given statuses in turn (then 200), recording every request. */
function resend(statuses:number[]=[]) {
  const requests:{key:string;body:string}[]=[];
  const transport=(async(_url:string|URL|Request,init?:RequestInit)=>{
    requests.push({key:new Headers(init?.headers).get("Idempotency-Key")??"",body:String(init?.body)});
    const status=statuses.shift()??200;
    return status===200?Response.json({id:`re_${requests.length}`}):new Response("no",{status});
  }) as typeof fetch;
  return {requests,transport};
}

function services(db:Database,transport:typeof fetch,protector:SecretProtector=PROTECTOR):MailServices {
  return {db,accounts:new AccountService(db,MINIMUM_ITERATIONS),onboarding:new BusinessOnboardingService(db),protector,
    sender:createAuthMailSender(preview,{requests:testRequestStore(),transport}),
    applicationSender:createApplicationMailSender(preview,{requests:testRequestStore(),transport})};
}

const reset=(requestId:string,requestedAt=NOW-1_000)=>({kind:"password_reset_request",requestId,email:EMAIL,requestedAt});
const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;

async function withAccount(run:(sql:DatabaseSync,db:Database,accounts:AccountService)=>Promise<void>) {
  const sql=migratedDatabase();
  try {
    const db=adapter(sql);
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    await run(sql,db,accounts);
  } finally { sql.close(); }
}

test("a queued reset is prepared once, however often it is delivered, and its mailed link works",()=>withAccount(
  async(sql,db,accounts)=>{
    const mail=resend();
    const first=queued(reset("reset-request-000001"));
    const result=await handleMailBatch([first.message],NOW,services(db,mail.transport));
    assert.deepEqual(result,{prepared:1,already_processed:0,discarded:0,unknown_kind:0,retried:0,
      drain:{delivered:1,failed:0,expired:0,cancelled:0,parked:0},
      applicationDrain:{projected:0,delivered:0,failed:0,cancelled:0,parked:0}});
    assert.deepEqual(first.seen,{acked:1,retries:[]});
    assert.deepEqual(mail.requests.map(request=>request.key),["password_reset:reset-request-000001"]);

    // At-least-once delivery: the same intent again is recognised by its
    // request id. No second token, outbox row or mail.
    const again=queued(reset("reset-request-000001"),2);
    const replay=await handleMailBatch([again.message],NOW+5_000,services(db,mail.transport));
    assert.equal(replay.already_processed,1);
    assert.deepEqual(again.seen,{acked:1,retries:[]});
    assert.equal(mail.requests.length,1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'"),1);

    const {text}=JSON.parse(mail.requests[0].body) as {text:string};
    const token=decodeURIComponent(/\/reset-password\?token=([A-Za-z0-9_.%-]+)/.exec(text)![1]);
    assert.deepEqual(await accounts.completePasswordReset(token,"an entirely different passphrase",NOW+10_000),
      {status:"reset"});
  }));

test("every intent in a batch is settled and acknowledged: prepared, discarded or of an unknown kind",()=>withAccount(
  async(sql,db)=>{
    const mail=resend();
    const batch=[
      queued(reset("reset-request-000002")),
      queued({kind:"email_verification_request",requestId:"verify-request-00001",accountId:"account-1",
        requestedAt:NOW-1_000}),
      // Discarded by the reviewed methods: a malformed request id, and an
      // intent the queue held for longer than fifteen minutes.
      queued({kind:"password_reset_request",requestId:"bad id!",email:EMAIL,requestedAt:NOW}),
      queued(reset("reset-request-000003",NOW-16*60_000)),
      // Nothing any retry could fix.
      queued({kind:"something_else",requestId:"reset-request-000004"}),
      queued("a string"),
      queued(null),
    ];
    const result=await handleMailBatch(batch.map(entry=>entry.message),NOW,services(db,mail.transport));
    assert.deepEqual({...result,drain:undefined,applicationDrain:undefined},
      {prepared:2,already_processed:0,discarded:2,unknown_kind:3,retried:0,drain:undefined,
        applicationDrain:undefined});
    for(const entry of batch)assert.deepEqual(entry.seen,{acked:1,retries:[]});
    assert.deepEqual(mail.requests.map(request=>request.key).sort(),
      ["email_verification:verify-request-00001","password_reset:reset-request-000002"]);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox WHERE state='delivered'"),2);
  }));

test("a preparation that fails is retried with a growing delay and never acknowledged",()=>withAccount(
  async(sql,db)=>{
    // A transient failure inside the reviewed method: sealing the link throws.
    const sealing:SecretProtector={keyId:"test-key-1",version:PROTECTOR.version,
      async seal() { throw new Error("key store unavailable"); },
      async open() { return null; }};
    const mail=resend();
    const delays:(number|undefined)[]=[];
    for(const attempts of [1,2,3,4,5]) {
      const entry=queued(reset("reset-request-000005"),attempts);
      const result=await handleMailBatch([entry.message],NOW,services(db,mail.transport,sealing));
      assert.equal(result.retried,1);
      assert.equal(entry.seen.acked,0);
      delays.push(...entry.seen.retries);
    }
    assert.deepEqual(delays,[30,60,120,240,240]);
    for(const odd of [0,-1,Number.NaN,1.5])assert.equal(retryDelaySeconds(odd),30);
    // The failed batch left nothing half-written.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),0);
    assert.equal(mail.requests.length,0);
  }));

test("a throttled mail waits out its delay, then goes again byte for byte under the same key",()=>withAccount(
  async(sql,db)=>{
    const mail=resend([429]);
    const first=await handleMailBatch([queued(reset("reset-request-000006")).message],NOW,
      services(db,mail.transport));
    assert.deepEqual(first.drain,{delivered:0,failed:1,expired:0,cancelled:0,parked:0});
    // Inside the first delay, a drain leaves it alone.
    const early=await drainAuthMail(NOW+DELIVERY_RETRY_DELAYS_MS[0]-1,services(db,mail.transport));
    assert.deepEqual(early,{delivered:0,failed:0,expired:0,cancelled:0,parked:0});
    assert.equal(mail.requests.length,1);
    // Once it has passed, the same request goes again.
    const due=await drainAuthMail(NOW+DELIVERY_RETRY_DELAYS_MS[0],services(db,mail.transport));
    assert.equal(due.delivered,1);
    assert.equal(mail.requests.length,2);
    assert.deepEqual(mail.requests[1],mail.requests[0]);
    const row=sql.prepare("SELECT state,attempts FROM auth_mail_outbox").get() as {state:string;attempts:number};
    assert.deepEqual({...row},{state:"delivered",attempts:1});
  }));

test("a mail that keeps failing is parked after the last attempt and never offered again",()=>withAccount(
  async(sql,db)=>{
    const mail=resend(Array(20).fill(500));
    let now=NOW;
    await handleMailBatch([queued(reset("reset-request-000007")).message],now,services(db,mail.transport));
    for(let attempts=1;attempts<MAX_DELIVERY_ATTEMPTS;attempts++) {
      now+=DELIVERY_RETRY_DELAYS_MS[Math.min(attempts,DELIVERY_RETRY_DELAYS_MS.length)-1];
      const pass=await drainAuthMail(now,services(db,mail.transport));
      assert.deepEqual(pass,{delivered:0,failed:1,expired:0,cancelled:0,parked:0},`attempt ${attempts+1}`);
    }
    assert.equal(mail.requests.length,MAX_DELIVERY_ATTEMPTS);
    // All eight attempts fit inside the one-hour life of the reset link.
    assert.ok(now-NOW<60*60*1000,`${now-NOW} ms`);
    const parked=await drainAuthMail(now+1,services(db,mail.transport));
    assert.deepEqual(parked,{delivered:0,failed:0,expired:0,cancelled:0,parked:1});
    const later=await drainAuthMail(now+DELIVERY_RETRY_DELAYS_MS.at(-1)!,services(db,mail.transport));
    assert.deepEqual(later,{delivered:0,failed:0,expired:0,cancelled:0,parked:0});
    assert.equal(mail.requests.length,MAX_DELIVERY_ATTEMPTS);
    const row=sql.prepare("SELECT state,attempts FROM auth_mail_outbox").get() as {state:string;attempts:number};
    assert.deepEqual({...row},{state:"failed",attempts:MAX_DELIVERY_ATTEMPTS});
  }));

test("the retry delays must be whole, non-negative milliseconds",()=>withAccount(async(_sql,db)=>{
  const accounts=new AccountService(db,MINIMUM_ITERATIONS);
  const sender=createAuthMailSender(preview,{requests:testRequestStore(),transport:resend().transport});
  for(const retryDelaysMs of [[-1],[1.5],[Number.NaN]])
    await assert.rejects(accounts.deliverPendingAuthMail(NOW,PROTECTOR,sender,25,{retryDelaysMs}),/retryDelaysMs/);
  await assert.rejects(accounts.failExhaustedAuthMail(NOW,0),/maxAttempts/);
}));

test("each kind goes to its own reviewed method, and a failing drain never undoes the acknowledgements",async()=>{
  const calls:string[]=[];
  let drains=0;
  // Both drains fail here: the account one in its own method, the application
  // one because its database is unusable.
  const unusable:Database={prepare() { throw new Error("database unavailable"); },
    async batch() { throw new Error("database unavailable"); }};
  const spy:MailServices={
    db:unusable,
    accounts:{
      async preparePasswordResetFulfilment() { calls.push("reset"); return {status:"prepared" as const}; },
      async prepareEmailVerificationFulfilment() { calls.push("verification"); return {status:"discarded" as const}; },
      async deliverPendingAuthMail() { drains++; throw new Error("database unavailable"); },
      async failExhaustedAuthMail() { return 0; },
      async cancelSuppressedAuthMail() { return 0; },
    },
    onboarding:{
      async prepareWorkEmailVerificationFulfilment() { calls.push("work email"); return {status:"already_processed" as const}; },
    },
    protector:PROTECTOR,
    sender:{async send() { throw new Error("not reached"); }},
    applicationSender:{async send() { throw new Error("not reached"); }},
  };
  assert.equal(await prepareIntent({kind:"password_reset_request"},NOW,spy),"prepared");
  assert.equal(await prepareIntent({kind:"email_verification_request"},NOW,spy),"discarded");
  assert.equal(await prepareIntent({kind:"work_email_verification_request"},NOW,spy),"already_processed");
  assert.equal(await prepareIntent({kind:"password_reset_request "},NOW,spy),"unknown_kind");
  assert.deepEqual(calls,["reset","verification","work email"]);

  const entry=queued({kind:"work_email_verification_request"});
  const result=await handleMailBatch([entry.message],NOW,spy);
  assert.equal(drains,1);
  assert.equal(result.drain,null);
  assert.equal(result.applicationDrain,null);
  assert.deepEqual(entry.seen,{acked:1,retries:[]});
});
