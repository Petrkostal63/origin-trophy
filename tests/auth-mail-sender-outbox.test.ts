import {installDatabaseClock} from './helpers/database-clock.ts';
import { testRequestStore } from "./helpers/mail-requests.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { createAuthMailSender } from "../lib/email/auth-mail-sender.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The new provider sender plugged into the reviewed auth outbox, end to end on
 * a migrated database: a prepared request is drained through the Resend
 * adapter (a fake transport standing in for the API), the outbox records the
 * provider's message id, the outbox delivery key travels as the idempotency
 * key, a throttled attempt stays pending and is retried under the same key, and
 * the link in the mail is the real, working link.
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  // Default synthetic fixture epoch; explicit race clocks override this, and native expiry tests install no override.
  installDatabaseClock(sql,()=>1_000);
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

const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const EMAIL="founder@example.org";
const PASSWORD="correct horse battery staple";
const preview={APP_ENV:"production",APP_BASE_URL:"https://origin-trophy.petrko63.workers.dev",
  COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-key"};

/** A Resend stand-in: throttles on demand, and answers one id per idempotency key. */
function resend() {
  const keys:string[]=[];const requests:string[]=[];const bodies:{text:string}[]=[];const ids=new Map<string,string>();
  let throttle=0;
  const transport=(async(_url:string|URL|Request,init?:RequestInit)=>{
    const key=new Headers(init?.headers).get("Idempotency-Key")??"";
    keys.push(key);requests.push(String(init?.body));
    if(throttle>0) {throttle--;return new Response("rate limited",{status:429});}
    bodies.push(JSON.parse(String(init?.body)));
    if(!ids.has(key))ids.set(key,`re_${ids.size+1}`);
    return Response.json({id:ids.get(key)});
  }) as typeof fetch;
  return {keys,requests,bodies,transport,throttleNext(n:number){throttle=n;}};
}

const tokenIn=(text:string,path:string)=>{
  const match=new RegExp(`https://origin-trophy\\.petrko63\\.workers\\.dev${path}\\?token=([A-Za-z0-9_.-]+)`).exec(text);
  assert.ok(match,`a ${path} link is in the mail`);
  return decodeURIComponent(match[1]);
};

test("a password reset goes out through the adapter, is recorded, retried under one key, and works",async()=>{
  const sql=migratedDatabase();
  try {
    const accounts=new AccountService(adapter(sql),MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    const requestId="reset-request-000001";
    assert.deepEqual(await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId,email:EMAIL,requestedAt:2_000},2_000,PROTECTOR),{status:"prepared"});

    const provider=resend();
    const sender=createAuthMailSender(preview,{requests:testRequestStore(),transport:provider.transport});
    provider.throttleNext(1);
    // Throttled: the row stays pending, one attempt counted, nothing marked delivered.
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,sender),{delivered:0,failed:1,expired:0,cancelled:0});
    let row=sql.prepare("SELECT state,attempts,provider_message_id AS id FROM auth_mail_outbox WHERE request_id=?").get(requestId) as Record<string,unknown>;
    assert.deepEqual({...row},{state:"pending",attempts:1,id:null});
    // Retried: same idempotency key, now accepted and recorded with the provider id.
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_200,PROTECTOR,sender),{delivered:1,failed:0,expired:0,cancelled:0});
    row=sql.prepare(`SELECT state,attempts,provider_message_id AS id,template_version AS version
      FROM auth_mail_outbox WHERE request_id=?`).get(requestId) as Record<string,unknown>;
    // The sent row names the exact wording it carried.
    assert.deepEqual({...row},{state:"delivered",attempts:1,id:"re_1",version:"password_reset.v2"});
    assert.deepEqual(provider.keys,[`password_reset:${requestId}`,`password_reset:${requestId}`]);
    // And the retry, a pass later, repeats the throttled request byte for byte,
    // which is what lets the provider recognise it under that key.
    assert.equal(provider.requests.length,2);
    assert.equal(provider.requests[1],provider.requests[0]);
    // Nothing is left to send.
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_300,PROTECTOR,sender),{delivered:0,failed:0,expired:0,cancelled:0});
    // The link in the mail is the working one.
    const token=tokenIn(provider.bodies[0].text,"/reset-password");
    assert.deepEqual(await accounts.completePasswordReset(token,"an entirely different passphrase",2_400),{status:"reset"});
  } finally {sql.close();}
});

test("an account verification goes out through the adapter and its link verifies the account",async()=>{
  const sql=migratedDatabase();
  try {
    const accounts=new AccountService(adapter(sql),MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    const requestId="verify-request-00001";
    assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(
      {kind:"email_verification_request",requestId,accountId:"account-1",requestedAt:2_000},2_000,PROTECTOR),{status:"prepared"});
    const provider=resend();
    const sender=createAuthMailSender(preview,{requests:testRequestStore(),transport:provider.transport});
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,sender),{delivered:1,failed:0,expired:0,cancelled:0});
    assert.deepEqual(provider.keys,[`email_verification:${requestId}`]);
    const token=tokenIn(provider.bodies[0].text,"/verify-email");
    assert.deepEqual(await accounts.verifyEmail(token,2_200),{status:"verified"});
    const account=sql.prepare("SELECT email_verified_at AS at FROM accounts WHERE id='account-1'").get() as {at:number|null};
    assert.equal(account.at,2_200);
  } finally {sql.close();}
});

test("a provider refusal parks the row at once; throttling and outages keep it for a retry under the same key",async()=>{
  const sql=migratedDatabase();
  try {
    const accounts=new AccountService(adapter(sql),MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    const rowOf=(requestId:string)=>({...sql.prepare(`SELECT state,attempts,template_version AS version
      FROM auth_mail_outbox WHERE request_id=?`).get(requestId) as Record<string,unknown>});
    const answering=(status:number)=>{
      const keys:string[]=[];
      const transport=(async(_url:string|URL|Request,init?:RequestInit)=>{
        keys.push(new Headers(init?.headers).get("Idempotency-Key")??"");
        return status===200?Response.json({id:"re_ok"}):new Response("no",{status});
      }) as typeof fetch;
      return {keys,sender:createAuthMailSender(preview,{requests:testRequestStore(),transport})};
    };

    // 422: the message itself is refused. Terminal after one attempt, and no
    // later pass ever calls the provider for it again.
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"reset-request-000422",email:EMAIL,requestedAt:2_000},2_000,PROTECTOR);
    const refused=answering(422);
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,refused.sender),{delivered:0,failed:1,expired:0,cancelled:0});
    assert.deepEqual(rowOf("reset-request-000422"),{state:"failed",attempts:1,version:null});
    const later=answering(200);
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_200,PROTECTOR,later.sender),{delivered:0,failed:0,expired:0,cancelled:0});
    assert.equal(later.keys.length,0,"a refused message is never sent again");

    // 429, 500, 503: transient. The row stays pending, then goes out under the
    // same idempotency key once the provider answers.
    for(const [index,status] of [429,500,503].entries()) {
      const requestId=`reset-request-00${status}`;
      await accounts.preparePasswordResetFulfilment(
        {kind:"password_reset_request",requestId,email:EMAIL,requestedAt:3_000+index},3_000+index,PROTECTOR);
      const transient=answering(status);
      await accounts.deliverPendingAuthMail(3_100,PROTECTOR,transient.sender);
      assert.deepEqual(rowOf(requestId),{state:"pending",attempts:1,version:null},String(status));
      const recovered=answering(200);
      await accounts.deliverPendingAuthMail(3_200,PROTECTOR,recovered.sender);
      assert.deepEqual(rowOf(requestId),{state:"delivered",attempts:1,version:"password_reset.v2"},String(status));
      assert.deepEqual([...transient.keys,...recovered.keys],[`password_reset:${requestId}`,`password_reset:${requestId}`]);
    }
  } finally {sql.close();}
});

test("with mail switched off nothing is marked delivered and the row keeps waiting",async()=>{
  const sql=migratedDatabase();
  try {
    const accounts=new AccountService(adapter(sql),MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"reset-request-000002",email:EMAIL,requestedAt:2_000},2_000,PROTECTOR);
    const provider=resend();
    const sender=createAuthMailSender({...preview,MAIL_ENABLED:"false"},{requests:testRequestStore(),transport:provider.transport});
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,sender),{delivered:0,failed:1,expired:0,cancelled:0});
    assert.equal(provider.keys.length,0,"the provider was never called");
    const row=sql.prepare("SELECT state FROM auth_mail_outbox WHERE request_id='reset-request-000002'").get() as {state:string};
    assert.equal(row.state,"pending");
  } finally {sql.close();}
});
