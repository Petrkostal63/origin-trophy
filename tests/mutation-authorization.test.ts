import {installDatabaseClock} from "./helpers/database-clock.ts";
import {handleSignUp} from "../lib/auth/endpoints.ts";
import {handleSubmitBrandAsset} from "../lib/business/brand-endpoints.ts";
import {BRAND_ASSET_PERMISSION_VERSION} from "../lib/business/brand-assets.ts";
import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync,type SQLInputValue} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {SessionService,type SessionIdentity} from "../lib/auth/session.ts";
import {mutationDatabase,MutationPermissionError} from "../lib/auth/mutation-database.ts";
import {CsrfProtection,CSRF_COOKIE_NAME,CSRF_HEADER_NAME} from "../lib/auth/csrf.ts";
import {SESSION_COOKIE_NAME} from "../lib/auth/cookies.ts";
import {PersistentRateLimiter} from "../lib/auth/rate-limit.ts";
import type {AuthContext} from "../lib/auth/http.ts";
import {handleSaveBusinessDraft} from "../lib/business/endpoints.ts";
import type {Database,Statement} from "../lib/preseason/repository.ts";

const NOW=1700000000000,ORIGIN="https://origintrophy.com";
async function setup(clock={value:NOW},nativeTime=false){
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
 for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
 let before:(()=>void)|undefined;let beforeMatch:string|undefined;const queries=new WeakMap<Statement,string>();
 function prepare(query:string,values:SQLInputValue[]=[]):Statement{const statement:Statement={
  bind:(...v:unknown[])=>prepare(query,v as SQLInputValue[]),
  async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
  async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};},
 };queries.set(statement,query);return statement;}
 const db:Database={prepare,async batch<T>(statements:Statement[]){
  if(before&&(!beforeMatch||statements.some(s=>queries.get(s)?.includes(beforeMatch!)))){const action=before;before=undefined;beforeMatch=undefined;action();}
  sql.exec("BEGIN");
  try{const results=[];for(const statement of statements)results.push(await statement.all<T>());sql.exec("COMMIT");return results;}
  catch(error){sql.exec("ROLLBACK");throw error;}
 }};
 sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at,email_verified_at) VALUES('actor','password','actor@example.test','actor@example.test',?,?)").run(NOW,NOW);
 const session=await new SessionService(db).create("actor",clock.value-1000);
 const csrf=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));const token=await csrf.issue(session.sessionId);
 const context:AuthContext={db,csrf,limiter:new PersistentRateLimiter(db),verificationScheduler:{schedule:async()=>{}},appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,now:()=>clock.value};
  if(!nativeTime)installDatabaseClock(sql,context.now);
 const rawRequest=(body:unknown,path="/api/business/draft")=>new Request(`${ORIGIN}${path}`,{method:"POST",headers:{
  origin:ORIGIN,"content-type":"application/json",cookie:`${SESSION_COOKIE_NAME}=${session.token}; ${CSRF_COOKIE_NAME}=${token}`,
  [CSRF_HEADER_NAME]:token,
 },body:JSON.stringify(body)});
 const request=(fields:unknown,expectedRevision:number|null=null)=>rawRequest({fields,expectedRevision});
 const identity:SessionIdentity={sessionId:session.sessionId,accountId:"actor",email:"actor@example.test",expiresAt:session.expiresAt,platformRole:"user"};
 return {sql,db,context,request,rawRequest,session,identity,interleave:(action:()=>void,match?:string)=>{before=action;beforeMatch=match;},close:()=>sql.close()};
}

for(const state of ["guest","revoked","disabled","expired"] as const)for(const update of [false,true]){
 test(`draft ${update?"update":"create"} refuses ${state} immediately before its write batch`,async()=>{
  const f=await setup();try{
   if(update)assert.equal((await handleSaveBusinessDraft(f.request({displayName:"Before"}),f.context)).status,200);
   const before=f.sql.prepare("SELECT * FROM business_application_drafts").all();const audits=f.sql.prepare("SELECT * FROM audit_events").all();
   f.interleave(()=>{
    if(state==="guest")f.sql.exec("UPDATE accounts SET platform_role='guest' WHERE id='actor'");
    if(state==="revoked")f.sql.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='signed_out' WHERE id=?").run(NOW,f.session.sessionId);
    if(state==="disabled")f.sql.prepare("UPDATE accounts SET disabled_at=?,lifecycle_state='suspended' WHERE id='actor'").run(NOW);
    if(state==="expired")f.sql.prepare("UPDATE auth_sessions SET expires_at=? WHERE id=?").run(NOW,f.session.sessionId);
   },"business_application_drafts");
   const response=await handleSaveBusinessDraft(f.request({displayName:"After"},update?1:null),f.context);
   assert.equal(response.status,403);assert.deepEqual(await response.json(),{error:"unauthorized"});
   assert.deepEqual(f.sql.prepare("SELECT * FROM business_application_drafts").all(),before);
   assert.deepEqual(f.sql.prepare("SELECT * FROM audit_events").all(),audits);
   assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM mutation_authorization_guards").get()?.n,0);
   assert.equal(f.context.db,f.db,"request context must not be mutated");
  }finally{f.close();}
 });
}

test("valid create/update succeed and no assertion rows survive",async()=>{
 const f=await setup();try{
  assert.equal((await handleSaveBusinessDraft(f.request({displayName:"Before"}),f.context)).status,200);
  assert.equal((await handleSaveBusinessDraft(f.request({displayName:"After"},1),f.context)).status,200);
  assert.equal(f.sql.prepare("SELECT display_name FROM business_application_drafts").get()?.display_name,"After");
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM mutation_authorization_guards").get()?.n,0);
  assert.equal(f.context.db,f.db);
 }finally{f.close();}
});

test("a lost permit rejects all dependent audit/outbox writes in a batch",async()=>{
 const f=await setup();try{
  const db=mutationDatabase(f.db,f.identity);
  f.interleave(()=>f.sql.exec("UPDATE accounts SET platform_role='guest' WHERE id='actor'; UPDATE auth_sessions SET revoked_at=1700000000000,revoked_reason='signed_out_all' WHERE account_id='actor'"));
  await assert.rejects(()=>db.batch([
   db.prepare("UPDATE accounts SET username='changed-name' WHERE id='actor'"),
   db.prepare("INSERT INTO audit_events(id,action,target_id,details_json,created_at) VALUES('bad','test.changed','actor','{}',?)").bind(NOW),
   db.prepare("INSERT INTO outbox(id,deduplication_key,kind,payload_json,created_at) VALUES('bad','bad','test','{}',?)").bind(NOW),
  ]),MutationPermissionError);
  assert.equal(f.sql.prepare("SELECT username FROM accounts WHERE id='actor'").get()?.username,null);
  for(const table of ["audit_events","outbox","mutation_authorization_guards"])assert.equal(f.sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n,0);
 }finally{f.close();}
});

test("unrelated SQL failures roll back the whole guarded batch and propagate",async()=>{
 const f=await setup();try{
  const db=mutationDatabase(f.db,f.identity);
  await assert.rejects(()=>db.batch([
   db.prepare("UPDATE accounts SET username='changed-name' WHERE id='actor'"),
   db.prepare("INSERT INTO audit_events(id,action,target_id,details_json,created_at) VALUES('bad',NULL,'actor','{}',?)").bind(NOW),
  ]),error=>error instanceof Error&&!(error instanceof MutationPermissionError)&&/NOT NULL/.test(error.message));
  assert.equal(f.sql.prepare("SELECT username FROM accounts WHERE id='actor'").get()?.username,null);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM mutation_authorization_guards").get()?.n,0);
 }finally{f.close();}
});

test("WITH-prefixed writes and bound first/all cannot bypass the atomic guard",async()=>{
 const f=await setup();try{
  const db=mutationDatabase(f.db,f.identity);
  f.sql.exec("UPDATE accounts SET platform_role='guest' WHERE id='actor'");
  await assert.rejects(()=>db.prepare("WITH target AS (SELECT 'actor' AS id) UPDATE accounts SET username=? WHERE id IN (SELECT id FROM target) RETURNING id").bind("changed-name").first(),MutationPermissionError);
  await assert.rejects(()=>db.prepare("UPDATE accounts SET username=? WHERE id=?").bind("changed-name","actor").all(),MutationPermissionError);
  assert.equal(f.sql.prepare("SELECT username FROM accounts WHERE id='actor'").get()?.username,null);
 }finally{f.close();}
});

test("separate authenticated contexts retain their own session guard",async()=>{
 const f=await setup();try{
  const second=await new SessionService(f.db).create("actor",NOW-1000);
  const a=mutationDatabase(f.db,f.identity),b=mutationDatabase(f.db,{...f.identity,sessionId:second.sessionId});
  f.sql.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='signed_out' WHERE id=?").run(NOW,second.sessionId);
  await assert.rejects(()=>b.prepare("UPDATE accounts SET username='wrong' WHERE id='actor'").all(),MutationPermissionError);
  await a.prepare("UPDATE accounts SET username='right' WHERE id='actor'").all();
  assert.equal(f.sql.prepare("SELECT username FROM accounts WHERE id='actor'").get()?.username,"right");
 }finally{f.close();}
});


test("draft creation audit failure rolls back the draft and mutation permit",async()=>{
 const f=await setup();try{
  f.sql.exec(`CREATE TRIGGER refuse_draft_audit BEFORE INSERT ON audit_events
    WHEN NEW.action='business.draft_created'
    BEGIN SELECT RAISE(ABORT,'draft audit unavailable'); END`);
  await assert.rejects(()=>handleSaveBusinessDraft(f.request({displayName:"Must not survive"}),f.context),
    error=>error instanceof Error&&!(error instanceof MutationPermissionError)&&/draft audit unavailable/.test(error.message));
  for(const table of ["business_application_drafts","audit_events","mutation_authorization_guards"])
    assert.equal(f.sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n,0);
 }finally{f.close();}
});

for(const state of ["guest","revoked"] as const)for(const operation of ["signup","brand"] as const){
 test(`${operation} preserves typed authorization rejection after ${state} race`,async()=>{
  const f=await setup();try{
   if(operation==="brand"){
    f.sql.exec(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,created_at)
      VALUES('company','company','Company','Company Ltd','123','company.test','CZ','Technology',1700000000000);
      INSERT INTO memberships VALUES('company','actor','owner',1700000000000);
      INSERT INTO business_work_email_claims VALUES('company','actor','company.test','actor@company.test',1700000000000,1700000000000)`);
   }
   f.interleave(()=>{
    if(state==="guest")f.sql.exec("UPDATE accounts SET platform_role='guest' WHERE id='actor'");
    else f.sql.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='signed_out' WHERE id=?").run(NOW,f.session.sessionId);
   },operation==="brand"?"INSERT INTO brand_assets":"INSERT INTO accounts");
   let response:Response;
   if(operation==="signup")response=await handleSignUp(f.rawRequest({email:"new@example.test",password:"correct horse battery staple"},"/api/auth/sign-up"),f.context);
   else{
    const bytes=new Uint8Array(49);bytes.set([137,80,78,71,13,10,26,10]);const view=new DataView(bytes.buffer);
    view.setUint32(8,13);bytes.set([73,72,68,82],12);view.setUint32(16,256);view.setUint32(20,256);bytes[24]=8;bytes[25]=6;bytes.fill(122,33);
    response=await handleSubmitBrandAsset(f.rawRequest({companyId:"company",data:Buffer.from(bytes).toString("base64"),permissionAccepted:true,permissionVersion:BRAND_ASSET_PERMISSION_VERSION},"/api/business/brand-asset"),f.context);
   }
   assert.equal(response.status,403);assert.deepEqual(await response.json(),{error:"unauthorized"});
   assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM accounts WHERE email='new@example.test'").get()?.n,0);
   for(const table of ["brand_assets","brand_asset_objects","audit_events","mutation_authorization_guards"])
    assert.equal(f.sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n,0);
  }finally{f.close();}
 });
}

for(const elapsed of [100,101])test(`SQL execution clock enforces expiry with millisecond precision (+${elapsed})`,async()=>{
 const clock={value:NOW};const f=await setup(clock);try{
  f.sql.prepare("UPDATE auth_sessions SET expires_at=? WHERE id=?").run(NOW+101,f.session.sessionId);
  const db=mutationDatabase(f.db,f.identity);
  f.interleave(()=>{clock.value=NOW+elapsed;});
  const write=()=>db.prepare("UPDATE accounts SET username='still-live' WHERE id='actor'").all();
  if(elapsed===100){await write();assert.equal(f.sql.prepare("SELECT username FROM accounts WHERE id='actor'").get()?.username,"still-live");}
  else{await assert.rejects(write,MutationPermissionError);assert.equal(f.sql.prepare("SELECT username FROM accounts WHERE id='actor'").get()?.username,null);}
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM mutation_authorization_guards").get()?.n,0);
 }finally{f.close();}
});

test("native SQL clock rejects a session expiring while its submitted batch is queued",async()=>{
 const f=await setup({value:Date.now()},true);try{
  const expiry=Date.now()+1000;
  f.sql.prepare("UPDATE auth_sessions SET expires_at=? WHERE id=?").run(expiry,f.session.sessionId);
  let submittedWhileLive=false;
  const delayed:Database={prepare:f.db.prepare,async batch<T>(statements:Statement[]){
   submittedWhileLive=Date.now()<expiry;
   await new Promise(resolve=>setTimeout(resolve,Math.max(0,expiry-Date.now()+25)));
   assert.ok(Date.now()>=expiry);
   return f.db.batch<T>(statements);
  }};
  const db=mutationDatabase(delayed,f.identity);
  await assert.rejects(()=>db.batch([
   db.prepare("UPDATE accounts SET username='expired-write' WHERE id='actor'"),
   db.prepare("INSERT INTO audit_events(id,action,target_id,details_json,created_at) VALUES('late','test.changed','actor','{}',?)").bind(NOW),
   db.prepare("INSERT INTO outbox(id,deduplication_key,kind,payload_json,created_at) VALUES('late','late','test','{}',?)").bind(NOW),
  ]),MutationPermissionError);
  assert.ok(submittedWhileLive,"the session was still valid when the batch was submitted");
  assert.equal(f.sql.prepare("SELECT username FROM accounts WHERE id='actor'").get()?.username,null);
  for(const table of ["audit_events","outbox","mutation_authorization_guards"])
   assert.equal(f.sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n,0);
 }finally{f.close();}
});
