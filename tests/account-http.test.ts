import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { SESSION_COOKIE_NAME } from "../lib/auth/cookies.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import {
  handleAccountDeactivate, handleAccountDeletionRequest,
  handleAccountReactivate, handleCsrfToken, handlePasswordChange, handleReadNotificationPreferences,
  handleSignIn, handleUpdateNotificationPreferences,
} from "../lib/auth/endpoints.ts";
import { DELETION_GRACE_PERIOD_MS } from "../lib/auth/lifecycle.ts";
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
const WRONG="not the right passphrase at all";
const ORIGIN="https://origintrophy.com";
const HOSTILE="https://evil.test";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));

function setup(clock={value:10_000}) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const context:AuthContext={
    db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,iterations:ITERATIONS,now:()=>clock.value,
  };
  installDatabaseClock(sql,context.now);
  return {sql,db,context,clock,accounts:new AccountService(db,ITERATIONS)};
}

async function request(path:string,options:{body?:unknown;cookies?:Record<string,string>;origin?:string|null;
  csrf?:string|null;method?:string}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json"});
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  if(options.origin!==null)headers.set("origin",options.origin??ORIGIN);
  if(options.csrf!==null)headers.set(CSRF_HEADER_NAME,options.csrf??cookies[CSRF_COOKIE_NAME]??"");
  const method=options.method??"POST";
  const body=method==="GET"||method==="HEAD"?undefined
    :(options.body===undefined?"{}":JSON.stringify(options.body));
  return new Request(`${ORIGIN}${path}`,{method,headers,body});
}

function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie())
    { const [pair]=value.split(";"); const index=pair.indexOf("=");
      jar[pair.slice(0,index)]=pair.slice(index+1); }
  return jar;
}

async function anonymousJar(context:AuthContext) {
  return setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
}

/** A real browser session: CSRF token issued, account created, signed in. */
async function authenticate(context:AuthContext,accounts:AccountService,clock:{value:number}) {
  await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
  const anonymous=await anonymousJar(context);
  const response=await handleSignIn(await request("/api/auth/sign-in",
    {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context);
  assert.equal(response.status,200);
  return {...anonymous,...setCookies(response)};
}

/**
 * Rewrites the row that requireActiveAccount reads, and nothing else, so the
 * database can hand back a combination its own CHECK would refuse to store. It
 * is the only way to reach the second lock in requireActiveAccount, which exists
 * precisely for a database holding a row it should not.
 */
function tamperedAccountRow(db:Database,overrides:Record<string,unknown>):Database {
  const MARKER="emailVerifiedAt,disabled_at AS disabledAt";
  const wrap=(statement:Statement):Statement=>({
    bind:(...values:unknown[])=>wrap(statement.bind(...values)),
    all:<T,>()=>statement.all<T>(),
    first:async <T,>()=>{
      const row=await statement.first<Record<string,unknown>>();
      return (row?{...row,...overrides}:row) as T|null;
    },
  });
  return {prepare:(query:string)=>query.includes(MARKER)?wrap(db.prepare(query)):db.prepare(query),
    batch:<T,>(statements:Statement[])=>db.batch<T>(statements)};
}

const lifecycleRow=(sql:DatabaseSync)=>sql.prepare(
  `SELECT lifecycle_state AS lifecycleState,disabled_at AS disabledAt,
   deletion_requested_at AS deletionRequestedAt FROM accounts WHERE id='account-1'`)
  .get() as {lifecycleState:string;disabledAt:number|null;deletionRequestedAt:number|null};

// 1
test("reading notification preferences needs an active session and answers with the defaults",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const anonymous=await anonymousJar(context);
    const unauthenticated=await handleReadNotificationPreferences(
      await request("/api/auth/account/notification-preferences",{method:"GET",cookies:anonymous}),context);
    assert.equal(unauthenticated.status,401);
    assert.deepEqual(await unauthenticated.json(),{error:"unauthorized"});

    const jar=await authenticate(context,accounts,clock);
    const response=await handleReadNotificationPreferences(
      await request("/api/auth/account/notification-preferences",{method:"GET",cookies:jar}),context);
    assert.equal(response.status,200);
    assert.equal(response.headers.get("Cache-Control"),"no-store, private");
    const body=await response.json() as {preferences:Record<string,string>;categories:Record<string,{optional:boolean}>};
    assert.deepEqual(body.preferences,{security:"enabled",account:"enabled",payment:"enabled",
      ranking:"enabled",support:"enabled",payout_reminders:"enabled"});
    // The registry travels with the answer, so a client never hard-codes which
    // switches it is allowed to show.
    assert.equal(body.categories.security.optional,false);
    assert.equal(body.categories.payment.optional,false);
    assert.equal(body.categories.ranking.optional,true);
    assert.equal(body.categories.payout_reminders.optional,true);
    assert.equal(Object.hasOwn(body.categories,"marketing"),false);

    assert.equal((await handleReadNotificationPreferences(
      await request("/api/auth/account/notification-preferences",{cookies:jar}),context)).status,405);
  } finally {sql.close();}
});

// 2
test("updating preferences is refused without an allowed origin and a bound CSRF token",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,clock);
    const path="/api/auth/account/notification-preferences";
    const hostile=await handleUpdateNotificationPreferences(
      await request(path,{body:{preferences:{ranking:false}},cookies:jar,origin:HOSTILE}),context);
    assert.equal(hostile.status,403);
    assert.deepEqual(await hostile.json(),{error:"csrf_origin_rejected"});

    const noToken=await handleUpdateNotificationPreferences(
      await request(path,{body:{preferences:{ranking:false}},cookies:jar,csrf:"not-a-token"}),context);
    assert.equal(noToken.status,403);
    assert.deepEqual(await noToken.json(),{error:"csrf_failed"});

    const wrongMethod=await handleUpdateNotificationPreferences(
      await request(path,{cookies:jar,method:"GET"}),context);
    assert.equal(wrongMethod.status,405);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_notification_preferences").get() as {n:number}).n,0);
  } finally {sql.close();}
});

// 3
test("an optional category can be switched off over HTTP; a mandatory one is refused by name",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,clock);
    const path="/api/auth/account/notification-preferences";
    const updated=await handleUpdateNotificationPreferences(
      await request(path,{body:{preferences:{ranking:false}},cookies:jar}),context);
    assert.equal(updated.status,200);
    assert.deepEqual(await updated.json(),{status:"updated",preferences:
      {security:"enabled",account:"enabled",payment:"enabled",ranking:"disabled",support:"enabled",
        payout_reminders:"enabled"}});

    const mandatory=await handleUpdateNotificationPreferences(
      await request(path,{body:{preferences:{security:false}},cookies:jar}),context);
    assert.equal(mandatory.status,400);
    assert.deepEqual(await mandatory.json(),{error:"category_mandatory"});

    const unknown=await handleUpdateNotificationPreferences(
      await request(path,{body:{preferences:{marketing:false}},cookies:jar}),context);
    assert.equal(unknown.status,400);
    assert.deepEqual(await unknown.json(),{error:"unknown_category"});

    const malformed=await handleUpdateNotificationPreferences(
      await request(path,{body:{preferences:"everything off"},cookies:jar}),context);
    assert.equal(malformed.status,400);
    assert.deepEqual(await malformed.json(),{error:"invalid_request"});

    // Only the one legitimate change was ever stored.
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_notification_preferences").get() as {n:number}).n,1);
  } finally {sql.close();}
});

// 4
test("deactivation needs the password, clears the cookie and locks every authenticated route",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,clock);
    const wrong=await handleAccountDeactivate(
      await request("/api/auth/account/deactivate",{body:{currentPassword:WRONG},cookies:jar}),context);
    assert.equal(wrong.status,400);
    assert.deepEqual(await wrong.json(),{error:"deactivation_failed"});
    assert.equal(lifecycleRow(sql).lifecycleState,"active");

    const response=await handleAccountDeactivate(
      await request("/api/auth/account/deactivate",{body:{currentPassword:PASSWORD},cookies:jar}),context);
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{status:"deactivated"});
    const cleared=response.headers.getSetCookie().find(value=>value.startsWith(`${SESSION_COOKIE_NAME}=`));
    assert.ok(cleared?.includes("Max-Age=0"),"the session cookie must be cleared");
    assert.ok(cleared?.includes("HttpOnly"));
    const row=lifecycleRow(sql);
    assert.equal(row.lifecycleState,"self_deactivated");
    assert.equal(row.disabledAt,clock.value);

    // The old session cookie no longer resolves, so it is worthless on a safe
    // route too.
    const stillReading=await handleReadNotificationPreferences(
      await request("/api/auth/account/notification-preferences",{method:"GET",cookies:jar}),context);
    assert.equal(stillReading.status,401);

    // The old CSRF token was bound to the session that has just been revoked, so
    // a mutation replayed with the stale jar fails the CSRF check before it ever
    // reaches authorization. That is the right order, and it is worth pinning:
    // it means a stale token cannot be used to probe account state.
    const stale=await handleAccountDeletionRequest(await request("/api/auth/account/deletion-request",
      {body:{currentPassword:PASSWORD},cookies:jar}),context);
    assert.equal(stale.status,403);
    assert.deepEqual(await stale.json(),{error:"csrf_failed"});

    // With the anonymous jar the response carries back, the CSRF check passes
    // and the request is refused for the real reason instead.
    const after={...jar,...setCookies(response)};
    const refused=await handleAccountDeletionRequest(await request("/api/auth/account/deletion-request",
      {body:{currentPassword:PASSWORD},cookies:after}),context);
    assert.equal(refused.status,401);
    assert.deepEqual(await refused.json(),{error:"unauthorized"});
    const change=await handlePasswordChange(await request("/api/auth/password/change",
      {body:{currentPassword:PASSWORD,newPassword:"an entirely different passphrase"},cookies:after}),context);
    assert.equal(change.status,401);
    const signIn=await handleSignIn(await request("/api/auth/sign-in",
      {body:{email:EMAIL,password:PASSWORD},cookies:after}),context);
    assert.equal(signIn.status,401);
  } finally {sql.close();}
});

// 5
test("reactivation is unauthenticated, restores the account and never lifts a suspension",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,clock);
    assert.equal((await handleAccountDeactivate(await request("/api/auth/account/deactivate",
      {body:{currentPassword:PASSWORD},cookies:jar}),context)).status,200);

    const anonymous=await anonymousJar(context);
    const wrong=await handleAccountReactivate(await request("/api/auth/account/reactivate",
      {body:{email:EMAIL,password:WRONG},cookies:anonymous}),context);
    assert.equal(wrong.status,401);
    assert.deepEqual(await wrong.json(),{error:"invalid_credentials"});

    const response=await handleAccountReactivate(await request("/api/auth/account/reactivate",
      {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context);
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{status:"reactivated"});
    // No session is issued by reactivation itself.
    assert.equal(response.headers.getSetCookie().length,0);
    assert.equal(lifecycleRow(sql).lifecycleState,"active");
    assert.equal((await handleSignIn(await request("/api/auth/sign-in",
      {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context)).status,200);

    // An operator suspension answers exactly the same 401, and stays put.
    sql.prepare("UPDATE accounts SET lifecycle_state='suspended',disabled_at=9999 WHERE id='account-1'").run();
    const suspended=await handleAccountReactivate(await request("/api/auth/account/reactivate",
      {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context);
    assert.equal(suspended.status,401);
    assert.deepEqual(await suspended.json(),{error:"invalid_credentials"});
    assert.equal(lifecycleRow(sql).lifecycleState,"suspended");
  } finally {sql.close();}
});

// 6
test("a deletion request blocks the account over HTTP, erases nothing, and is withdrawn by reactivating",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,clock);
    const wrong=await handleAccountDeletionRequest(await request("/api/auth/account/deletion-request",
      {body:{currentPassword:WRONG},cookies:jar}),context);
    assert.equal(wrong.status,400);
    assert.deepEqual(await wrong.json(),{error:"deletion_request_failed"});
    assert.equal(lifecycleRow(sql).lifecycleState,"active");

    const requested=await handleAccountDeletionRequest(await request("/api/auth/account/deletion-request",
      {body:{currentPassword:PASSWORD},cookies:jar}),context);
    assert.equal(requested.status,200);
    assert.deepEqual(await requested.json(),{status:"deletion_requested",deletionRequestedAt:clock.value,
      gracePeriodEndsAt:clock.value+DELETION_GRACE_PERIOD_MS,erasure:"deferred"});
    const row=lifecycleRow(sql);
    assert.equal(row.deletionRequestedAt,clock.value);
    assert.equal(row.lifecycleState,"deletion_requested");
    // Blocked immediately, exactly like a deactivation: the cookie is cleared
    // and the session it named is gone.
    assert.equal(row.disabledAt,clock.value);
    const cleared=requested.headers.getSetCookie().find(value=>value.startsWith(`${SESSION_COOKIE_NAME}=`));
    assert.ok(cleared?.includes("Max-Age=0"));
    assert.equal((await handleReadNotificationPreferences(
      await request("/api/auth/account/notification-preferences",{method:"GET",cookies:jar}),context)).status,401);
    // ...and nothing was erased.
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM accounts").get() as {n:number}).n,1);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_credentials").get() as {n:number}).n,1);

    // Withdrawal goes through reactivation, because the request revoked the
    // session an authenticated cancel route would have needed.
    const anonymous={...jar,...setCookies(requested)};
    const withdrawn=await handleAccountReactivate(await request("/api/auth/account/reactivate",
      {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context);
    assert.equal(withdrawn.status,200);
    assert.deepEqual(await withdrawn.json(),{status:"reactivated"});
    const after=lifecycleRow(sql);
    assert.equal(after.lifecycleState,"active");
    assert.equal(after.deletionRequestedAt,null);
    assert.equal((await handleSignIn(await request("/api/auth/sign-in",
      {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context)).status,200);
  } finally {sql.close();}
});

// 6b
test("a deletion request past its grace period is no longer withdrawable over HTTP",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts}=setup(clock);
  try {
    const jar=await authenticate(context,accounts,clock);
    const requested=await handleAccountDeletionRequest(await request("/api/auth/account/deletion-request",
      {body:{currentPassword:PASSWORD},cookies:jar}),context);
    assert.equal(requested.status,200);
    const anonymous={...jar,...setCookies(requested)};

    clock.value=10_000+DELETION_GRACE_PERIOD_MS;
    const tooLate=await handleAccountReactivate(await request("/api/auth/account/reactivate",
      {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context);
    assert.equal(tooLate.status,401);
    assert.deepEqual(await tooLate.json(),{error:"invalid_credentials"});
    const row=lifecycleRow(sql);
    assert.equal(row.lifecycleState,"deletion_requested");
    assert.equal(row.deletionRequestedAt,10_000);
    // Still nothing erased; only a future retention job may act from here.
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM accounts").get() as {n:number}).n,1);
  } finally {sql.close();}
});

// 7
test("a non-active lifecycle state is refused even if the account looks enabled",async()=>{
  const {sql,db,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,clock);
    // The live session still resolves - only the account row requireActiveAccount
    // reads is tampered with - so this reaches the lifecycle check and nothing else.
    const hostile:AuthContext={...context,
      db:tamperedAccountRow(db,{lifecycleState:"self_deactivated",disabledAt:null})};
    for(const state of ["self_deactivated","deletion_requested","suspended","deletion_completed"]) {
      const context2:AuthContext={...context,
        db:tamperedAccountRow(db,{lifecycleState:state,disabledAt:null})};
      const response=await handleReadNotificationPreferences(
        await request("/api/auth/account/notification-preferences",{method:"GET",cookies:jar}),context2);
      assert.equal(response.status,403,`${state} must not pass the active-account guard`);
      assert.deepEqual(await response.json(),{error:"unauthorized"});
    }
    const mutation=await handleAccountDeletionRequest(await request("/api/auth/account/deletion-request",
      {body:{currentPassword:PASSWORD},cookies:jar}),hostile);
    assert.equal(mutation.status,403);
    assert.equal(lifecycleRow(sql).deletionRequestedAt,null);

    // The same request against the untampered context still works, so the test
    // is measuring the guard and not a broken session.
    assert.equal((await handleReadNotificationPreferences(
      await request("/api/auth/account/notification-preferences",{method:"GET",cookies:jar}),context)).status,200);
  } finally {sql.close();}
});

// 8
test("the lifecycle routes are rate limited per account",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,clock);
    const statuses:number[]=[];
    for(let index=0;index<6;index++) {
      const response=await handleAccountDeactivate(
        await request("/api/auth/account/deactivate",{body:{currentPassword:WRONG},cookies:jar}),context);
      statuses.push(response.status);
      if(response.status===429)assert.ok(Number(response.headers.get("Retry-After"))>0);
    }
    assert.deepEqual(statuses,[400,400,400,400,400,429]);
    // The limit refuses before the password is even looked at, so it cannot be
    // used to keep guessing.
    assert.equal(lifecycleRow(sql).lifecycleState,"active");
  } finally {sql.close();}
});
