import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync,type SQLInputValue} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {installDatabaseClock} from './helpers/database-clock.ts';
import {AuthTokenService,type TokenPurpose} from '../lib/auth/tokens.ts';
import {AccountService} from '../lib/auth/accounts.ts';
import {SessionService} from '../lib/auth/session.ts';
import {MINIMUM_ITERATIONS} from '../lib/auth/password.ts';
import {CsrfProtection,CSRF_COOKIE_NAME,CSRF_HEADER_NAME,ANONYMOUS_BINDING} from '../lib/auth/csrf.ts';
import {PersistentRateLimiter} from '../lib/auth/rate-limit.ts';
import {handleVerifyEmail,handlePasswordResetComplete} from '../lib/auth/endpoints.ts';
import type {AuthContext} from '../lib/auth/http.ts';
import type {Database,Statement} from '../lib/preseason/repository.ts';

const OLD='correct horse battery staple';
const NEW='a completely different passphrase';
const ORIGIN='https://app.example.test';
const PURPOSES:TokenPurpose[]=['email_verification','password_reset','work_email_verification'];
function database(){
  const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
  for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(`drizzle/${file}`,'utf8'));
  return sql;
}
function adapter(sql:DatabaseSync,hooks:{before?:()=>Promise<void>|void;after?:(index:number)=>void}={}):Database {
  let queue=Promise.resolve();
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
      async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};}};
  }
  return {prepare,async batch<T>(statements:Statement[]){
    const previous=queue;let release!:()=>void;queue=new Promise<void>(resolve=>{release=resolve;});
    await previous;
    try {
      await hooks.before?.();sql.exec('BEGIN');
      try {const results=[];for(let i=0;i<statements.length;i++){results.push(await statements[i].all<T>());hooks.after?.(i);}sql.exec('COMMIT');return results;}
      catch(error){sql.exec('ROLLBACK');throw error;}
    } finally {release();}
  }};
}
async function seed(sql:DatabaseSync,now:number){
  await new AccountService(adapter(sql),MINIMUM_ITERATIONS).signUp({email:'owner@example.test',password:OLD},now,'account');
}
const count=(sql:DatabaseSync,query:string)=>Number(sql.prepare(query).get()?.n??0);
function snapshot(sql:DatabaseSync){
  return JSON.stringify(['accounts','account_credentials','auth_sessions','auth_tokens','auth_mail_outbox','audit_events','mutation_authorization_guards']
    .map(table=>sql.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()));
}
const sentinel=(db:Database)=>(guard:{clause:string;bindings:unknown[]})=>[
  db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
    SELECT 'consumption-test','account','test.token_consumed','account','{}',10000 WHERE ${guard.clause}`).bind(...guard.bindings),
];

for(const purpose of PURPOSES)for(const offset of [-1,0,1])test(`${purpose} consumption uses execution-time milliseconds at expiry ${offset}`,async()=>{
  const sql=database();const clock={value:10000};installDatabaseClock(sql,()=>clock.value);
  try {
    await seed(sql,clock.value);const plain=new AuthTokenService(adapter(sql));
    const issued=await plain.issue('account',purpose,clock.value,100);
    assert.ok(await plain.inspect(issued.token,purpose,clock.value));
    const db=adapter(sql,{before(){clock.value=issued.expiresAt+offset;}});
    assert.equal(await new AuthTokenService(db).consumeWith(issued.tokenId,'account',purpose,10000,sentinel(db)),offset<0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='test.token_consumed'"),offset<0?1:0);
    assert.equal(sql.prepare('SELECT consumed_at FROM auth_tokens WHERE id=?').get(issued.tokenId)?.consumed_at,offset<0?10000:null);
    assert.equal(count(sql,'SELECT COUNT(*) AS n FROM mutation_authorization_guards'),0);
  } finally {sql.close();}
});

test('one winning expiry decision remains consistent when time advances during the batch',async()=>{
  const sql=database();const clock={value:10000};installDatabaseClock(sql,()=>clock.value);
  try {
    await seed(sql,clock.value);const issued=await new AuthTokenService(adapter(sql)).issue('account','email_verification',10000,100);
    const db=adapter(sql,{before(){clock.value=issued.expiresAt-1;},after(index){if(index===0)clock.value=issued.expiresAt+1;}});
    assert.equal(await new AuthTokenService(db).consumeWith(issued.tokenId,'account','email_verification',10000,sentinel(db)),true);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='test.token_consumed'"),1);
    assert.equal(count(sql,'SELECT COUNT(*) AS n FROM mutation_authorization_guards'),0);
    assert.equal(await new AuthTokenService(db).consumeWith(issued.tokenId,'account','email_verification',10000,sentinel(db)),false);
  } finally {sql.close();}
});

for(const purpose of PURPOSES)test(`concurrent ${purpose} attempts cannot borrow the other winner's permit`,async()=>{
  const sql=database();installDatabaseClock(sql,()=>10000);
  try {
    await seed(sql,10000);const db=adapter(sql);const tokens=new AuthTokenService(db);
    const issued=await tokens.issue('account',purpose,10000,100);
    const results=await Promise.all([tokens.consumeWith(issued.tokenId,'account',purpose,10000,sentinel(db)),tokens.consumeWith(issued.tokenId,'account',purpose,10000,sentinel(db))]);
    assert.deepEqual(results.sort(),[false,true]);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='test.token_consumed'"),1);
    assert.equal(count(sql,'SELECT COUNT(*) AS n FROM mutation_authorization_guards'),0);
  } finally {sql.close();}
});

const csrf=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));
async function httpRequest(purpose:'password_reset'|'email_verification',token:string){
  const secret=await csrf.issue(ANONYMOUS_BINDING);
  return new Request(`${ORIGIN}/api/auth/${purpose==='password_reset'?'password-reset/complete':'verify-email'}`,{
    method:'POST',headers:{origin:ORIGIN,'content-type':'application/json',cookie:`${CSRF_COOKIE_NAME}=${secret}`,[CSRF_HEADER_NAME]:secret},
    body:JSON.stringify({token,password:NEW}),
  });
}
for(const purpose of ['password_reset','email_verification'] as const)test(`native queued HTTP ${purpose} rejects without any partial effects after expiry`,async()=>{
  const sql=database();
  try {
    const now=Date.now();await seed(sql,now);
    await new SessionService(adapter(sql)).create('account',now);
    const issued=await new AuthTokenService(adapter(sql)).issue('account',purpose,Date.now(),150);
    const requestNow=Date.now();const before=snapshot(sql);let consumingBatchReached=false;
    const db=adapter(sql,{async before(){consumingBatchReached=true;await new Promise(resolve=>setTimeout(resolve,Math.max(0,issued.expiresAt-Date.now())+20));assert.ok(Date.now()>=issued.expiresAt);}});
    const context:AuthContext={db,csrf,limiter:new PersistentRateLimiter(db),appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,iterations:MINIMUM_ITERATIONS,now:()=>requestNow};
    const request=await httpRequest(purpose,issued.token);
    const response=await (purpose==='password_reset'?handlePasswordResetComplete:handleVerifyEmail)(request,context);
    assert.equal(consumingBatchReached,true,'the token passed inspection before waiting for its consuming batch');
    assert.equal(response.status,400);assert.equal(snapshot(sql),before);
  } finally {sql.close();}
});

for(const purpose of ['password_reset','email_verification'] as const)test(`${purpose} account disablement at the winning batch still rejects atomically`,async()=>{
  const sql=database();installDatabaseClock(sql,()=>10000);
  try {
    await seed(sql,10000);const issued=await new AuthTokenService(adapter(sql)).issue('account',purpose,10000,100);
    let expected='';const db=adapter(sql,{before(){sql.exec("UPDATE accounts SET disabled_at=10001 WHERE id='account'");expected=snapshot(sql);}});
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    const result=purpose==='password_reset'?await accounts.completePasswordReset(issued.token,NEW,10000):await accounts.verifyEmail(issued.token,10000);
    assert.equal(result.status,'rejected');assert.equal(snapshot(sql),expected);
  } finally {sql.close();}
});

test('dependent audit failure rolls back credential/session/token mutations and the permit',async()=>{
  const sql=database();installDatabaseClock(sql,()=>10000);
  try {
    await seed(sql,10000);const accounts=new AccountService(adapter(sql),MINIMUM_ITERATIONS);
    await new SessionService(adapter(sql)).create('account',10000);
    const issued=await new AuthTokenService(adapter(sql)).issue('account','password_reset',10000,100);
    sql.exec("CREATE TRIGGER reject_reset_audit BEFORE INSERT ON audit_events WHEN NEW.action='account.password_reset_completed' BEGIN SELECT RAISE(ABORT,'test audit unavailable'); END");
    const before=snapshot(sql);
    await assert.rejects(accounts.completePasswordReset(issued.token,NEW,10000),/test audit unavailable/);
    assert.equal(snapshot(sql),before);
  } finally {sql.close();}
});
