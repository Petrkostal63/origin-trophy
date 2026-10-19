import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { handleCsrfToken, handleSignIn } from "../lib/auth/endpoints.ts";
import { handleApproveReentry, handleBlockedCompanies } from "../lib/business/reentry-endpoints.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The HTTP boundary of the operator re-entry routes (lost bank disputes): the
 * reviewed mutation envelope, authentication, and the operator role decided on
 * the server - nothing a browser sends makes a caller an operator.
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

const ITERATIONS=MINIMUM_ITERATIONS;
const PASSWORD="correct horse battery staple";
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

async function request(path:string,options:{body?:unknown;cookies?:Record<string,string>;
  origin?:string|null;csrf?:string|null;method?:string}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json"});
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  if(options.origin!==null)headers.set("origin",options.origin??ORIGIN);
  if(options.csrf!==null)headers.set(CSRF_HEADER_NAME,options.csrf??cookies[CSRF_COOKIE_NAME]??"");
  const method=options.method??"POST";
  const body=method==="GET"?undefined:(options.body===undefined?"{}":JSON.stringify(options.body));
  return new Request(`${ORIGIN}${path}`,{method,headers,body});
}

function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie())
    { const [pair]=value.split(";"); const index=pair.indexOf("=");
      jar[pair.slice(0,index)]=pair.slice(index+1); }
  return jar;
}

async function signIn(context:AuthContext,accounts:AccountService,sql:DatabaseSync,
  clock:{value:number},accountId:string,email:string) {
  await accounts.signUp({email,password:PASSWORD},clock.value,accountId);
  sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id=?").run(clock.value,accountId);
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
  const response=await handleSignIn(await request("/api/auth/sign-in",
    {body:{email,password:PASSWORD},cookies:anonymous}),context);
  assert.equal(response.status,200);
  return {...anonymous,...setCookies(response)};
}


const makeOperator=(sql:DatabaseSync,accountId:string)=>{
  sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id=?").run(accountId);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES (?,'operator',1)").run(accountId);
};
const APPROVE="/api/operator/reentry/approve";
const LIST="/api/operator/reentry";
const body={companyId:"acme",disputeOrderId:"order-1",note:"Reviewed the dispute"};

async function harness() {
  const clock={value:10_000};
  const s=setup(clock);
  const plainJar=await signIn(s.context,s.accounts,s.sql,clock,"plain","plain@personal.test");
  const operatorJar=await signIn(s.context,s.accounts,s.sql,clock,"op","op@operator.test");
  makeOperator(s.sql,"op");
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),s.context));
  return {...s,plainJar,operatorJar,anonymous};
}
const approvals=(sql:DatabaseSync)=>(sql.prepare("SELECT COUNT(*) AS n FROM company_reentry_approvals").get() as {n:number}).n;

test("approve: cross-origin and bad CSRF are refused before anything is read, and nothing is written",async()=>{
  const {sql,context,operatorJar}=await harness();
  try {
    assert.equal((await handleApproveReentry(await request(APPROVE,{body,cookies:operatorJar,origin:HOSTILE}),context)).status,403);
    assert.equal((await handleApproveReentry(await request(APPROVE,{body,cookies:operatorJar,csrf:"not-a-token"}),context)).status,403);
    assert.equal((await handleApproveReentry(await request(APPROVE,{body,cookies:operatorJar,csrf:null}),context)).status,403);
    assert.equal(approvals(sql),0);
  } finally {sql.close();}
});

test("approve: anonymous is 401, a signed-in non-operator is 403, and neither writes",async()=>{
  const {sql,context,plainJar,anonymous}=await harness();
  try {
    assert.equal((await handleApproveReentry(await request(APPROVE,{body,cookies:anonymous}),context)).status,401);
    const refused=await handleApproveReentry(await request(APPROVE,{body,cookies:plainJar}),context);
    assert.equal(refused.status,403);
    assert.deepEqual(await refused.json(),{error:"forbidden"});
    assert.equal(approvals(sql),0);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='company.reentry_approved'").get() as {n:number}).n,0);
  } finally {sql.close();}
});

test("approve: a malformed body is 400 and an unknown dispute is 404 for an operator",async()=>{
  const {sql,context,operatorJar}=await harness();
  try {
    for(const bad of [{},{companyId:"acme",disputeOrderId:"order-1"},{...body,note:"   "},{...body,note:7},{...body,companyId:42},{...body,disputeOrderId:"a b"}]){
      const response=await handleApproveReentry(await request(APPROVE,{body:bad,cookies:operatorJar}),context);
      assert.equal(response.status,400,JSON.stringify(bad));
      assert.deepEqual(await response.json(),{error:"invalid_request"});
    }
    const headers=new Headers({"Content-Type":"application/json",origin:ORIGIN,
      cookie:Object.entries(operatorJar).map(([k,v])=>`${k}=${v}`).join("; "),[CSRF_HEADER_NAME]:operatorJar[CSRF_COOKIE_NAME]});
    assert.equal((await handleApproveReentry(new Request(`${ORIGIN}${APPROVE}`,{method:"POST",headers,body:"{not json"}),context)).status,400);
    const unknown=await handleApproveReentry(await request(APPROVE,{body,cookies:operatorJar}),context);
    assert.equal(unknown.status,404);
    assert.deepEqual(await unknown.json(),{error:"not_found"});
    assert.equal(approvals(sql),0);
  } finally {sql.close();}
});

test("list: anonymous is 401, non-operator 403, operator 200 with an empty queue, other methods 405",async()=>{
  const {sql,context,plainJar,operatorJar,anonymous}=await harness();
  try {
    assert.equal((await handleBlockedCompanies(await request(LIST,{method:"GET",cookies:anonymous}),context)).status,401);
    const refused=await handleBlockedCompanies(await request(LIST,{method:"GET",cookies:plainJar}),context);
    assert.equal(refused.status,403);
    assert.deepEqual(await refused.json(),{error:"forbidden"});
    const listed=await handleBlockedCompanies(await request(LIST,{method:"GET",cookies:operatorJar}),context);
    assert.equal(listed.status,200);
    assert.deepEqual(await listed.json(),{companies:[]});
    assert.equal((await handleBlockedCompanies(await request(LIST,{cookies:operatorJar}),context)).status,405);
  } finally {sql.close();}
});
