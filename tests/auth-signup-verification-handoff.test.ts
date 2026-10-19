import { installDatabaseClock } from "./helpers/database-clock.ts";
import { testRequestStore } from "./helpers/mail-requests.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type EmailVerificationRequestIntent } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { handleCsrfToken, handleSignUp } from "../lib/auth/endpoints.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import { BusinessOnboardingService } from "../lib/business/onboarding.ts";
import { createApplicationMailSender } from "../lib/email/application-mail.ts";
import { createAuthMailSender } from "../lib/email/auth-mail-sender.ts";
import { handleMailBatch, type MailServices, type QueueMessageLike } from "../lib/email/mail-consumer.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * Regression: after sign-up NO verification e-mail arrived, while "resend" on
 * /account did send one. Sign-up created the account and never gave the mail
 * queue anything, so the (working) queue, consumer and provider had nothing to
 * do. These tests drive the real endpoint and the real service with a fake
 * queue, then hand the queued message to the real consumer.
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

const ORIGIN="https://origintrophy.com";
const EMAIL="newcomer@example.org";
const PASSWORD="correct horse battery staple";
const NOW=Date.UTC(2026,9,7,12,0);
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));
const preview={APP_ENV:"production",APP_BASE_URL:"https://origin-trophy.petrko63.workers.dev",
  COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-key"};

/** A queue that records what is sent, and can be made to refuse. */
function fakeQueue() {
  const sent:EmailVerificationRequestIntent[]=[];
  let broken=false;
  return {sent,break(){broken=true;},
    scheduler:{async schedule(intent:EmailVerificationRequestIntent) {
      if(broken)throw new Error("queue unavailable");
      sent.push(JSON.parse(JSON.stringify(intent)) as EmailVerificationRequestIntent);
    }}};
}

function setup(withQueue=true) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const queue=fakeQueue();
  const clock={value:NOW};
  const context:AuthContext={db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    ...(withQueue?{verificationScheduler:queue.scheduler}:{}),
    appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,iterations:MINIMUM_ITERATIONS,now:()=>clock.value};
  installDatabaseClock(sql,context.now);
  return {sql,db,queue,context,clock};
}

async function signUp(context:AuthContext,email=EMAIL,password=PASSWORD) {
  const anonymous=await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context);
  const jar:Record<string,string>={};
  for(const value of anonymous.headers.getSetCookie()) {
    const [pair]=value.split(";");const index=pair.indexOf("=");jar[pair.slice(0,index)]=pair.slice(index+1);
  }
  const headers=new Headers({"Content-Type":"application/json",origin:ORIGIN});
  headers.set("cookie",Object.entries(jar).map(([k,v])=>`${k}=${v}`).join("; "));
  headers.set(CSRF_HEADER_NAME,jar[CSRF_COOKIE_NAME]??"");
  return handleSignUp(new Request(`${ORIGIN}/api/auth/sign-up`,
    {method:"POST",headers,body:JSON.stringify({email,password})}),context);
}

function resend() {
  const requests:{key:string;body:string}[]=[];
  const transport=(async(_url:string|URL|Request,init?:RequestInit)=>{
    requests.push({key:new Headers(init?.headers).get("Idempotency-Key")??"",body:String(init?.body)});
    return Response.json({id:`re_${requests.length}`});
  }) as typeof fetch;
  return {requests,transport};
}

function mailServices(db:Database,transport:typeof fetch):MailServices {
  return {db,accounts:new AccountService(db,MINIMUM_ITERATIONS),onboarding:new BusinessOnboardingService(db),
    protector:PROTECTOR,
    sender:createAuthMailSender(preview,{requests:testRequestStore(),transport}),
    applicationSender:createApplicationMailSender(preview,{requests:testRequestStore(),transport})};
}

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;
const snapshot=(sql:DatabaseSync)=>({
  accounts:count(sql,"SELECT COUNT(*) AS n FROM accounts"),
  tokens:count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),
  outbox:count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox"),
});

test("sign-up queues exactly one verification intent that the consumer drains into one e-mail",async()=>{
  const {sql,db,queue,context}=setup();
  try {
    const response=await signUp(context);
    assert.equal(response.status,202);
    assert.deepEqual(await response.json(),{status:"verification_pending"});
    assert.equal(queue.sent.length,1,"sign-up must hand exactly one intent to the mail queue");
    const [intent]=queue.sent;
    const account=sql.prepare("SELECT id FROM accounts WHERE email=?").get(EMAIL) as {id:string};
    assert.equal(intent.kind,"email_verification_request");
    assert.equal(intent.accountId,account.id,"the intent names the committed account");
    assert.equal(intent.requestedAt,NOW);
    // Nothing is minted on the request path: the consumer owns token and outbox.
    assert.deepEqual(snapshot(sql),{accounts:1,tokens:0,outbox:0});

    const mail=resend();
    const message:QueueMessageLike={body:queue.sent[0],attempts:1,ack(){},retry(){}};
    const result=await handleMailBatch([message],NOW+1_000,mailServices(db,mail.transport));
    assert.equal(result.prepared,1);
    assert.equal(result.drain?.delivered,1);
    assert.deepEqual(snapshot(sql),{accounts:1,tokens:1,outbox:1});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox WHERE purpose='email_verification'"),1);
    assert.deepEqual(mail.requests.map(request=>request.key),[`email_verification:${intent.requestId}`]);

    // A redelivery of the same queue message neither mints nor sends again.
    const replay=await handleMailBatch([{...message,attempts:2}],NOW+2_000,mailServices(db,mail.transport));
    assert.equal(replay.already_processed,1);
    assert.equal(mail.requests.length,1);
    assert.deepEqual(snapshot(sql),{accounts:1,tokens:1,outbox:1});

    // The mailed link really verifies the new account.
    const {text}=JSON.parse(mail.requests[0].body) as {text:string};
    const match=/token=([A-Za-z0-9_.%-]+)/.exec(text);
    assert.ok(match,"the mail carries a verification link");
    assert.deepEqual(await new AccountService(db,MINIMUM_ITERATIONS)
      .verifyEmail(decodeURIComponent(match[1]),NOW+3_000),{status:"verified"});
  } finally {sql.close();}
});

test("a duplicate sign-up is neutral to the browser, and only the address owner is mailed",async()=>{
  const {sql,queue,context}=setup();
  try {
    const first=await signUp(context);
    const duplicate=await signUp(context,EMAIL,"another passphrase here");
    assert.equal(first.status,202);
    assert.equal(duplicate.status,202);
    assert.deepEqual(await duplicate.json(),await first.json());
    assert.equal(first.headers.get("cache-control"),duplicate.headers.get("cache-control"));
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM accounts"),1);
    // No verification link for the taken (unverified) account: that could
    // hand someone else's pre-registered account to the mailbox owner. The
    // owner gets the reset mail instead, through the reset queue.
    assert.equal(queue.sent.length,1);
    const resets:unknown[]=[];
    context.resetScheduler={schedule:async(intent:unknown)=>{resets.push(intent);}} as AuthContext["resetScheduler"];
    await signUp(context,EMAIL,"yet another passphrase");
    await signUp(context,EMAIL,"and one more passphrase!");
    await signUp(context,EMAIL,"a fourth passphrase here");
    assert.equal(queue.sent.length,1,"never a verification link for the taken address");
    assert.equal(resets.length,1,"throttled: two notices a day per address, one was used above");
    assert.equal((resets[0] as {kind:string}).kind,"password_reset_request");
  } finally {sql.close();}
});

test("a queue that refuses the intent gives a distinct honest 503, never a false 202, and logs no PII",async()=>{
  const {sql,queue,context}=setup();
  const warnings:unknown[][]=[];
  const originalWarn=console.warn;
  console.warn=(...args:unknown[])=>{warnings.push(args);};
  try {
    queue.break();
    const response=await signUp(context);
    console.warn=originalWarn;
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{error:"verification_mail_deferred"});
    assert.equal(warnings.length,1);
    assert.equal(warnings[0][0],"auth.signup.verification_schedule_failed");
    assert.doesNotMatch(JSON.stringify(warnings),new RegExp(EMAIL.split("@")[0],"i"));
    assert.equal(response.headers.get("retry-after"),"300");
    assert.equal(queue.sent.length,0);
    // The account is real and can use resend after signing in; nothing was minted.
    assert.deepEqual(snapshot(sql),{accounts:1,tokens:0,outbox:0});
  } finally {console.warn=originalWarn;sql.close();}
});

test("with no mail queue configured sign-up refuses up front and creates nothing",async()=>{
  const {sql,context}=setup(false);
  try {
    const response=await signUp(context);
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{error:"delivery_unavailable"});
    assert.deepEqual(snapshot(sql),{accounts:0,tokens:0,outbox:0});
  } finally {sql.close();}
});
