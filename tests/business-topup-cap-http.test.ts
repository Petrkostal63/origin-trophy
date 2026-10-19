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
import { handleCapCompanies, handleGrantCapException } from "../lib/business/topup-cap-endpoints.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The HTTP boundary of the operator top-up cap routes (top-up daily cap exceptions): the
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
const GRANT="/api/operator/topup-caps/grant";
const LIST="/api/operator/topup-caps";
const body={companyId:"acme",cap:6,hours:48,note:"Agreed with the company",requestId:"req-1"};
const exceptions=(sql:DatabaseSync)=>(sql.prepare("SELECT COUNT(*) AS n FROM company_topup_cap_exceptions").get() as {n:number}).n;

async function harness() {
  const clock={value:10_000};
  const s=setup(clock);
  const plainJar=await signIn(s.context,s.accounts,s.sql,clock,"plain","plain@personal.test");
  const operatorJar=await signIn(s.context,s.accounts,s.sql,clock,"op","op@operator.test");
  makeOperator(s.sql,"op");
  s.sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES ('acme','acme','Acme','Acme s.r.o.','CZ-1','acme.test','CZ','Manufacturing','',1,'verified')`).run();
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),s.context));
  return {...s,plainJar,operatorJar,anonymous};
}

test("grant: cross-origin and bad CSRF are refused before anything is read, and nothing is written",async()=>{
  const {sql,context,operatorJar}=await harness();
  try {
    assert.equal((await handleGrantCapException(await request(GRANT,{body,cookies:operatorJar,origin:HOSTILE}),context)).status,403);
    assert.equal((await handleGrantCapException(await request(GRANT,{body,cookies:operatorJar,csrf:"not-a-token"}),context)).status,403);
    assert.equal((await handleGrantCapException(await request(GRANT,{body,cookies:operatorJar,csrf:null}),context)).status,403);
    assert.equal(exceptions(sql),0);
  } finally {sql.close();}
});

test("grant: anonymous is 401, a signed-in non-operator is 403 and neither writes an exception or an audit row",async()=>{
  const {sql,context,plainJar,anonymous}=await harness();
  try {
    assert.equal((await handleGrantCapException(await request(GRANT,{body,cookies:anonymous}),context)).status,401);
    const refused=await handleGrantCapException(await request(GRANT,{body,cookies:plainJar}),context);
    assert.equal(refused.status,403);
    assert.deepEqual(await refused.json(),{error:"forbidden"});
    assert.equal(exceptions(sql),0);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='company.topup_cap_exception_granted'").get() as {n:number}).n,0);
  } finally {sql.close();}
});

test("grant: malformed and out-of-limit bodies are 400, an unknown company is 404, an operator's valid grant is 201 then 200 on repeat",async()=>{
  const {sql,context,operatorJar}=await harness();
  try {
    for(const bad of [{},{...body,note:"   "},{...body,note:7},{...body,cap:3},{...body,cap:21},{...body,hours:169},{...body,hours:0},
      {...body,requestId:"a b"},{...body,requestId:undefined},{...body,companyId:42}]){
      const response=await handleGrantCapException(await request(GRANT,{body:bad,cookies:operatorJar}),context);
      assert.equal(response.status,400,JSON.stringify(bad));
      assert.deepEqual(await response.json(),{error:"invalid_request"});
    }
    const unknown=await handleGrantCapException(await request(GRANT,{body:{...body,companyId:"nope"},cookies:operatorJar}),context);
    assert.equal(unknown.status,404);
    assert.deepEqual(await unknown.json(),{error:"not_found"});
    assert.equal(exceptions(sql),0);
    const granted=await handleGrantCapException(await request(GRANT,{body,cookies:operatorJar}),context);
    assert.equal(granted.status,201);
    assert.deepEqual(await granted.json(),{status:"granted",exceptionId:"topup-cap:req-1"});
    const repeated=await handleGrantCapException(await request(GRANT,{body,cookies:operatorJar}),context);
    assert.equal(repeated.status,200);
    assert.deepEqual(await repeated.json(),{status:"already_granted",exceptionId:"topup-cap:req-1"});
    assert.equal(exceptions(sql),1);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='company.topup_cap_exception_granted'").get() as {n:number}).n,1);
  } finally {sql.close();}
});

test("list: anonymous is 401, non-operator 403, operator 200 with an empty list then the excepted company, other methods 405",async()=>{
  const {sql,context,plainJar,operatorJar,anonymous}=await harness();
  try {
    assert.equal((await handleCapCompanies(await request(LIST,{method:"GET",cookies:anonymous}),context)).status,401);
    const refused=await handleCapCompanies(await request(LIST,{method:"GET",cookies:plainJar}),context);
    assert.equal(refused.status,403);
    assert.deepEqual(await refused.json(),{error:"forbidden"});
    const listed=await handleCapCompanies(await request(LIST,{method:"GET",cookies:operatorJar}),context);
    assert.equal(listed.status,200);
    assert.deepEqual(await listed.json(),{companies:[]});
    assert.equal((await handleGrantCapException(await request(GRANT,{body,cookies:operatorJar}),context)).status,201);
    const after=await (await handleCapCompanies(await request(LIST,{method:"GET",cookies:operatorJar}),context)).json() as {companies:{companyId:string;cap:number;exceptionCap:number}[]};
    assert.deepEqual(after.companies.map(row=>[row.companyId,row.cap,row.exceptionCap]),[["acme",6,6]]);
    assert.equal((await handleCapCompanies(await request(LIST,{cookies:operatorJar}),context)).status,405);
  } finally {sql.close();}
});
