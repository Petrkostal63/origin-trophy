import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  AccountService, type AuthMailPurpose, type AuthMailSender, type EmailVerificationRequestIntent,
} from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");
  // Historical fixture epochs use an explicit SQL clock. Native-clock handoff tests do not.
  installDatabaseClock(sql,()=>1000);sql.exec("PRAGMA foreign_keys=ON");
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
const VERIFY_REQUEST="queue-verify-purpose1";
const RESET_REQUEST="queue-reset-purpose01";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

/** Records the whole typed message, so the purpose can be asserted directly. */
function recordingProvider() {
  const sent:{purpose:AuthMailPurpose;deliveryKey:string;email:string;token:string;expiresAt:number}[]=[];
  const accepted=new Map<string,string>();
  let failures=0;
  const sender:AuthMailSender={async send(message) {
    if(failures>0) {failures--;throw new Error("provider unavailable");}
    const already=accepted.get(message.deliveryKey);
    if(already)return {providerMessageId:already};
    const providerMessageId=`msg-${accepted.size+1}`;
    accepted.set(message.deliveryKey,providerMessageId);
    sent.push({...message});
    return {providerMessageId};
  }};
  return {sent,accepted,sender,failNext(n:number){failures=n;}};
}

async function setup() {
  const sql=migratedDatabase();
  const accounts=new AccountService(adapter(sql),ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  return {sql,accounts};
}

const verificationIntent=(requestId=VERIFY_REQUEST):EmailVerificationRequestIntent=>
  ({kind:"email_verification_request",requestId,accountId:"account-1",requestedAt:2_000});

// 1
test("a password-reset delivery reaches the sender with purpose password_reset",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:RESET_REQUEST,email:EMAIL,requestedAt:2_000},2_000,PROTECTOR);
    const provider=recordingProvider();
    await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender);
    assert.equal(provider.sent.length,1);
    assert.equal(provider.sent[0].purpose,"password_reset");
    // 3: the idempotency key is unchanged and remains the stable value.
    assert.equal(provider.sent[0].deliveryKey,`password_reset:${RESET_REQUEST}`);
    assert.equal(provider.sent[0].email,EMAIL);
  } finally {sql.close();}
});

// 2
test("a verification delivery reaches the sender with purpose email_verification",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(verificationIntent(),2_000,PROTECTOR);
    const provider=recordingProvider();
    await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender);
    assert.equal(provider.sent.length,1);
    assert.equal(provider.sent[0].purpose,"email_verification");
    assert.equal(provider.sent[0].deliveryKey,`email_verification:${VERIFY_REQUEST}`);
  } finally {sql.close();}
});

// 4
test("both streams drain in one pass and each carries its own purpose",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(verificationIntent(),2_000,PROTECTOR);
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:RESET_REQUEST,email:EMAIL,requestedAt:2_000},2_000,PROTECTOR);

    const provider=recordingProvider();
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender),
      {delivered:2,failed:0,expired:0,cancelled:0});
    const byPurpose=new Map(provider.sent.map(message=>[message.purpose,message]));
    assert.equal(byPurpose.size,2,"each purpose must appear exactly once");
    // The purpose comes from the durable row, and matches its own key - but the
    // provider never has to read the key to learn it.
    assert.equal(byPurpose.get("password_reset")!.deliveryKey,`password_reset:${RESET_REQUEST}`);
    assert.equal(byPurpose.get("email_verification")!.deliveryKey,`email_verification:${VERIFY_REQUEST}`);
    // The purpose is the durable column, not a substring of the key.
    const rows=sql.prepare("SELECT request_id AS requestId,purpose FROM auth_mail_outbox").all() as
      {requestId:string;purpose:string}[];
    for(const row of rows)
      assert.equal(byPurpose.get(row.purpose as AuthMailPurpose)!.deliveryKey.startsWith(row.purpose),true);
  } finally {sql.close();}
});

// 5
test("adding the purpose leaves retry and provider idempotency unchanged",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(verificationIntent(),2_000,PROTECTOR);
    const provider=recordingProvider();
    provider.failNext(1);
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender),
      {delivered:0,failed:1,expired:0,cancelled:0});
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_200,PROTECTOR,provider.sender),
      {delivered:1,failed:0,expired:0,cancelled:0});

    // Provider accepted, then the local mark was lost; the resend collapses.
    sql.prepare(`UPDATE auth_mail_outbox SET state='pending',delivered_at=NULL,provider_message_id=NULL
      WHERE request_id=?`).run(VERIFY_REQUEST);
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_300,PROTECTOR,provider.sender),
      {delivered:1,failed:0,expired:0,cancelled:0});
    assert.equal(provider.accepted.size,1,"the provider still deduplicates on the unchanged delivery key");
    assert.equal(provider.sent.length,1);
    assert.equal(provider.sent[0].purpose,"email_verification");
  } finally {sql.close();}
});

test("an unrecognised outbox purpose cannot be stored in the first place",async()=>{
  const {sql,accounts}=await setup();
  try {
    await accounts.prepareEmailVerificationFulfilment(verificationIntent(),2_000,PROTECTOR);
    // The database itself refuses a purpose outside the known set, which is the
    // primary guarantee: the delivery worker can never be handed a row whose
    // purpose it would have to guess at. The matching check in
    // deliverPendingAuthMail is the second line, for the day this CHECK is
    // widened to add a purpose an older deployment does not yet understand.
    assert.throws(()=>sql.prepare("UPDATE auth_mail_outbox SET purpose='something_new' WHERE request_id=?")
      .run(VERIFY_REQUEST),/CHECK constraint/i);
    assert.throws(()=>sql.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,
      recipient_email,delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,
      state,attempts,created_at,updated_at)
      VALUES ('x','queue-unknown-purpose','marketing','account-1','t','a@b.test','k','v','kid','n','c','pending',0,1,1)`)
      .run(),/CHECK constraint/i);

    // The row that does exist still delivers with its real, typed purpose.
    const provider=recordingProvider();
    await accounts.deliverPendingAuthMail(2_100,PROTECTOR,provider.sender);
    assert.equal(provider.sent.length,1);
    assert.equal(provider.sent[0].purpose,"email_verification");
  } finally {sql.close();}
});

// The service owns its durability contract, not just the route in front of it.
test("a request with no scheduler reports delivery_unavailable, never success",async()=>{
  const {sql,accounts}=await setup();
  try {
    assert.deepEqual(await accounts.requestEmailVerification("account-1",2_000),
      {status:"delivery_unavailable"});
    assert.deepEqual(await accounts.requestPasswordReset(EMAIL,2_000),
      {status:"delivery_unavailable"});
    // Still nothing account-dependent behind either decision.
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens").get()?.n,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_mail_outbox").get()?.n,0);
    assert.equal(sql.prepare(`SELECT COUNT(*) AS n FROM audit_events
      WHERE action IN ('account.password_reset_requested','account.email_verification_requested')`).get()?.n,0);
    // A malformed address stays a neutral no-op: nothing to deliver, and the
    // shape of an address is not account information.
    assert.deepEqual(await accounts.requestPasswordReset("not-an-email",2_000),{status:"reset_requested"});
  } finally {sql.close();}
});
