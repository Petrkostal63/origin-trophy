import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { MINIMUM_ITERATIONS, passwordSchema } from "../lib/auth/password.ts";
import { handleCsrfToken, handleSignUp } from "../lib/auth/endpoints.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import {
  authErrorMessage, credentialProblem, feedbackAfterEditing, PASSWORD_MIN_LENGTH,
  type CredentialFeedback,
} from "../lib/client/credentials.ts";
import { flows as t } from "../lib/i18n/flows-en.ts";

/**
 * What the sign-in/sign-up form tells a person whose credential was refused.
 *
 * The defect: `handleSignUp` answers a refused email or password with one
 * `invalid_request`, and the form had no branch for it, so a password one
 * character too short - or a typo in the address - was reported as "Something
 * went wrong. Nothing was saved." That describes neither what happened nor what
 * to change, on the first step of the whole Business journey.
 *
 * The endpoint's real answer is exercised here rather than assumed, so the
 * message the person sees stays tied to the refusal the server actually sends.
 */
const ORIGIN="https://origintrophy.com";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));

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

function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const context:AuthContext={
    db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    resetScheduler:{schedule:async()=>{}},
    verificationScheduler:{schedule:async()=>{}},
    appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,iterations:MINIMUM_ITERATIONS,now:()=>10_000,
  };
  installDatabaseClock(sql,context.now);
  return {sql,context};
}

function cookiesOf(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie())
    { const [pair]=value.split(";"); const index=pair.indexOf("=");
      jar[pair.slice(0,index)]=pair.slice(index+1); }
  return jar;
}

/** Exactly what the form's `apiPost` sends: same-origin, CSRF header, JSON body. */
async function signUp(context:AuthContext,jar:Record<string,string>,body:unknown) {
  const headers=new Headers({"Content-Type":"application/json",origin:ORIGIN});
  headers.set("cookie",Object.entries(jar).map(([k,v])=>`${k}=${v}`).join("; "));
  headers.set(CSRF_HEADER_NAME,jar[CSRF_COOKIE_NAME]??"");
  return handleSignUp(new Request(`${ORIGIN}/api/auth/sign-up`,
    {method:"POST",headers,body:JSON.stringify(body)}),context);
}

test("the length the form states is the length the server enforces",()=>{
  assert.equal(passwordSchema.safeParse("x".repeat(PASSWORD_MIN_LENGTH)).success,true);
  assert.equal(passwordSchema.safeParse("x".repeat(PASSWORD_MIN_LENGTH-1)).success,false);
});

test("the form refuses an empty or too-short credential itself, and names the field",()=>{
  assert.deepEqual(credentialProblem("sign-up","","passphrase12"),
    {field:"email",message:t.emailRequired});
  assert.deepEqual(credentialProblem("sign-up","   ","passphrase12"),
    {field:"email",message:t.emailRequired});
  assert.deepEqual(credentialProblem("sign-up","founder@acme.test",""),
    {field:"password",message:t.passwordRequired});
  assert.deepEqual(credentialProblem("sign-up","founder@acme.test","short"),
    {field:"password",message:t.passwordTooShort});
  assert.equal(credentialProblem("sign-up","founder@acme.test","a passphrase"),null);
  // Signing in is not the place to enforce a registration rule: a short password
  // cannot be right, but refusing to try turns a policy note into a lockout.
  assert.equal(credentialProblem("sign-in","founder@acme.test","short"),null);
  assert.deepEqual(credentialProblem("sign-in","founder@acme.test",""),
    {field:"password",message:t.passwordRequired});
});

test("the address format stays the server's rule, and its refusal is reported as one",async()=>{
  const {sql,context}=setup();
  try {
    const jar=cookiesOf(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    // The form deliberately does not re-judge the address, so this reaches the
    // server exactly as typed.
    assert.equal(credentialProblem("sign-up","not-an-address","a long enough passphrase"),null);
    const response=await signUp(context,jar,{email:"not-an-address",password:"a long enough passphrase"});
    assert.equal(response.status,400);
    assert.deepEqual(await response.json(),{error:"invalid_request"});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,0);
  } finally {sql.close();}
});

test("a credential the server refuses is not reported as an unexplained failure",async()=>{
  const {sql,context}=setup();
  try {
    const jar=cookiesOf(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const response=await signUp(context,jar,{email:"founder@acme.test",password:"short"});
    assert.equal(response.status,400);
    const {error}=await response.json() as {error:string};
    assert.equal(error,"invalid_request");

    const shown=authErrorMessage(error,response.status);
    // The regression: this used to be `genericFailure`.
    assert.notEqual(shown,t.genericFailure);
    assert.equal(shown,t.credentialsRejected);
    assert.match(shown,/at least 12 characters/);
    assert.match(shown,/valid email address/);
  } finally {sql.close();}
});

/**
 * The flag and the sentence are one refusal. `aria-describedby` on the field
 * points at the message element, so dropping the flag while leaving the message
 * standing leaves a stale `role="alert"` with nothing referring to it - which is
 * exactly what editing the flagged field used to do.
 */
test("editing the field a client-side refusal named withdraws the flag and the message together",()=>{
  const flagged:CredentialFeedback={
    problem:{field:"password",message:t.passwordTooShort},message:t.passwordTooShort};

  assert.deepEqual(feedbackAfterEditing(flagged,"password"),{problem:null,message:null});
  // The other field did not answer it, so nothing is withdrawn.
  assert.deepEqual(feedbackAfterEditing(flagged,"email"),flagged);

  const onEmail:CredentialFeedback={
    problem:{field:"email",message:t.emailRequired},message:t.emailRequired};
  assert.deepEqual(feedbackAfterEditing(onEmail,"email"),{problem:null,message:null});
  assert.deepEqual(feedbackAfterEditing(onEmail,"password"),onEmail);
});

test("a refusal the server sent names no field, so editing one does not dismiss it",()=>{
  // `invalid_request` deliberately does not say which half was wrong, so the
  // form must not decide that for itself by clearing on an edit.
  const fromServer:CredentialFeedback={problem:null,message:t.credentialsRejected};
  assert.deepEqual(feedbackAfterEditing(fromServer,"email"),fromServer);
  assert.deepEqual(feedbackAfterEditing(fromServer,"password"),fromServer);

  const nothingShown:CredentialFeedback={problem:null,message:null};
  assert.deepEqual(feedbackAfterEditing(nothingShown,"email"),nothingShown);
});

test("the refusals that already had a message keep it",()=>{
  assert.equal(authErrorMessage("network_error",0),t.offline);
  assert.equal(authErrorMessage("rate_limited",429),t.rateLimited);
  assert.equal(authErrorMessage("invalid_credentials",401),t.invalidCredentials);
  assert.equal(authErrorMessage("delivery_unavailable",503),t.signUpUnavailable);
  assert.equal(authErrorMessage("verification_mail_deferred",503),t.verificationMailDeferred);
  assert.match(t.verificationMailDeferred,/account was created/i);
  assert.doesNotMatch(t.verificationMailDeferred,/sign up again|register again/i);
  // An error nobody has written copy for still falls back rather than showing a
  // raw code.
  assert.equal(authErrorMessage("auth_unavailable",503),t.genericFailure);
});
