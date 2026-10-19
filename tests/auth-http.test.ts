import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type EmailVerificationRequestIntent, type PasswordResetRequestIntent, type ResetRequestScheduler } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter, UNTRUSTED_CLIENT_IDENTITY, trustedClientIdentity } from "../lib/auth/rate-limit.ts";
import { AuthorizationService, AuthorizationError } from "../lib/auth/guards.ts";
import { SESSION_COOKIE_NAME } from "../lib/auth/cookies.ts";
import { SessionService } from "../lib/auth/session.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import {
  handleCsrfToken, handlePasswordChange, handlePasswordResetComplete, handlePasswordResetRequest,
  handleRequestEmailVerification, handleSignIn, handleSignOut, handleSignUp, handleVerifyEmail,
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
const NEW_PASSWORD="an entirely different passphrase";
const ORIGIN="https://origintrophy.com";
const HOSTILE="https://evil.test";

const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));

function scheduling() {
  const scheduled:PasswordResetRequestIntent[]=[];
  const scheduler:ResetRequestScheduler={schedule:async intent=>{scheduled.push(intent);}};
  return {scheduled,scheduler};
}

function setup(clock={value:10_000}) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const {scheduled,scheduler}=scheduling();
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

/** Builds a request the way a browser would, with cookies and CSRF header. */
async function post(path:string,options:{body?:unknown;cookies?:Record<string,string>;origin?:string|null;
  csrf?:string|null;headers?:Record<string,string>;method?:string}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json",...options.headers});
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

/** A browser session: CSRF token issued, then signed in. */
async function authenticate(context:AuthContext,accounts:AccountService,clock:{value:number}) {
  await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
  const response=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context);
  assert.equal(response.status,200);
  return {cookies:{...anonymous,...setCookies(response)},response};
}

// 1
test("sign-up returns a neutral accepted result for new and existing addresses",async()=>{
  const {sql,context}=setup();
  try {
    const jar=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const first=await handleSignUp(await post("/api/auth/sign-up",{body:{email:EMAIL,password:PASSWORD},cookies:jar}),context);
    const second=await handleSignUp(await post("/api/auth/sign-up",{body:{email:EMAIL,password:"another passphrase here"},cookies:jar}),context);
    assert.equal(first.status,202);
    assert.equal(second.status,second.status===429?429:202);
    assert.deepEqual(await first.json(),{status:"verification_pending"});
    if(second.status===202)assert.deepEqual(await second.json(),await new Response(JSON.stringify({status:"verification_pending"})).json());
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,1,"a duplicate must not create a second account");
  } finally {sql.close();}
});

// 2, 26
test("sign-in sets an HttpOnly Secure session cookie and a no-store response",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const {response}=await authenticate(context,accounts,clock);
    const cookies=response.headers.getSetCookie();
    const session=cookies.find(value=>value.startsWith(`${SESSION_COOKIE_NAME}=`))!;
    assert.ok(session,"a session cookie must be set");
    for(const attribute of ["HttpOnly","Secure","SameSite=Lax","Path=/","Max-Age="])
      assert.ok(session.includes(attribute),`session cookie must set ${attribute}`);
    assert.equal(response.headers.get("cache-control"),"no-store, private");
    // The raw token must never be readable by scripts: only the HttpOnly cookie carries it.
    const body=await response.text();
    assert.equal(body.includes("."),false,"the response body must not carry the session token");
    assert.deepEqual(JSON.parse(body),{status:"authenticated"});
  } finally {sql.close();}
});

// 3, 4
test("invalid credentials and disabled accounts create no session",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
    const jar=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const wrong=await handleSignIn(await post("/api/auth/sign-in",{body:{email:EMAIL,password:"wrong passphrase!"},cookies:jar}),context);
    assert.equal(wrong.status,401);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions").get()?.n,0);

    sql.prepare("UPDATE accounts SET disabled_at=? WHERE id='account-1'").run(clock.value);
    const disabled=await handleSignIn(await post("/api/auth/sign-in",{body:{email:EMAIL,password:PASSWORD},cookies:jar}),context);
    assert.equal(disabled.status,401,"a disabled account must not authenticate");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions").get()?.n,0);
    // Unknown address is indistinguishable from a wrong password.
    const unknown=await handleSignIn(await post("/api/auth/sign-in",{body:{email:"nobody@example.test",password:PASSWORD},cookies:jar}),context);
    assert.equal(unknown.status,wrong.status);
    assert.deepEqual(await unknown.json(),await wrong.clone().json());
  } finally {sql.close();}
});

// 5, 6, 7, 8, 9
test("identity comes only from the session cookie, and every broken session fails closed",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const {cookies}=await authenticate(context,accounts,clock);
    const authorization=new AuthorizationService(context.db);
    const sessionValue=cookies[SESSION_COOKIE_NAME];

    const valid=await authorization.optionalSession(
      new Request(ORIGIN,{headers:{cookie:`${SESSION_COOKIE_NAME}=${sessionValue}`}}),clock.value);
    assert.equal(valid?.accountId,"account-1","a valid cookie must resolve its account");

    // Spoofed identity headers authenticate nobody, whatever they claim.
    for(const header of ["oai-authenticated-user-id","oai-authenticated-user-email","x-user-id",
      "x-user-email","x-forwarded-user","authorization","remote-user"]) {
      const forged=new Request(ORIGIN,{headers:{[header]:"account-1"}});
      assert.equal(await authorization.optionalSession(forged,clock.value),null,`${header} must not authenticate`);
    }
    await assert.rejects(authorization.requireSession(
      new Request(ORIGIN,{headers:{"oai-authenticated-user-id":"account-1"}}),clock.value),
      (error:unknown)=>error instanceof AuthorizationError&&error.reason==="unauthenticated");

    for(const malformed of ["","not-a-session","a.b","../../x",`${sessionValue}x`,"a".repeat(600)])
      assert.equal(await authorization.optionalSession(
        new Request(ORIGIN,{headers:{cookie:`${SESSION_COOKIE_NAME}=${malformed}`}}),clock.value),null,
        `malformed cookie ${malformed.slice(0,12)} must fail closed`);

    // Revoked and expired both fail closed.
    const sessions=new SessionService(context.db);
    const id=sessionValue.split(".")[0];
    assert.equal(await sessions.revoke(id,"account-1","signed_out",clock.value),true);
    assert.equal(await authorization.optionalSession(
      new Request(ORIGIN,{headers:{cookie:`${SESSION_COOKIE_NAME}=${sessionValue}`}}),clock.value),null,
      "a revoked session must fail closed");
    sql.prepare("UPDATE auth_sessions SET revoked_at=NULL,revoked_reason=NULL WHERE id=?").run(id);
    const expiry=Number((sql.prepare("SELECT expires_at AS e FROM auth_sessions WHERE id=?").get(id) as {e:number}).e);
    assert.equal(await authorization.optionalSession(
      new Request(ORIGIN,{headers:{cookie:`${SESSION_COOKIE_NAME}=${sessionValue}`}}),expiry),null,
      "an expired session must fail closed");
  } finally {sql.close();}
});

// 10
test("sign-out revokes the server session, not just the browser cookie",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const {cookies}=await authenticate(context,accounts,clock);
    const response=await handleSignOut(await post("/api/auth/sign-out",{cookies}),context);
    assert.equal(response.status,200);
    const cleared=response.headers.getSetCookie().find(value=>value.startsWith(`${SESSION_COOKIE_NAME}=`))!;
    assert.ok(cleared.includes("Max-Age=0"),"the cookie must be cleared");

    const id=cookies[SESSION_COOKIE_NAME].split(".")[0];
    assert.notEqual(sql.prepare("SELECT revoked_at AS r FROM auth_sessions WHERE id=?").get(id)?.r,null,
      "the server-side session must be revoked");
    // Replaying the original cookie proves revocation, not cookie deletion, is what matters.
    const authorization=new AuthorizationService(context.db);
    assert.equal(await authorization.optionalSession(
      new Request(ORIGIN,{headers:{cookie:`${SESSION_COOKIE_NAME}=${cookies[SESSION_COOKIE_NAME]}`}}),clock.value),null,
      "a replayed cookie must not work after sign-out");
  } finally {sql.close();}
});

// 11, 12, 13, 14, 15
test("state-changing requests require a valid same-origin CSRF token",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const {cookies}=await authenticate(context,accounts,clock);
    const token=cookies[CSRF_COOKIE_NAME];

    // Valid, same-origin.
    assert.equal((await handleSignOut(await post("/api/auth/sign-out",{cookies}),context)).status,200);

    const {cookies:fresh}=await authenticate(context,accounts,{value:clock.value+1});
    // Cross-site: a forged form post carries the cookie but a hostile Origin.
    assert.equal((await handleSignOut(await post("/api/auth/sign-out",{cookies:fresh,origin:HOSTILE}),context)).status,403);
    // Missing CSRF header entirely.
    assert.equal((await handleSignOut(await post("/api/auth/sign-out",{cookies:fresh,csrf:null}),context)).status,403);
    // Header present but not matching the cookie.
    assert.equal((await handleSignOut(await post("/api/auth/sign-out",{cookies:fresh,csrf:"forged.token"}),context)).status,403);
    // A token whose signature was not produced by this server.
    const nonce=fresh[CSRF_COOKIE_NAME].split(".")[0];
    const unsigned=`${nonce}.${"A".repeat(43)}`;
    assert.equal((await handleSignOut(await post("/api/auth/sign-out",
      {cookies:{...fresh,[CSRF_COOKIE_NAME]:unsigned},csrf:unsigned}),context)).status,403,
      "an unsigned token must be refused even though cookie and header match");
    // A token bound to a different session must not work here.
    const otherBinding=await CSRF.issue("some-other-session");
    assert.equal((await handleSignOut(await post("/api/auth/sign-out",
      {cookies:{...fresh,[CSRF_COOKIE_NAME]:otherBinding},csrf:otherBinding}),context)).status,403,
      "a token bound to another session must be refused");

    // Password change is protected the same way.
    assert.equal((await handlePasswordChange(await post("/api/auth/password/change",
      {body:{currentPassword:PASSWORD,newPassword:NEW_PASSWORD},cookies:fresh,csrf:null}),context)).status,403);
    // Safe navigation must not mutate: GET is refused by the mutation guard.
    assert.equal((await handleSignOut(await post("/api/auth/sign-out",{cookies:fresh,method:"GET"}),context)).status,405);
    assert.notEqual(sql.prepare("SELECT revoked_at AS r FROM auth_sessions WHERE id=?")
      .get(fresh[SESSION_COOKIE_NAME].split(".")[0])?.r!==null,true,
      "no refused request may have revoked the session");
    assert.ok(token.length>0);
  } finally {sql.close();}
});

// 16, 19
test("password-reset requests are neutral and rate-limited identically for known and unknown addresses",async()=>{
  const {sql,context,clock,accounts,scheduled,verificationScheduled}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
    const jar=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const known=await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
      {body:{email:EMAIL},cookies:jar,headers:{"cf-connecting-ip":"203.0.113.10"}}),context);
    const unknown=await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
      {body:{email:"nobody@example.test"},cookies:jar,headers:{"cf-connecting-ip":"203.0.113.11"}}),context);

    assert.equal(known.status,unknown.status);
    assert.deepEqual(await known.json(),await unknown.json());
    assert.equal(known.headers.get("cache-control"),unknown.headers.get("cache-control"));
    // Both scheduled exactly one generic intent; the request path resolved nothing.
    assert.equal(scheduled.length,2);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens").get()?.n,0);

    // The limit is keyed on the client address only, so both addresses exhaust
    // it after the same number of attempts.
    const exhaust=async(email:string,ip:string)=>{
      const seen:number[]=[];
      for(let i=0;i<8;i++)seen.push((await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
        {body:{email},cookies:jar,headers:{"cf-connecting-ip":ip}}),context)).status);
      return seen;
    };
    const knownSeries=await exhaust(EMAIL,"203.0.113.20");
    const unknownSeries=await exhaust("nobody@example.test","203.0.113.21");
    assert.deepEqual(knownSeries,unknownSeries,"known and unknown must hit the limit identically");
    assert.ok(knownSeries.includes(429),"the limit must actually engage");
  } finally {sql.close();}
});

// 17, 18, 20, 21
test("the rate limiter is persistent, concurrency-safe, hashed and ignores forwarded headers",async()=>{
  const {sql,db,context}=setup();
  try {
    const limiter=new PersistentRateLimiter(db);
    const rule={limit:3,windowMs:60_000};
    // Concurrent attempts cannot all believe they were under the limit.
    const decisions=await Promise.all(Array.from({length:10},()=>limiter.consume("signIn","203.0.113.5",rule,1_000)));
    assert.equal(decisions.filter(d=>d.allowed).length,3,"exactly the configured number may pass");
    assert.ok(decisions.some(d=>d.retryAfterSeconds>0));

    // Keys are hashed: neither the scope input nor the identity is readable.
    const rows=sql.prepare("SELECT key_hash AS keyHash FROM rate_limits").all() as {keyHash:string}[];
    assert.equal(rows.length,1);
    assert.match(rows[0].keyHash,/^[0-9a-f]{64}$/);
    assert.ok(!rows[0].keyHash.includes("203.0.113.5"));
    // Nothing secret is ever a key input, and no table holds a password.
    for(const {name} of sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]) {
      if(name.startsWith("sqlite_"))continue;
      for(const row of sql.prepare(`SELECT * FROM "${name}"`).all() as Record<string,unknown>[])
        for(const value of Object.values(row))
          if(typeof value==="string")assert.ok(!value.includes(PASSWORD),`${name} holds a plaintext password`);
    }

    // A new window resets the counter, and expired rows are cleanable.
    assert.equal((await limiter.consume("signIn","203.0.113.5",rule,1_000+rule.windowMs+1)).allowed,true);
    assert.equal(await limiter.purgeExpired(1_000+rule.windowMs*10),1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM rate_limits").get()?.n,0);

    // Only the platform's own header is trusted; a client cannot pick its bucket.
    assert.equal(trustedClientIdentity(new Request(ORIGIN,{headers:{"x-forwarded-for":"1.2.3.4"}})),
      UNTRUSTED_CLIENT_IDENTITY,"X-Forwarded-For must never choose the identity");
    assert.equal(trustedClientIdentity(new Request(ORIGIN,{headers:{"x-real-ip":"1.2.3.4"}})),UNTRUSTED_CLIENT_IDENTITY);
    assert.equal(trustedClientIdentity(new Request(ORIGIN,{headers:{"cf-connecting-ip":"203.0.113.9"}})),"203.0.113.9");
    assert.equal(trustedClientIdentity(new Request(ORIGIN,{headers:{"cf-connecting-ip":"not an address"}})),UNTRUSTED_CLIENT_IDENTITY);
    assert.equal(trustedClientIdentity(new Request(ORIGIN)),UNTRUSTED_CLIENT_IDENTITY);
    assert.equal(context.appOrigin,ORIGIN);
  } finally {sql.close();}
});

test("a rate-limiter outage refuses the request rather than allowing unlimited attempts",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
    const jar=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const broken={...context,limiter:{consume:async()=>{throw new Error("counter store unavailable");},
      purgeExpired:async()=>0}};
    const response=await handleSignIn(await post("/api/auth/sign-in",
      {body:{email:EMAIL,password:PASSWORD},cookies:jar}),broken);
    assert.equal(response.status,503,"a limiter outage must fail closed");
    assert.equal(response.headers.get("retry-after"),"60");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions").get()?.n,0);
  } finally {sql.close();}
});

// 22, 23, 24, 25
test("authorization helpers gate anonymous, unverified and disabled accounts",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const {cookies}=await authenticate(context,accounts,clock);
    const authorization=new AuthorizationService(context.db);
    const authenticated=new Request(ORIGIN,{headers:{cookie:`${SESSION_COOKIE_NAME}=${cookies[SESSION_COOKIE_NAME]}`}});

    await assert.rejects(authorization.requireSession(new Request(ORIGIN),clock.value),
      (error:unknown)=>error instanceof AuthorizationError&&error.reason==="unauthenticated");
    assert.equal((await authorization.requireActiveAccount(authenticated,clock.value)).accountId,"account-1");
    await assert.rejects(authorization.requireVerifiedAccount(authenticated,clock.value),
      (error:unknown)=>error instanceof AuthorizationError&&error.reason==="email_unverified");

    // Generic account verification satisfies requireVerifiedAccount and nothing more.
    sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id='account-1'").run(clock.value);
    assert.equal((await authorization.requireVerifiedAccount(authenticated,clock.value)).accountId,"account-1");
    assert.equal(sql.prepare("SELECT work_email_verified_at AS w FROM accounts WHERE id='account-1'").get()?.w,null,
      "generic verification must never set the Business work-email flag");
    // The Business gate reads the other column and still refuses.
    const { requireVerifiedIdentity }=await import("../lib/preseason/authorization.ts");
    const row=sql.prepare(`SELECT id AS accountId,work_email_verified_at AS workEmailVerifiedAt,
      disabled_at AS disabledAt FROM accounts WHERE id='account-1'`).get() as
      {accountId:string;workEmailVerifiedAt:number|null;disabledAt:number|null};
    assert.throws(()=>requireVerifiedIdentity(row),/Verified work-email identity required/,
      "a generically verified account must not pass the Business work-email gate");

    sql.prepare("UPDATE accounts SET disabled_at=? WHERE id='account-1'").run(clock.value);
    await assert.rejects(authorization.requireActiveAccount(authenticated,clock.value),
      (error:unknown)=>error instanceof AuthorizationError);
  } finally {sql.close();}
});

// 27
test("no error response carries a password, session secret or token",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const {cookies}=await authenticate(context,accounts,clock);
    const secret=cookies[SESSION_COOKIE_NAME].split(".").slice(1).join(".");
    const bodies:string[]=[];
    const collect=async(response:Response)=>{bodies.push(await response.text());
      bodies.push(JSON.stringify([...response.headers].filter(([k])=>k!=="set-cookie")));};

    await collect(await handleSignIn(await post("/api/auth/sign-in",
      {body:{email:EMAIL,password:"wrong passphrase!"},cookies}),context));
    await collect(await handleSignOut(await post("/api/auth/sign-out",{cookies,csrf:"forged.token"}),context));
    await collect(await handleVerifyEmail(await post("/api/auth/verify-email",
      {body:{token:"bogus.token"},cookies}),context));
    await collect(await handlePasswordResetComplete(await post("/api/auth/password-reset/complete",
      {body:{token:"bogus.token",password:NEW_PASSWORD},cookies}),context));
    await collect(await handleSignUp(await post("/api/auth/sign-up",{body:{nope:1},cookies}),context));
    await collect(await handlePasswordChange(await post("/api/auth/password/change",
      {body:{currentPassword:"wrong",newPassword:NEW_PASSWORD},cookies}),context));

    assert.ok(bodies.length>=6);
    for(const body of bodies) {
      assert.ok(!body.includes(PASSWORD),"a response leaked a password");
      assert.ok(!body.includes(secret),"a response leaked the session secret");
      assert.ok(!body.includes(cookies[SESSION_COOKIE_NAME]),"a response leaked the session cookie value");
    }
  } finally {sql.close();}
});

test("the verification and reset boundaries delegate to the reviewed services",async()=>{
  const {sql,context,clock,accounts,scheduled,verificationScheduled}=setup();
  try {
    const {cookies}=await authenticate(context,accounts,clock);
    // Requesting verification needs an authenticated, active account.
    const anonymousToken=await CSRF.issue();
    const anonymous=await handleRequestEmailVerification(await post("/api/auth/request-verification",
      {cookies:{[CSRF_COOKIE_NAME]:anonymousToken},csrf:anonymousToken}),context);
    assert.equal(anonymous.status,401,"an anonymous caller must not request verification");

    assert.equal((await handleRequestEmailVerification(await post("/api/auth/request-verification",{cookies}),context)).status,202);
    // The route only schedules now; nothing is minted on the request path.
    assert.equal(verificationScheduled.length,1,"the route must schedule exactly one verification intent");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='email_verification'").get()?.n,0,
      "no verification token may exist before the worker runs");
    await accounts.prepareEmailVerificationFulfilment(verificationScheduled[0],clock.value,PROTECTOR);
    const token=sql.prepare("SELECT id FROM auth_tokens WHERE purpose='email_verification'").get() as {id:string};
    assert.ok(token,"the worker must issue the token through the reviewed service");

    // Reset completion runs the real service: the queued intent is fulfilled and
    // the resulting link works through the HTTP boundary.
    await handlePasswordResetRequest(await post("/api/auth/password-reset/request",
      {body:{email:EMAIL},cookies,headers:{"cf-connecting-ip":"203.0.113.30"}}),context);
    const intent=scheduled.at(-1)!;
    await accounts.preparePasswordResetFulfilment(intent,clock.value,PROTECTOR);
    let link="";
    await accounts.deliverPendingAuthMail(clock.value,PROTECTOR,
      {send:async message=>{link=message.token;return {providerMessageId:"msg-1"};}});
    assert.ok(link);
    const completed=await handlePasswordResetComplete(await post("/api/auth/password-reset/complete",
      {body:{token:link,password:NEW_PASSWORD},cookies,headers:{"cf-connecting-ip":"203.0.113.31"}}),context);
    assert.equal(completed.status,200);
    assert.equal((await accounts.signIn({email:EMAIL,password:NEW_PASSWORD},clock.value)).status,"authenticated");
  } finally {sql.close();}
});

test("malformed and oversized bodies fail before any mutation",async()=>{
  const {sql,context,clock,accounts}=setup();
  try {
    const {cookies}=await authenticate(context,accounts,clock);
    const headers=new Headers({"Content-Type":"application/json","origin":ORIGIN,
      [CSRF_HEADER_NAME]:cookies[CSRF_COOKIE_NAME],
      cookie:Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ")});

    const notJson=new Request(`${ORIGIN}/api/auth/verify-email`,{method:"POST",headers,body:"{not json"});
    assert.equal((await handleVerifyEmail(notJson,context)).status,400);
    const wrongType=new Request(`${ORIGIN}/api/auth/verify-email`,{method:"POST",
      headers:new Headers({...Object.fromEntries(headers),"Content-Type":"text/plain"}),body:"{}"});
    assert.equal((await handleVerifyEmail(wrongType,context)).status,400);
    const huge=new Request(`${ORIGIN}/api/auth/verify-email`,{method:"POST",headers,
      body:JSON.stringify({token:"x".repeat(20_000)})});
    assert.equal((await handleVerifyEmail(huge,context)).status,400,"an oversized body must be refused");
    const array=new Request(`${ORIGIN}/api/auth/verify-email`,{method:"POST",headers,body:"[1,2,3]"});
    assert.equal((await handleVerifyEmail(array,context)).status,400);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE consumed_at IS NOT NULL").get()?.n,0);
  } finally {sql.close();}
});
