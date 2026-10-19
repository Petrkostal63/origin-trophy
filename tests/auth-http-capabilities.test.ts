import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type EmailVerificationRequestIntent, type PasswordResetRequestIntent, type ResetRequestScheduler } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { AuthorizationService } from "../lib/auth/guards.ts";
import { SESSION_COOKIE_NAME } from "../lib/auth/cookies.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import {
  handleCsrfToken, handlePasswordResetRequest, handleRequestEmailVerification,
  handleSignIn, handleSignOut, handleSignUp,
} from "../lib/auth/endpoints.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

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

const ITERATIONS=MINIMUM_ITERATIONS;
const EMAIL="founder@example.test";
const PASSWORD="correct horse battery staple";
const ORIGIN="https://origintrophy.com";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

/** Idempotent fake provider, keyed by deliveryKey. */
function fakeProvider() {
  const delivered:{deliveryKey:string;email:string;token:string}[]=[];
  const accepted=new Map<string,string>();
  return {delivered,sender:{async send(message:{deliveryKey:string;email:string;token:string}) {
    const already=accepted.get(message.deliveryKey);
    if(already)return {providerMessageId:already};
    const providerMessageId=`msg-${accepted.size+1}`;
    accepted.set(message.deliveryKey,providerMessageId);
    delivered.push({...message});
    return {providerMessageId};
  }}};
}

/** Prepares a queued verification and drains the resulting outbox row. */
async function fulfilVerification(accounts:AccountService,intent:EmailVerificationRequestIntent,now:number) {
  const provider=fakeProvider();
  const prepared=await accounts.prepareEmailVerificationFulfilment(intent,now,PROTECTOR);
  await accounts.deliverPendingAuthMail(now,PROTECTOR,provider.sender);
  return {prepared,delivered:provider.delivered};
}

function setup(clock={value:10_000}) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const scheduled:PasswordResetRequestIntent[]=[];
  const scheduler:ResetRequestScheduler={schedule:async intent=>{scheduled.push(intent);}};
  const verificationScheduled:EmailVerificationRequestIntent[]=[];
  const verificationDelivered:{email:string;token:string}[]=[];
  const context:AuthContext={
    db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    resetScheduler:scheduler,
    verificationScheduler:{schedule:async intent=>{verificationScheduled.push(intent);}},
    appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,iterations:ITERATIONS,now:()=>clock.value,
  };
  installDatabaseClock(sql,context.now);
  return {sql,db,context,clock,scheduled,verificationScheduled,verificationDelivered,
    accounts:new AccountService(db,ITERATIONS)};
}

async function post(path:string,options:{body?:unknown;cookies?:Record<string,string>;
  headers?:Record<string,string>}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json","origin":ORIGIN,...options.headers});
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  headers.set(CSRF_HEADER_NAME,cookies[CSRF_COOKIE_NAME]??"");
  return new Request(`${ORIGIN}${path}`,{method:"POST",headers,
    body:options.body===undefined?"{}":JSON.stringify(options.body)});
}

function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie())
    { const [pair]=value.split(";"); const index=pair.indexOf("=");
      jar[pair.slice(0,index)]=pair.slice(index+1); }
  return jar;
}

async function authenticate(context:AuthContext,accounts:AccountService,clock:{value:number}) {
  await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
  const response=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context);
  assert.equal(response.status,200);
  return {...anonymous,...setCookies(response)};
}

// ---------------------------------------------------------------------------
// Finding 1: the CSRF binding must come from the validated session.
// ---------------------------------------------------------------------------

/** Leaves the browser holding a session cookie that no longer resolves. */
async function staleSession(kind:"expired"|"revoked"|"malformed") {
  const clock={value:10_000};
  const harness=setup(clock);
  const cookies=await authenticate(harness.context,harness.accounts,clock);
  const sessionValue=cookies[SESSION_COOKIE_NAME];
  const id=sessionValue.split(".")[0];
  if(kind==="revoked")harness.sql.prepare(
    "UPDATE auth_sessions SET revoked_at=?,revoked_reason='signed_out' WHERE id=?").run(clock.value,id);
  if(kind==="expired")clock.value=Number((harness.sql.prepare(
    "SELECT expires_at AS e FROM auth_sessions WHERE id=?").get(id) as {e:number}).e)+1;
  return {...harness,stale:kind==="malformed"?"not-a-real-session":sessionValue};
}

// The deadlock this closes: /csrf resolved the session properly and returned an
// anonymous-bound token, while the mutation bound verification to the raw cookie
// id. The two never agreed, so a stale cookie locked someone out of signing in
// again until they cleared it by hand.
for(const kind of ["expired","revoked","malformed"] as const) {
  test(`a ${kind} session cookie still allows anonymous sign-in and reset`,async()=>{
    const {sql,context,clock,stale}=await staleSession(kind);
    try {
      const issued=await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`,
        {headers:{cookie:`${SESSION_COOKIE_NAME}=${stale}`}}),context);
      const token=setCookies(issued)[CSRF_COOKIE_NAME];
      assert.ok(token,"a usable token must still be issued");

      const cookies={[SESSION_COOKIE_NAME]:stale,[CSRF_COOKIE_NAME]:token};
      assert.equal((await handleSignIn(await post("/api/auth/sign-in",
        {body:{email:EMAIL,password:PASSWORD},cookies}),context)).status,200,
        `sign-in must succeed despite the ${kind} cookie`);
      assert.equal((await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
        {body:{email:EMAIL},cookies,headers:{"cf-connecting-ip":"203.0.113.40"}}),context)).status,202,
        `password reset must proceed despite the ${kind} cookie`);

      // The dead cookie still authenticates nobody.
      assert.equal(await new AuthorizationService(context.db).optionalSession(
        new Request(ORIGIN,{headers:{cookie:`${SESSION_COOKIE_NAME}=${stale}`}}),clock.value),null);
      assert.equal((await handleRequestEmailVerification(
        await post("/api/auth/request-verification",{cookies}),context)).status,401,
        "a stale cookie must not authenticate a protected action");
    } finally {sql.close();}
  });
}

test("a session store failure fails closed rather than downgrading the binding",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const cookies=await authenticate(context,accounts,clock);
    const broken={...context,db:{prepare:()=>{throw new Error("session store unavailable");},
      batch:async()=>{throw new Error("session store unavailable");}}} as unknown as AuthContext;
    const response=await handleSignOut(await post("/api/auth/sign-out",{cookies}),broken);
    assert.equal(response.status,503,"a resolution failure must not silently become anonymous");
    assert.equal(response.headers.get("retry-after"),"30");
  } finally {sql.close();}
});

// ---------------------------------------------------------------------------
// Finding 2: a route must not claim success it cannot deliver.
// ---------------------------------------------------------------------------

test("password reset refuses when no durable scheduler is configured",async()=>{
  const {sql,context,clock,accounts,scheduled}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
    const jar=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const unconfigured={...context,resetScheduler:undefined};

    const known=await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
      {body:{email:EMAIL},cookies:jar,headers:{"cf-connecting-ip":"203.0.113.50"}}),unconfigured);
    const unknown=await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
      {body:{email:"nobody@example.test"},cookies:jar,headers:{"cf-connecting-ip":"203.0.113.51"}}),unconfigured);

    assert.equal(known.status,503,"an unconfigured reset route must not claim success");
    assert.equal(unknown.status,503);
    // The refusal is a static server fact, so it still reveals nothing.
    assert.deepEqual(await known.json(),await unknown.json());
    assert.equal(known.headers.get("retry-after"),unknown.headers.get("retry-after"));
    assert.equal(scheduled.length,0,"nothing may be scheduled");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens").get()?.n,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_mail_outbox").get()?.n,0);
  } finally {sql.close();}
});

test("verification resend refuses, and mints nothing, when delivery is unconfigured",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const cookies=await authenticate(context,accounts,clock);
    const unconfigured={...context,verificationScheduler:undefined};
    const response=await handleRequestEmailVerification(
      await post("/api/auth/request-verification",{cookies}),unconfigured);

    assert.equal(response.status,503,"an unconfigured verification route must not claim success");
    assert.equal(sql.prepare(
      "SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='email_verification'").get()?.n,0,
      "no orphan verification token may be left behind");
    assert.equal(sql.prepare(
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='account.email_verification_requested'").get()?.n,0,
      "no verification-request audit row may be written");
  } finally {sql.close();}
});

test("the configured transports still work and hand off exactly once",async()=>{
  const {sql,context,clock,accounts,scheduled,verificationScheduled}=setup();
  try {
    const cookies=await authenticate(context,accounts,clock);
    assert.equal((await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
      {body:{email:EMAIL},cookies,headers:{"cf-connecting-ip":"203.0.113.60"}}),context)).status,202);
    assert.equal(scheduled.length,1,"exactly one intent must be scheduled");
    assert.equal(scheduled[0].kind,"password_reset_request");

    assert.equal((await handleRequestEmailVerification(
      await post("/api/auth/request-verification",{cookies}),context)).status,202);
    assert.equal(verificationScheduled.length,1,"exactly one verification intent must be scheduled");
    assert.equal(verificationScheduled[0].kind,"email_verification_request");
    assert.equal(verificationScheduled[0].accountId,"account-1");
    // Nothing durable until the worker runs, and then the link is the real one.
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='email_verification'").get()?.n,0);
    const {prepared,delivered}=await fulfilVerification(accounts,verificationScheduled[0],clock.value);
    assert.deepEqual(prepared,{status:"prepared"});
    assert.equal(delivered.length,1);
    assert.equal(delivered[0].email,EMAIL);
    assert.deepEqual(await accounts.verifyEmail(delivered[0].token,clock.value),{status:"verified"});
    assert.equal(sql.prepare("SELECT email_verified_at AS v FROM accounts WHERE id='account-1'").get()?.v,clock.value);
    assert.equal(sql.prepare("SELECT work_email_verified_at AS w FROM accounts WHERE id='account-1'").get()?.w,null,
      "generic verification must still not grant company-domain standing");
  } finally {sql.close();}
});

test("sign-in and sign-out need no mail or envelope capability at all; sign-up needs the queue",async()=>{
  const {sql,context,clock}=setup();
  try {
    // Exactly the dependencies ordinary auth uses: no scheduler, no mail sink,
    // and no reset envelope key anywhere in the type.
    const minimal:AuthContext={db:context.db,csrf:context.csrf,limiter:context.limiter,
      appOrigin:context.appOrigin,secureCookies:true,checkoutMode:"test" as const,iterations:ITERATIONS,now:()=>clock.value};
    const jar=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),minimal));
    // Sign-up hands the first verification mail to the queue, so without one it
    // answers 503 and creates nothing instead of promising mail.
    assert.equal((await handleSignUp(await post("/api/auth/sign-up",
      {body:{email:EMAIL,password:PASSWORD},cookies:jar}),minimal)).status,503);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,0);
    await new AccountService(minimal.db,ITERATIONS).signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
    const signIn=await handleSignIn(await post("/api/auth/sign-in",
      {body:{email:EMAIL,password:PASSWORD},cookies:jar}),minimal);
    assert.equal(signIn.status,200,"sign-in must not depend on a mail path");
    const cookies={...jar,...setCookies(signIn)};
    assert.equal((await handleSignOut(await post("/api/auth/sign-out",{cookies}),minimal)).status,200);
    assert.notEqual(sql.prepare("SELECT revoked_at AS r FROM auth_sessions").get()?.r,null,
      "sign-out must still revoke server-side state");
  } finally {sql.close();}
});

// ---------------------------------------------------------------------------
// Review round 3: a configured queue that fails must not produce a false 202.
// ---------------------------------------------------------------------------

/** A scheduler that is configured and present, but rejects when used. */
function failingScheduler() {
  const attempts:PasswordResetRequestIntent[]=[];
  const scheduler:ResetRequestScheduler={schedule:async intent=>{
    attempts.push(intent);
    throw new Error("queue unavailable");
  }};
  return {attempts,scheduler};
}

test("a configured scheduler that rejects produces a uniform 503, not a false 202",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
    const jar=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const failing=failingScheduler();
    const broken={...context,resetScheduler:failing.scheduler};

    const rejections:unknown[]=[];
    const onRejection=(reason:unknown)=>rejections.push(reason);
    process.on("unhandledRejection",onRejection);
    let known:Response,unknown:Response;
    try {
      known=await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
        {body:{email:EMAIL},cookies:jar,headers:{"cf-connecting-ip":"203.0.113.70"}}),broken);
      unknown=await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
        {body:{email:"nobody@example.test"},cookies:jar,headers:{"cf-connecting-ip":"203.0.113.71"}}),broken);
      await new Promise(resolve=>setImmediate(resolve));
      assert.deepEqual(rejections,[],"a scheduler rejection must not escape as an unhandled rejection");
    } finally { process.off("unhandledRejection",onRejection); }

    assert.equal(known.status,503,"a failed enqueue must not be reported as accepted");
    assert.equal(unknown.status,503);
    // Identical for a known and an unknown address.
    const knownBody=await known.text(),unknownBody=await unknown.text();
    assert.equal(knownBody,unknownBody);
    assert.equal(known.headers.get("retry-after"),unknown.headers.get("retry-after"));
    assert.equal(known.headers.get("cache-control"),"no-store, private");
    // The refusal is a bare generic code: nothing about the queue, the provider,
    // the address or the account.
    assert.deepEqual(JSON.parse(knownBody),{error:"delivery_unavailable"});
    for(const leak of ["queue",EMAIL,"account-1","unavailable_reason"])
      assert.ok(!knownBody.toLowerCase().includes(leak.toLowerCase()),
        `the refusal must not mention ${leak}`);

    // Nothing durable was written, and the request path did no account work.
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'").get()?.n,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_mail_outbox").get()?.n,0);
    assert.equal(sql.prepare(
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_reset_requested'").get()?.n,0);
    // The attempt happened; it simply did not succeed.
    assert.equal(failing.attempts.length,2,"both requests must have attempted to enqueue");
  } finally {sql.close();}
});

test("a working scheduler still returns 202 and enqueues exactly once per request",async()=>{
  const {sql,context,clock,accounts,scheduled}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
    const jar=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    for(const [index,address] of [EMAIL,"nobody@example.test"].entries()) {
      const response=await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
        {body:{email:address},cookies:jar,headers:{"cf-connecting-ip":`203.0.113.8${index}`}}),context);
      assert.equal(response.status,202);
      assert.deepEqual(await response.json(),{status:"reset_requested"});
    }
    assert.equal(scheduled.length,2,"exactly one intent per request, no more and no fewer");
    assert.equal(new Set(scheduled.map(intent=>intent.requestId)).size,2,"each request gets its own id");
  } finally {sql.close();}
});

test("the service reports a scheduling failure as a status rather than an exception",async()=>{
  const {sql,accounts,clock}=setup();
  try {
    const failing=failingScheduler();
    // No exception to inspect, and no account work behind the decision.
    assert.deepEqual(await accounts.requestPasswordReset(EMAIL,clock.value,failing.scheduler),
      {status:"delivery_unavailable"});
    assert.deepEqual(await accounts.requestPasswordReset("nobody@example.test",clock.value,failing.scheduler),
      {status:"delivery_unavailable"});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens").get()?.n,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events").get()?.n,0);
  } finally {sql.close();}
});

test("GET /csrf turns a session-store failure into a controlled 503",async()=>{
  const {sql,context}=setup();
  try {
    const broken={...context,db:{prepare:()=>{throw new Error("session store unavailable");},
      batch:async()=>{throw new Error("session store unavailable");}}} as unknown as AuthContext;
    const response=await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`,
      {headers:{cookie:`${SESSION_COOKIE_NAME}=some.session`}}),broken);
    assert.equal(response.status,503,"the exception must not escape the handler");
    assert.deepEqual(await response.json(),{error:"session_unavailable"});
    assert.equal(response.headers.get("cache-control"),"no-store, private");
    assert.equal(response.headers.get("retry-after"),"30");
    assert.equal(response.headers.getSetCookie().length,0,"no token may be issued when the binding is unknown");
  } finally {sql.close();}
});

// ---------------------------------------------------------------------------
// Review round 4: verification must not mint an undeliverable credential.
// ---------------------------------------------------------------------------

const verificationTokens=(sql:DatabaseSync)=>Number((sql.prepare(
  "SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='email_verification'").get() as {n:number}).n);
const outboxRows=(sql:DatabaseSync)=>Number((sql.prepare(
  "SELECT COUNT(*) AS n FROM auth_mail_outbox").get() as {n:number}).n);
const verificationAudits=(sql:DatabaseSync)=>Number((sql.prepare(
  "SELECT COUNT(*) AS n FROM audit_events WHERE action='account.email_verification_requested'").get() as {n:number}).n);

test("a rejecting verification scheduler returns 503 and mints nothing",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const cookies=await authenticate(context,accounts,clock);
    const attempts:EmailVerificationRequestIntent[]=[];
    const failing={...context,verificationScheduler:{schedule:async (intent:EmailVerificationRequestIntent)=>{
      attempts.push(intent);
      throw new Error("verification queue unavailable");
    }}};

    const rejections:unknown[]=[];
    const onRejection=(reason:unknown)=>rejections.push(reason);
    process.on("unhandledRejection",onRejection);
    let response:Response;
    try {
      response=await handleRequestEmailVerification(
        await post("/api/auth/request-verification",{cookies}),failing);
      await new Promise(resolve=>setImmediate(resolve));
      assert.deepEqual(rejections,[],"a scheduler rejection must not escape unhandled");
    } finally { process.off("unhandledRejection",onRejection); }

    assert.equal(response.status,503,"a failed enqueue must not be reported as accepted");
    assert.deepEqual(await response.json(),{error:"delivery_unavailable"});
    assert.equal(attempts.length,1,"the enqueue must have been attempted");
    assert.equal(verificationTokens(sql),0,"no live undeliverable credential may exist");
    assert.equal(verificationAudits(sql),0,"no misleading verification-request audit may exist");
  } finally {sql.close();}
});

test("an unconfigured verification scheduler returns 503 and mints nothing",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const cookies=await authenticate(context,accounts,clock);
    const response=await handleRequestEmailVerification(
      await post("/api/auth/request-verification",{cookies}),{...context,verificationScheduler:undefined});
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{error:"delivery_unavailable"});
    assert.equal(verificationTokens(sql),0);
    assert.equal(verificationAudits(sql),0);
  } finally {sql.close();}
});

test("verification fulfilment mints only for an enabled, still-unverified account",async()=>{
  const {sql,context,clock,accounts,verificationScheduled}=setup();
  try {
    const cookies=await authenticate(context,accounts,clock);
    assert.equal((await handleRequestEmailVerification(
      await post("/api/auth/request-verification",{cookies}),context)).status,202);
    const intent=verificationScheduled[0];

    // Disabled between the queue accepting the request and the worker running it.
    sql.prepare("UPDATE accounts SET disabled_at=? WHERE id='account-1'").run(clock.value);
    assert.deepEqual((await fulfilVerification(accounts,intent,clock.value)).prepared,{status:"discarded"});
    assert.equal(verificationTokens(sql),0,"a disabled account must produce nothing");
    assert.equal(verificationAudits(sql),0);
    assert.equal(outboxRows(sql),0,"and no outbox row");

    // Already verified by some other route before the worker ran.
    sql.prepare("UPDATE accounts SET disabled_at=NULL,email_verified_at=? WHERE id='account-1'").run(clock.value);
    assert.deepEqual((await fulfilVerification(accounts,intent,clock.value)).prepared,{status:"discarded"});
    assert.equal(verificationTokens(sql),0,"an already-verified account must produce nothing");
    assert.equal(verificationAudits(sql),0);
    assert.equal(outboxRows(sql),0,"and no outbox row");

    // Enabled and unverified: now it mints, once.
    sql.prepare("UPDATE accounts SET email_verified_at=NULL WHERE id='account-1'").run();
    const {prepared,delivered}=await fulfilVerification(accounts,intent,clock.value);
    assert.deepEqual(prepared,{status:"prepared"});
    assert.equal(verificationTokens(sql),1);
    assert.equal(verificationAudits(sql),1);
    assert.equal(outboxRows(sql),1);
    assert.equal(delivered.length,1);

    // Generic verification still never touches the Business work-email flag.
    assert.deepEqual(await accounts.verifyEmail(delivered[0].token,clock.value),{status:"verified"});
    assert.equal(sql.prepare("SELECT work_email_verified_at AS w FROM accounts WHERE id='account-1'").get()?.w,null);
  } finally {sql.close();}
});

test("replaying a verification request id is idempotent, and distinct ids are independent",async()=>{
  const {sql,context,clock,accounts,verificationScheduled}=setup();
  try {
    const cookies=await authenticate(context,accounts,clock);
    for(const _ of [0,1])
      assert.equal((await handleRequestEmailVerification(
        await post("/api/auth/request-verification",{cookies}),context)).status,202);
    assert.equal(verificationScheduled.length,2,"each request schedules its own intent");
    assert.notEqual(verificationScheduled[0].requestId,verificationScheduled[1].requestId);

    const provider=fakeProvider();
    assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(
      verificationScheduled[0],clock.value,PROTECTOR),{status:"prepared"});
    // At-least-once redelivery of the SAME id must not mint a second credential.
    for(const _ of [0,1])
      assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(
        verificationScheduled[0],clock.value,PROTECTOR),{status:"already_processed"});
    await accounts.deliverPendingAuthMail(clock.value,PROTECTOR,provider.sender);
    // Draining twice must not resend a delivered row either.
    await accounts.deliverPendingAuthMail(clock.value,PROTECTOR,provider.sender);
    assert.equal(verificationTokens(sql),1,"a replay must not mint a second token");
    assert.equal(verificationAudits(sql),1,"a replay must not write a second audit row");
    assert.equal(outboxRows(sql),1,"a replay must not create a second logical message");
    assert.equal(provider.delivered.length,1,"a replay must not hand off a second mail");

    // A genuinely distinct request is still its own verification.
    assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(
      verificationScheduled[1],clock.value,PROTECTOR),{status:"prepared"});
    await accounts.deliverPendingAuthMail(clock.value,PROTECTOR,provider.sender);
    assert.equal(verificationTokens(sql),2);
    assert.equal(provider.delivered.length,2);
    assert.notEqual(provider.delivered[0].token,provider.delivered[1].token);
  } finally {sql.close();}
});
