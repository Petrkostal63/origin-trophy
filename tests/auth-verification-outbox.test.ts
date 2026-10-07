import {installDatabaseClock} from './helpers/database-clock.ts';
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  AccountService, MAX_VERIFICATION_REQUEST_AGE_MS, type EmailVerificationRequestIntent,
} from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  // These legacy fixtures use an injected epoch; native-clock coverage lives in auth-token-consumption-expiry.test.ts.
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

const ITERATIONS=MINIMUM_ITERATIONS;
const EMAIL="founder@example.test";
const PASSWORD="correct horse battery staple";
const REQUEST_ID="queue-verify-request1";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

function fakeProvider() {
  const delivered:{deliveryKey:string;email:string;token:string}[]=[];
  const attempts:string[]=[];
  const accepted=new Map<string,string>();
  let failures=0;
  const sender={async send(message:{deliveryKey:string;email:string;token:string;expiresAt:number}) {
    attempts.push(message.deliveryKey);
    if(failures>0) {failures--;throw new Error("provider unavailable");}
    const already=accepted.get(message.deliveryKey);
    if(already)return {providerMessageId:already};
    const providerMessageId=`msg-${accepted.size+1}`;
    accepted.set(message.deliveryKey,providerMessageId);
    delivered.push({deliveryKey:message.deliveryKey,email:message.email,token:message.token});
    return {providerMessageId};
  }};
  return {delivered,attempts,accepted,sender,failNext(n:number){failures=n;}};
}

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  return {sql,db,accounts};
}

const intentFor=(requestedAt=2_000,requestId=REQUEST_ID):EmailVerificationRequestIntent=>
  ({kind:"email_verification_request",requestId,accountId:"account-1",requestedAt});

const countOf=(sql:DatabaseSync,q:string)=>Number((sql.prepare(q).get() as {n:number}).n);
const tokens=(sql:DatabaseSync)=>countOf(sql,
  "SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='email_verification'");
const audits=(sql:DatabaseSync)=>countOf(sql,
  "SELECT COUNT(*) AS n FROM audit_events WHERE action='account.email_verification_requested'");
const outboxRows=(sql:DatabaseSync)=>countOf(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox");
const outboxRow=(sql:DatabaseSync,requestId=REQUEST_ID)=>sql.prepare(
  `SELECT state,purpose,attempts,delivery_key AS deliveryKey,envelope_version AS version,
   envelope_key_id AS keyId,envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,
   provider_message_id AS providerMessageId FROM auth_mail_outbox WHERE request_id=?`)
  .get(requestId) as Record<string,unknown>|undefined;

// Crash point B: a failure inside the transaction rolls all three writes back.
test("verification token, audit and outbox commit together or not at all",async()=>{
  const {sql,db}=await setup();
  try {
    let dropped=false;
    const broken=new AccountService({
      prepare:(query:string)=>db.prepare(query),
      async batch<T>(statements:Statement[]) {
        if(!dropped) {dropped=true;sql.exec("DROP TABLE auth_mail_outbox");}
        return db.batch<T>(statements);
      },
    } as Database,ITERATIONS);
    await assert.rejects(broken.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR));
    assert.equal(tokens(sql),0,"a failed transaction must leave no token");
    assert.equal(audits(sql),0,"a failed transaction must leave no audit event");
  } finally {sql.close();}
});

test("a successful preparation commits token, audit and outbox as one unit",async()=>{
  const {sql,accounts}=await setup();
  try {
    assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR),
      {status:"prepared"});
    assert.equal(tokens(sql),1);
    assert.equal(audits(sql),1);
    const row=outboxRow(sql)!;
    assert.equal(row.state,"pending");
    assert.equal(row.purpose,"email_verification");
    assert.equal(row.deliveryKey,`email_verification:${REQUEST_ID}`);
  } finally {sql.close();}
});

// Crash point C: died after commit, before delivery. The retry sends the SAME
// link, which is only possible because it was sealed rather than discarded.
test("a crash after commit leaves a pending row whose retry sends the same link",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR);
    assert.equal(outboxRow(sql)!.state,"pending");

    const provider=fakeProvider();
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender),
      {delivered:1,failed:0,expired:0,cancelled:0});
    assert.equal(outboxRow(sql)!.state,"delivered");
    // The recovered link is the real, working verification link.
    assert.deepEqual(await accounts.verifyEmail(provider.delivered[0].token,2_200),{status:"verified"});
    assert.equal(sql.prepare("SELECT email_verified_at AS v FROM accounts WHERE id='account-1'").get()?.v,2_200);
    assert.equal(sql.prepare("SELECT work_email_verified_at AS w FROM accounts WHERE id='account-1'").get()?.w,null,
      "generic verification must never set the Business work-email flag");
  } finally {sql.close();}
});

// Crash points D and E: provider failure stays retryable; accept-then-crash is
// collapsed by the stable delivery key.
test("provider failure stays retryable and an accept-then-crash is deduplicated",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR);
    const provider=fakeProvider();
    provider.failNext(1);
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender),
      {delivered:0,failed:1,expired:0,cancelled:0});
    assert.equal(outboxRow(sql)!.state,"pending","a provider failure must leave the row retryable");
    assert.equal(outboxRow(sql)!.attempts,1);
    assert.equal(tokens(sql),1,"retrying delivery must not mint another token");

    assert.deepEqual(await accounts.deliverPendingAuthMail(2_200,PROTECTOR,provider.sender),
      {delivered:1,failed:0,expired:0,cancelled:0});
    // Provider accepted, then we lost the local acknowledgement.
    sql.prepare("UPDATE auth_mail_outbox SET state='pending',delivered_at=NULL,provider_message_id=NULL WHERE request_id=?")
      .run(REQUEST_ID);
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_300,PROTECTOR,provider.sender),
      {delivered:1,failed:0,expired:0,cancelled:0});
    assert.deepEqual([...new Set(provider.attempts)],[`email_verification:${REQUEST_ID}`],
      "every retry must present the same stable delivery key");
    assert.equal(provider.delivered.length,1,"the provider must collapse the duplicate");
    assert.equal(provider.accepted.size,1);

    // Crash point F: a delivered row is never picked up again.
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_400,PROTECTOR,provider.sender),
      {delivered:0,failed:0,expired:0,cancelled:0});
  } finally {sql.close();}
});

test("replaying the same request id reuses one logical verification message",async()=>{
  const {sql,accounts}=await setup();
  try {
    assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR),
      {status:"prepared"});
    for(const at of [2_050,2_100])
      assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(intentFor(at),at,PROTECTOR),
        {status:"already_processed"});
    const provider=fakeProvider();
    await accounts.deliverPendingAuthMail(2_200,PROTECTOR,provider.sender);
    await accounts.deliverPendingAuthMail(2_300,PROTECTOR,provider.sender);

    assert.equal(tokens(sql),1,"a replay must not mint a second token");
    assert.equal(audits(sql),1,"a replay must not write a second audit row");
    assert.equal(outboxRows(sql),1,"a replay must not create a second logical message");
    assert.equal(provider.delivered.length,1,"a replay must not send a second mail");
  } finally {sql.close();}
});

test("two distinct verification requests stay independent",async()=>{
  const {sql,accounts}=await setup();
  try {
    for(const requestId of ["queue-verify-alpha01","queue-verify-beta0001"])
      assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(
        intentFor(2_000,requestId),2_000,PROTECTOR),{status:"prepared"});
    const provider=fakeProvider();
    await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender);
    assert.equal(outboxRows(sql),2);
    assert.equal(provider.delivered.length,2);
    assert.notEqual(provider.delivered[0].token,provider.delivered[1].token);
    assert.notEqual(provider.delivered[0].deliveryKey,provider.delivered[1].deliveryKey);
  } finally {sql.close();}
});

test("a disabled or already-verified account is cancelled rather than emailed",async()=>{
  for(const change of ["disabled","verified"] as const) {
    const {sql,accounts}=await setup();
    try {
      await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR);
      if(change==="disabled")sql.prepare("UPDATE accounts SET disabled_at=2050 WHERE id='account-1'").run();
      else sql.prepare("UPDATE accounts SET email_verified_at=2050 WHERE id='account-1'").run();

      const provider=fakeProvider();
      assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender),
        {delivered:0,failed:0,expired:0,cancelled:1},change);
      assert.equal(provider.delivered.length,0,`a ${change} account must not be emailed`);
      assert.equal(outboxRow(sql)!.state,"cancelled");
      // Terminal: a later pass ignores it entirely.
      assert.deepEqual(await accounts.deliverPendingAuthMail(2_200,PROTECTOR,provider.sender),
        {delivered:0,failed:0,expired:0,cancelled:0});
    } finally {sql.close();}
  }
});

test("a consumed verification token is cancelled rather than emailed",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR);
    sql.prepare("UPDATE auth_tokens SET consumed_at=2050 WHERE purpose='email_verification'").run();
    const provider=fakeProvider();
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender),
      {delivered:0,failed:0,expired:0,cancelled:1});
    assert.equal(provider.delivered.length,0);
    assert.equal(outboxRow(sql)!.state,"cancelled");
  } finally {sql.close();}
});

test("an expired verification token is never emailed and goes terminal",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR);
    const expiry=Number((sql.prepare(
      "SELECT expires_at AS e FROM auth_tokens WHERE purpose='email_verification'").get() as {e:number}).e);
    const provider=fakeProvider();
    assert.deepEqual(await accounts.deliverPendingAuthMail(expiry,PROTECTOR,provider.sender),
      {delivered:0,failed:0,expired:1,cancelled:0});
    assert.equal(provider.delivered.length,0,"an expired verification must never reach the provider");
    assert.equal(outboxRow(sql)!.state,"expired");
    assert.equal(outboxRow(sql)!.attempts,0,"expiry is not a delivery failure");
  } finally {sql.close();}
});

test("stale and future-dated verification requests create nothing",async()=>{
  const {sql,accounts}=await setup();
  try {
    assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(
      intentFor(),2_000+MAX_VERIFICATION_REQUEST_AGE_MS+1,PROTECTOR),{status:"discarded"});
    assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(intentFor(9_000),8_000,PROTECTOR),
      {status:"discarded"});
    assert.equal(tokens(sql),0);
    assert.equal(audits(sql),0);
    assert.equal(outboxRows(sql),0);
    // Exactly at the deadline it is still honoured, so a slightly slow queue
    // does not silently drop real requests.
    assert.deepEqual(await accounts.prepareEmailVerificationFulfilment(
      intentFor(),2_000+MAX_VERIFICATION_REQUEST_AGE_MS,PROTECTOR),{status:"prepared"});
    assert.equal(outboxRows(sql),1);
  } finally {sql.close();}
});

test("the verification outbox stores an encrypted envelope, never the link",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR);
    const provider=fakeProvider();
    await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender);
    const link=provider.delivered[0].token;
    const secret=link.split(".").slice(1).join(".");

    let scanned=0;
    for(const {name} of sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]) {
      if(name.startsWith("sqlite_"))continue;
      for(const row of sql.prepare(`SELECT * FROM "${name}"`).all() as Record<string,unknown>[])
        for(const [column,value] of Object.entries(row)) {
          scanned++;
          if(typeof value!=="string")continue;
          assert.ok(!value.includes(link),`${name}.${column} stored the plaintext verification link`);
          assert.ok(!value.includes(secret),`${name}.${column} stored the plaintext verification secret`);
        }
    }
    assert.ok(scanned>0,"the scan must actually have inspected stored values");

    const row=outboxRow(sql)!;
    assert.equal(row.version,"v1-aes-256-gcm");
    assert.equal(row.keyId,"test-key-1");
    const envelope={version:String(row.version),keyId:String(row.keyId),
      nonce:String(row.nonce),ciphertext:String(row.ciphertext)};
    assert.ok(await PROTECTOR.open(envelope,REQUEST_ID),"the right key and context must open it");
    // Bound to its request id, so an envelope cannot be replayed under another.
    assert.equal(await PROTECTOR.open(envelope,"a-different-request0"),null);
    const wrongKey=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(9));
    assert.equal(await wrongKey.open(envelope,REQUEST_ID),null,"a wrong key must not open it");
  } finally {sql.close();}
});

test("a malformed verification envelope is parked without calling the provider",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR);
    const sealed=await PROTECTOR.seal("not json at all",REQUEST_ID);
    sql.prepare("UPDATE auth_mail_outbox SET envelope_nonce=?,envelope_ciphertext=? WHERE request_id=?")
      .run(sealed.nonce,sealed.ciphertext,REQUEST_ID);

    const provider=fakeProvider();
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender),
      {delivered:0,failed:1,expired:0,cancelled:0});
    assert.equal(provider.delivered.length,0,"a malformed payload must never reach the provider");
    assert.equal(outboxRow(sql)!.state,"failed");
    assert.equal(tokens(sql),1,"a parked row must not cause a replacement token");
    // Terminal: not retried.
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_200,PROTECTOR,provider.sender),
      {delivered:0,failed:0,expired:0,cancelled:0});
  } finally {sql.close();}
});

test("reset and verification rows drain together without interfering",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(intentFor(),2_000,PROTECTOR);
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"queue-reset-alongside",email:EMAIL,requestedAt:2_000},
      2_000,PROTECTOR);
    const provider=fakeProvider();
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender),
      {delivered:2,failed:0,expired:0,cancelled:0});
    const keys=provider.delivered.map(message=>message.deliveryKey).sort();
    assert.deepEqual(keys,[`email_verification:${REQUEST_ID}`,"password_reset:queue-reset-alongside"],
      "each stream keeps its own delivery key namespace");
    assert.equal(outboxRow(sql)!.state,"delivered");
    assert.equal(outboxRow(sql,"queue-reset-alongside")!.state,"delivered");
  } finally {sql.close();}
});

// Review round 6: both streams share one table, so a password change must not
// reach across and kill a verification message it has nothing to do with.
test("a password change cancels reset mail but leaves verification mail deliverable",async()=>{
  const {sql,accounts}=await setup();
  try {
    const signedIn=await accounts.signIn({email:EMAIL,password:PASSWORD},1_500);
    assert.equal(signedIn.status,"authenticated");
    const session=signedIn as Extract<typeof signedIn,{status:"authenticated"}>;

    await accounts.prepareEmailVerificationFulfilment(intentFor(2_000),2_000,PROTECTOR);
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"queue-reset-before-pw",email:EMAIL,requestedAt:2_000},
      2_000,PROTECTOR);
    assert.equal(outboxRow(sql)!.state,"pending");
    assert.equal(outboxRow(sql,"queue-reset-before-pw")!.state,"pending");

    assert.deepEqual(await accounts.changePassword(
      {sessionId:session.sessionId,accountId:"account-1",email:EMAIL,expiresAt:session.expiresAt,platformRole:"user" as const},
      PASSWORD,"an entirely different passphrase",2_100),{status:"changed"});

    // The reset stream is invalidated, as it should be.
    assert.equal(outboxRow(sql,"queue-reset-before-pw")!.state,"cancelled");
    assert.notEqual(sql.prepare(
      "SELECT consumed_at AS c FROM auth_tokens WHERE purpose='password_reset'").get()?.c,null);

    // The verification stream is untouched: token still live, row still pending.
    assert.equal(sql.prepare(
      "SELECT consumed_at AS c FROM auth_tokens WHERE purpose='email_verification'").get()?.c,null,
      "a password change must not consume a verification token");
    assert.equal(outboxRow(sql)!.state,"pending",
      "a password change must not cancel pending verification mail");

    // And it still delivers a link that actually verifies the account.
    const provider=fakeProvider();
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_200,PROTECTOR,provider.sender),
      {delivered:1,failed:0,expired:0,cancelled:0});
    assert.equal(provider.delivered.length,1);
    assert.deepEqual(await accounts.verifyEmail(provider.delivered[0].token,2_300),{status:"verified"});
    assert.equal(sql.prepare("SELECT email_verified_at AS v FROM accounts WHERE id='account-1'").get()?.v,2_300);
    assert.equal(sql.prepare("SELECT work_email_verified_at AS w FROM accounts WHERE id='account-1'").get()?.w,null);
  } finally {sql.close();}
});
