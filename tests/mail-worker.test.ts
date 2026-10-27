import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";
import { AccountService } from "../lib/auth/accounts.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import worker, { UNAVAILABLE_RETRY_SECONDS, mailWorkerSetup, type MailWorkerEnv } from "../workers/mail/index.ts";

/**
 * The mail Worker around the consumer (P0.4 slice 3). What is pinned: it
 * refuses to work rather than half-work, and says why without printing a value;
 * a batch it cannot take goes back to the queue unacknowledged; with everything
 * in place a queued reset is prepared, acknowledged and sent through the real
 * outbox with the Worker's own secret; the minute-by-minute drain is quiet while
 * mail is switched off; and the Worker bundles on its own, without the web
 * application's runtime.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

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

const API_KEY="re_test_value_that_must_never_be_logged";
const ENVELOPE_KEY=Buffer.alloc(32,9).toString("base64");
const EMAIL="founder@example.org";

function environment(db:unknown,overrides:Partial<MailWorkerEnv>={}):MailWorkerEnv {
  return {DB:db as D1Database,APP_ENV:"production",APP_BASE_URL:"https://origin-trophy.petrko63.workers.dev",
    MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",COMPANY_EMAIL_READY:"true",RESEND_API_KEY:API_KEY,
    AUTH_MAIL_ENVELOPE_KEY:ENVELOPE_KEY,AUTH_MAIL_ENVELOPE_KEY_ID:"k1",...overrides};
}

/** A queue batch as the Worker receives it, recording what was done with it. */
function batchOf(bodies:unknown[]) {
  const seen={acked:0,retried:0,retryAll:[] as unknown[]};
  const batch={
    queue:"origin-trophy-mail",
    messages:bodies.map((body,index)=>({id:`m${index}`,timestamp:new Date(),body,attempts:1,
      ack() { seen.acked++; }, retry() { seen.retried++; }})),
    retryAll(options?:unknown) { seen.retryAll.push(options); },
    ackAll() { seen.acked+=bodies.length; },
  };
  return {batch:batch as unknown as MessageBatch<unknown>,seen};
}

test("the mail Worker refuses to work rather than half-work, and says why",async()=>{
  const db={};
  const cases:[Partial<MailWorkerEnv>,string][]=[
    [{DB:undefined},"no DB binding"],
    [{MAIL_ENABLED:"false"},"mail is switched off"],
    [{COMPANY_EMAIL_READY:"false"},"invalid mail configuration"],
    [{RESEND_API_KEY:""},"invalid mail configuration"],
    [{MAIL_PROVIDER:"capture"},"invalid mail configuration"],
    [{APP_BASE_URL:"https://origin-trophy.someone-else.workers.dev"},"invalid mail configuration"],
    [{AUTH_MAIL_ENVELOPE_KEY:undefined},"no envelope key"],
    [{AUTH_MAIL_ENVELOPE_KEY_ID:""},"no envelope key"],
    [{AUTH_MAIL_ENVELOPE_KEY:Buffer.alloc(16,9).toString("base64")},"invalid envelope key"],
    [{AUTH_MAIL_ENVELOPE_KEY_ID:"not a key id"},"invalid envelope key"],
  ];
  for(const [overrides,reason] of cases) {
    const setup=await mailWorkerSetup(environment(db,overrides));
    assert.deepEqual(setup,{ready:false,reason},JSON.stringify(overrides));
  }
  const ready=await mailWorkerSetup(environment(db));
  assert.equal(ready.ready,true);
});

test("a batch the Worker cannot take goes back to the queue, and the log holds no value",async t=>{
  const logged:string[]=[];
  t.mock.method(console,"error",(line:string)=>{ logged.push(line); });
  const {batch,seen}=batchOf([{kind:"password_reset_request",requestId:"reset-request-000001",email:EMAIL,
    requestedAt:Date.now()}]);
  await worker.queue(batch,environment({},{AUTH_MAIL_ENVELOPE_KEY:undefined}));
  assert.deepEqual(seen,{acked:0,retried:0,retryAll:[{delaySeconds:UNAVAILABLE_RETRY_SECONDS}]});
  assert.equal(logged.length,1);
  assert.deepEqual(JSON.parse(logged[0]),{event:"mail.unavailable",reason:"no envelope key",messages:1});
  for(const secret of [API_KEY,ENVELOPE_KEY,EMAIL])assert.ok(!logged[0].includes(secret));
});

test("with everything in place a queued reset is prepared, acknowledged and sent with the Worker's own key",async t=>{
  const sql=migratedDatabase();
  try {
    const db=adapter(sql);
    await new AccountService(db,MINIMUM_ITERATIONS).signUp({email:EMAIL,password:"correct horse battery staple"},
      1_000,"account-1");
    const requests:{url:string;headers:Headers}[]=[];
    t.mock.method(globalThis,"fetch",async(url:string|URL|Request,init?:RequestInit)=>{
      requests.push({url:String(url),headers:new Headers(init?.headers)});
      return Response.json({id:"re_worker_1"});
    });
    const logged:string[]=[];
    t.mock.method(console,"log",(line:string)=>{ logged.push(line); });
    const {batch,seen}=batchOf([{kind:"password_reset_request",requestId:"reset-request-000002",email:EMAIL,
      requestedAt:Date.now()-1_000}]);
    await worker.queue(batch,environment(db));
    assert.deepEqual(seen,{acked:1,retried:0,retryAll:[]});
    assert.equal(requests.length,1);
    assert.equal(requests[0].url,"https://api.resend.com/emails");
    assert.equal(requests[0].headers.get("Authorization"),`Bearer ${API_KEY}`);
    assert.equal(requests[0].headers.get("Idempotency-Key"),"password_reset:reset-request-000002");
    const row=sql.prepare("SELECT state,provider_message_id AS id FROM auth_mail_outbox").get() as Record<string,unknown>;
    assert.deepEqual({...row},{state:"delivered",id:"re_worker_1"});
    // The log carries counts only.
    assert.equal(logged.length,1);
    const line=JSON.parse(logged[0]);
    assert.equal(line.event,"mail.batch");
    assert.equal(line.prepared,1);
    assert.equal(line.drain.delivered,1);
    for(const secret of [API_KEY,ENVELOPE_KEY,EMAIL,"token="])assert.ok(!logged[0].includes(secret));
  } finally { sql.close(); }
});

test("the minute-by-minute drain is quiet while mail is switched off, and reports anything else",async t=>{
  const logged:string[]=[];
  t.mock.method(console,"error",(line:string)=>{ logged.push(line); });
  const controller={} as ScheduledController;
  // A database with nothing due: the account-erasure pass (lib/auth/erasure.ts) runs whether or not mail is on, and finds nothing.
  const empty={prepare(){const statement={bind(){return statement;},async all(){return {results:[]};},async first(){return null;}};return statement;},async batch(){return [];}};
  await worker.scheduled(controller,environment(empty,{MAIL_ENABLED:"false"}));
  assert.deepEqual(logged,[]);
  await worker.scheduled(controller,environment(undefined,{DB:undefined}));
  assert.deepEqual(logged.map(line=>JSON.parse(line)),[{event:"mail.unavailable",reason:"no DB binding"}]);
});

test("the Worker bundles on its own, without the web application's runtime",async()=>{
  const built=await esbuild.build({
    entryPoints:[path.join(root,"workers/mail/index.ts")],
    bundle:true,write:false,format:"esm",platform:"neutral",target:"es2022",metafile:true,
    mainFields:["module","main"],conditions:["workerd","worker","browser"],
    tsconfig:path.join(root,"tsconfig.json"),external:["cloudflare:*","node:*"],
  });
  const inputs=Object.keys(built.metafile!.inputs).map(input=>input.replace(/\\/g,"/"));
  assert.ok(inputs.some(input=>input.endsWith("lib/email/mail-consumer.ts")));
  // Neither the web application's request context nor anything that reads its
  // bindings is part of the mail Worker.
  for(const forbidden of ["lib/auth/runtime.ts","lib/auth/http.ts","app/"])
    assert.ok(!inputs.some(input=>input.includes(forbidden)),`${forbidden} must not be bundled`);
  assert.doesNotMatch(built.outputFiles![0].text,/["']cloudflare:workers["']/);
});
