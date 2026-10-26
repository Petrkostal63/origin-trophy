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
import { handleDecidePersonProfile, handlePersonProfileQueue, handleSubmitPersonProfile } from "../lib/people/endpoints.ts";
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


/** Review of #183, finding 6: the People endpoints keep the reviewer gate and the origin gate. */
test("a non-reviewer cannot read the People queue or decide, and a cross-site submit is refused", async () => {
  const {sql,context,accounts,clock}=setup();
  const jar=await authenticate(context,accounts,clock);
  sql.prepare("UPDATE accounts SET email_verified_at=1 WHERE id='account-1'").run();
  const queue=await handlePersonProfileQueue(await request("/api/people/review",{cookies:jar,method:"GET"}),context);
  assert.equal(queue.status,403);
  const decide=await handleDecidePersonProfile(await request("/api/people/review/decision",
    {cookies:jar,body:{accountId:"x",revision:1,decision:"approve"}}),context);
  assert.equal(decide.status,403);
  const hostile=await handleSubmitPersonProfile(await request("/api/people/profile",
    {cookies:jar,origin:HOSTILE,body:{country:"CZ",category:"music",adult:true,self:true}}),context);
  assert.equal(hostile.status,403);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM person_profiles").get()?.n,0);
});

test("a reviewer reads the queue; a same-origin submit with a reservation lands pending", async () => {
  const {sql,context,accounts,clock}=setup();
  const jar=await authenticate(context,accounts,clock);
  sql.prepare("UPDATE accounts SET email_verified_at=1 WHERE id='account-1'").run();
  sql.prepare("INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,created_at) VALUES ('r1','account-1','Quiet Name','quietname',1,1)").run();
  const submitted=await handlePersonProfileQueue(await request("/api/people/review",{cookies:jar,method:"GET"}),context);
  assert.equal(submitted.status,403);
  const ok=await handleSubmitPersonProfile(await request("/api/people/profile",
    {cookies:jar,body:{country:"CZ",category:"music",adult:true,self:true}}),context);
  assert.equal(ok.status,200);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('account-1','reviewer',1)").run();
  const queue=await handlePersonProfileQueue(await request("/api/people/review",{cookies:jar,method:"GET"}),context);
  assert.equal(queue.status,200);
  assert.deepEqual((await queue.json() as {profiles:unknown[]}).profiles,[],"a reviewer never sees their own entry");
});
