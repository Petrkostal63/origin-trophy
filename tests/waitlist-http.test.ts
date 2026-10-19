import { installDatabaseClock } from "./helpers/database-clock.ts";
import { mailDatabase } from "./helpers/mail-requests.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter, AUTH_RATE_RULES } from "../lib/auth/rate-limit.ts";
import { handleCsrfToken } from "../lib/auth/endpoints.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import { handleWaitlistConfirm, handleWaitlistSignup, handleWaitlistUnsubscribe } from "../lib/waitlist/endpoints.ts";
import { waitlistSecretHash } from "../lib/waitlist/service.ts";

/**
 * The waitlist routes through their real handlers: the Origin and CSRF gate,
 * the persistent rate limits, the one answer for every address, and the
 * confirm and unsubscribe endpoints.
 */

const ORIGIN="https://origintrophy.com";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));

function setup() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  const clock={value:1_000_000};
  const db=mailDatabase(sql);
  const context:AuthContext={db,csrf:CSRF,limiter:new PersistentRateLimiter(db),appOrigin:ORIGIN,
    secureCookies:true,checkoutMode:"test" as const,now:()=>clock.value};
  installDatabaseClock(sql,context.now);
  return {sql,db,context,clock};
}

function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie()) {
    const [pair]=value.split(";");const i=pair.indexOf("=");jar[pair.slice(0,i)]=pair.slice(i+1);
  }
  return jar;
}
async function jar(context:AuthContext) {
  return setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
}
type Options={body?:unknown;cookies?:Record<string,string>;ip?:string;origin?:string|null;csrf?:boolean;method?:string;raw?:string};
function request(path:string,options:Options={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json"});
  if(options.origin!==null)headers.set("origin",options.origin??ORIGIN);
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  if(options.csrf!==false)headers.set(CSRF_HEADER_NAME,cookies[CSRF_COOKIE_NAME]??"");
  headers.set("cf-connecting-ip",options.ip??"203.0.113.7");
  const method=options.method??"POST";
  return new Request(`${ORIGIN}${path}`,{method,headers,
    ...(method==="GET"?{}:{body:options.raw??JSON.stringify(options.body??{})})});
}
const GOOD={email:"ada@example.test",kind:"company",companyName:"Acme",consent:true,locale:"en"};
const count=(sql:DatabaseSync)=>(sql.prepare("SELECT COUNT(*) AS n FROM waitlist_signups").get() as {n:number}).n;
const body=async(response:Response)=>await response.json() as Record<string,unknown>;

test("a valid sign-up is accepted with 202 and writes one consented row",async()=>{
  const {sql,context}=setup();
  try {
    const cookies=await jar(context);
    const response=await handleWaitlistSignup(request("/api/waitlist",{body:GOOD,cookies}),context);
    assert.equal(response.status,202);
    assert.deepEqual(await body(response),{status:"accepted"});
    assert.equal(response.headers.get("cache-control"),"no-store, private");
    assert.equal(count(sql),1);
    const row=sql.prepare("SELECT status,consented_at AS at,consent_text_version AS version FROM waitlist_signups").get() as
      {status:string;at:number;version:string};
    assert.deepEqual({...row},{status:"pending",at:1_000_000,version:"waitlist-consent.v1"});
  } finally { sql.close(); }
});

test("no enumeration over HTTP: new, pending, confirmed and unsubscribed addresses all get the same answer",async()=>{
  const {sql,context,clock}=setup();
  try {
    const cookies=await jar(context);
    const answers:unknown[]=[];
    const ask=async(email:string,ip:string)=>{
      const response=await handleWaitlistSignup(request("/api/waitlist",{body:{...GOOD,email},cookies,ip}),context);
      return {status:response.status,body:await body(response),headers:[...response.headers.entries()]
        .filter(([name])=>["content-type","cache-control","retry-after"].includes(name))};
    };
    answers.push(await ask("new@example.test","203.0.113.1"));
    answers.push(await ask("new@example.test","203.0.113.2"));           // pending
    sql.prepare("UPDATE waitlist_signups SET status='confirmed',confirmed_at=5 WHERE email_normalized='new@example.test'").run();
    clock.value+=2*24*3600e3;
    answers.push(await ask("new@example.test","203.0.113.3"));           // confirmed
    sql.prepare("UPDATE waitlist_signups SET status='unsubscribed',unsubscribed_at=6 WHERE email_normalized='new@example.test'").run();
    answers.push(await ask("NEW@example.test","203.0.113.4"));           // unsubscribed, other spelling
    answers.push(await ask("never-seen@example.test","203.0.113.5"));    // unknown
    for(const answer of answers.slice(1))assert.deepEqual(answer,answers[0]);
    assert.equal((answers[0] as {status:number}).status,202);
    assert.equal(count(sql),2);
  } finally { sql.close(); }
});

test("a sign-up without consent, with a bad address or a bad kind is refused and writes nothing",async()=>{
  const {sql,context}=setup();
  try {
    const cookies=await jar(context);
    const cases:[unknown,number,string][]=[
      [{...GOOD,consent:false},400,"consent_required"],
      [{...GOOD,consent:"true"},400,"consent_required"],
      [{email:GOOD.email,kind:"company"},400,"consent_required"],
      [{...GOOD,email:"nobody"},400,"invalid_email"],
      [{...GOOD,kind:"robot"},400,"invalid_kind"],
      [{...GOOD,companyName:"x".repeat(500)},400,"invalid_company_name"],
    ];
    for(const [payload,status,error] of cases) {
      const response=await handleWaitlistSignup(request("/api/waitlist",{body:payload,cookies}),context);
      assert.equal(response.status,status,error);
      assert.equal((await body(response)).error,error);
    }
    // Not JSON, not an object, wrong content type.
    for(const raw of ["not json","[]","null"]) {
      const response=await handleWaitlistSignup(request("/api/waitlist",{raw,cookies}),context);
      assert.equal(response.status,400,raw);
    }
    assert.equal(count(sql),0);
  } finally { sql.close(); }
});

test("the Origin and CSRF gate runs first on every waitlist route",async()=>{
  const {sql,context}=setup();
  try {
    const cookies=await jar(context);
    const handlers=[["/api/waitlist",handleWaitlistSignup],["/api/waitlist/confirm",handleWaitlistConfirm],
      ["/api/waitlist/unsubscribe",handleWaitlistUnsubscribe]] as const;
    for(const [path,handler] of handlers) {
      const payload={...GOOD,token:"a.b"};
      const noToken=await handler(request(path,{body:payload,cookies,csrf:false}),context);
      assert.equal(noToken.status,403,path);assert.equal((await body(noToken)).error,"csrf_failed");
      const noCookie=await handler(request(path,{body:payload,cookies:{}}),context);
      assert.equal(noCookie.status,403,path);
      const forged=await handler(request(path,{body:payload,cookies:{...cookies,[CSRF_COOKIE_NAME]:"x.y"}}),context);
      assert.equal(forged.status,403,path);
      const foreign=await handler(request(path,{body:payload,cookies,origin:"https://evil.example"}),context);
      assert.equal(foreign.status,403,path);assert.equal((await body(foreign)).error,"csrf_origin_rejected");
      const wrongMethod=await handler(request(path,{method:"GET",cookies}),context);
      assert.equal(wrongMethod.status,405,path);
    }
    assert.equal(count(sql),0);
  } finally { sql.close(); }
});

test("rate limit: a client is capped per hour, and an address per day whether or not it is on the list",async()=>{
  const {sql,context,clock}=setup();
  try {
    const cookies=await jar(context);
    // Per address: three attempts, then 429, for a known and an unknown address alike.
    const attempt=async(email:string,ip:string)=>(await handleWaitlistSignup(
      request("/api/waitlist",{body:{...GOOD,email},cookies,ip}),context));
    for(const email of ["known@example.test","unknown@example.test"]) {
      const ips=[1,2,3,4].map(i=>`198.51.100.${email.startsWith("known")?i:i+10}`);
      const statuses=[];
      for(const ip of ips)statuses.push((await attempt(email,ip)).status);
      assert.deepEqual(statuses,[202,202,202,429],email);
    }
    const limited=await attempt("known@example.test","198.51.100.99");
    assert.equal(limited.status,429);
    assert.equal((await body(limited)).error,"rate_limited");
    assert.ok(Number(limited.headers.get("retry-after"))>=1);
    // A day later the address may ask again.
    clock.value+=AUTH_RATE_RULES.waitlistSignupPerEmail.windowMs+1;
    assert.equal((await attempt("known@example.test","198.51.100.98")).status,202);

    // Per client: ten sign-ups an hour from one address, whatever the mailbox.
    const outcomes=[];
    for(let i=0;i<AUTH_RATE_RULES.waitlistSignup.limit+1;i++)
      outcomes.push((await attempt(`bulk${i}@example.test`,"192.0.2.55")).status);
    assert.deepEqual(outcomes.slice(-2),[202,429]);
    assert.equal(outcomes.filter(status=>status===202).length,AUTH_RATE_RULES.waitlistSignup.limit);
  } finally { sql.close(); }
});

test("a refused body costs the address nothing: the per-address budget is spent only by valid requests",async()=>{
  const {sql,context}=setup();
  try {
    const cookies=await jar(context);
    for(let i=0;i<5;i++) {
      const response=await handleWaitlistSignup(request("/api/waitlist",
        {body:{...GOOD,consent:false},cookies,ip:`198.51.100.${i+1}`}),context);
      assert.equal(response.status,400);
    }
    const ok=await handleWaitlistSignup(request("/api/waitlist",{body:GOOD,cookies,ip:"198.51.100.200"}),context);
    assert.equal(ok.status,202);
  } finally { sql.close(); }
});

test("confirm and unsubscribe endpoints: one refusal for every bad token, success once the link is right",async()=>{
  const {sql,context}=setup();
  try {
    const cookies=await jar(context);
    await handleWaitlistSignup(request("/api/waitlist",{body:GOOD,cookies}),context);
    const row=sql.prepare("SELECT id,unsubscribe_token AS unsub FROM waitlist_signups").get() as {id:string;unsub:string};
    const secret="q".repeat(43);
    sql.prepare("UPDATE waitlist_signups SET confirm_token_hash=?,confirm_expires_at=? WHERE id=?")
      .run(await waitlistSecretHash(secret),9_999_999,row.id);

    for(const token of ["","junk",`${row.id}.nope`,undefined]) {
      const response=await handleWaitlistConfirm(request("/api/waitlist/confirm",{body:{token},cookies}),context);
      assert.equal(response.status,400);
      assert.deepEqual(await body(response),{error:"invalid_token"});
    }
    const confirmed=await handleWaitlistConfirm(request("/api/waitlist/confirm",
      {body:{token:`${row.id}.${secret}`},cookies}),context);
    assert.equal(confirmed.status,200);
    assert.deepEqual(await body(confirmed),{status:"confirmed",unsubscribeToken:row.unsub});
    assert.equal((await handleWaitlistConfirm(request("/api/waitlist/confirm",
      {body:{token:`${row.id}.${secret}`},cookies}),context)).status,400);

    for(const token of ["","junk","a".repeat(43),undefined]) {
      const response=await handleWaitlistUnsubscribe(request("/api/waitlist/unsubscribe",{body:{token},cookies}),context);
      assert.equal(response.status,400);
      assert.deepEqual(await body(response),{error:"invalid_token"});
    }
    for(let i=0;i<2;i++) {
      const response=await handleWaitlistUnsubscribe(request("/api/waitlist/unsubscribe",
        {body:{token:row.unsub},cookies}),context);
      assert.equal(response.status,200);
      assert.deepEqual(await body(response),{status:"unsubscribed"});
    }
    assert.equal((sql.prepare("SELECT status FROM waitlist_signups").get() as {status:string}).status,"unsubscribed");
  } finally { sql.close(); }
});

test("confirm and unsubscribe are rate limited per client",async()=>{
  const {sql,context}=setup();
  try {
    const cookies=await jar(context);
    const statuses=[];
    for(let i=0;i<AUTH_RATE_RULES.waitlistToken.limit+1;i++)
      statuses.push((await handleWaitlistUnsubscribe(request("/api/waitlist/unsubscribe",
        {body:{token:"junk"},cookies,ip:"192.0.2.9"}),context)).status);
    assert.equal(statuses.at(-1),429);
    assert.ok(statuses.slice(0,-1).every(status=>status===400));
  } finally { sql.close(); }
});
