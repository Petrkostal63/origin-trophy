import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  AccountService, MAX_RESET_REQUEST_AGE_MS, type PasswordResetRequestIntent, type ResetMailSender,
} from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { parseToken } from "../lib/auth/tokens.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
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

/** Fires `intercept` once, just before the next transaction opens. */
function racingAdapter(sql:DatabaseSync,intercept:()=>void):Database {
  const inner=adapter(sql);
  let fired=false;
  return {
    prepare:(query:string)=>inner.prepare(query),
    async batch<T>(statements:Statement[]) {
      if(!fired) {fired=true;intercept();}
      return inner.batch<T>(statements);
    },
  };
}

const ITERATIONS=MINIMUM_ITERATIONS;
const EMAIL="founder@example.test";
const OTHER="other@example.test";
const PASSWORD="correct horse battery staple";
const NEW_PASSWORD="an entirely different passphrase";
const REQUEST_ID="queue-crash-request01";

// Runtime-injected key. Production key material and provider wiring are P0.4.
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

/**
 * An idempotent fake provider. Accepted sends are keyed by deliveryKey, which is
 * what lets a test simulate "provider accepted, then we crashed before recording
 * it" and show that the unavoidable resend collapses into one real message.
 */
function fakeProvider() {
  const delivered:{deliveryKey:string;email:string;token:string;expiresAt:number}[]=[];
  const attempts:string[]=[];
  const accepted=new Map<string,string>();
  let failures=0;
  const sender:ResetMailSender={async send(message) {
    attempts.push(message.deliveryKey);
    if(failures>0) {failures--;throw new Error("provider unavailable");}
    const already=accepted.get(message.deliveryKey);
    if(already)return {providerMessageId:already};
    const providerMessageId=`msg-${accepted.size+1}`;
    accepted.set(message.deliveryKey,providerMessageId);
    delivered.push({...message});
    return {providerMessageId};
  }};
  return {delivered,attempts,accepted,sender,failNext(n:number){failures=n;}};
}

async function seed(sql:DatabaseSync,accounts:AccountService) {
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  await accounts.signUp({email:OTHER,password:PASSWORD},1_000,"account-2");
}

function setup() {
  const sql=migratedDatabase();
  return {sql,accounts:new AccountService(adapter(sql),ITERATIONS)};
}

function outboxRow(sql:DatabaseSync,requestId:string) {
  return sql.prepare(`SELECT id,state,attempts,delivery_key AS deliveryKey,token_id AS tokenId,
    envelope_ciphertext AS ciphertext,envelope_nonce AS nonce,envelope_key_id AS keyId,
    envelope_version AS version,delivered_at AS deliveredAt,provider_message_id AS providerMessageId
    FROM password_reset_outbox WHERE request_id=?`).get(requestId) as Record<string,unknown>|undefined;
}

const intentFor=(requestedAt=2_000,requestId=REQUEST_ID,email=EMAIL):PasswordResetRequestIntent=>
  ({kind:"password_reset_request",requestId,email,requestedAt});

const countOf=(sql:DatabaseSync,query:string)=>Number((sql.prepare(query).get() as {n:number}).n);
const resetTokens=(sql:DatabaseSync)=>countOf(sql,"SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'");
const resetAudits=(sql:DatabaseSync)=>countOf(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_reset_requested'");

// Crash point B: a failure inside the transaction rolls all three writes back.
test("token, audit and outbox commit together or not at all",async()=>{
  const sql=migratedDatabase();
  try {
    await seed(sql,new AccountService(adapter(sql),ITERATIONS));
    // Break the third statement's table so the batch cannot commit.
    const broken=new AccountService(racingAdapter(sql,()=>{sql.exec("DROP TABLE password_reset_outbox");}),ITERATIONS);
    await assert.rejects(broken.preparePasswordResetFulfilment(intentFor(),2_000,PROTECTOR));
    assert.equal(resetTokens(sql),0,"a failed transaction must leave no token");
    assert.equal(resetAudits(sql),0,"a failed transaction must leave no audit event");
  } finally {sql.close();}
});

test("a successful preparation commits token, audit and outbox as one unit",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    assert.deepEqual(await accounts.preparePasswordResetFulfilment(intentFor(),2_000,PROTECTOR),{status:"prepared"});
    const token=sql.prepare("SELECT id,request_id AS requestId FROM auth_tokens WHERE purpose='password_reset'").get() as Record<string,unknown>;
    const row=outboxRow(sql,REQUEST_ID)!;
    assert.equal(token.requestId,REQUEST_ID);
    assert.equal(row.state,"pending");
    assert.equal(row.tokenId,token.id,"the outbox row must point at the token committed with it");
    assert.equal(row.deliveryKey,`password_reset:${REQUEST_ID}`);
    assert.equal(resetAudits(sql),1);
  } finally {sql.close();}
});

// Crash point C: died after commit, before delivery. The pending row survives
// and the retry sends the SAME link, which only works because it was sealed.
test("a crash after commit leaves a pending outbox whose retry sends the same link",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    await accounts.preparePasswordResetFulfilment(intentFor(),2_000,PROTECTOR);
    assert.equal(outboxRow(sql,REQUEST_ID)!.state,"pending");

    const provider=fakeProvider();
    assert.deepEqual(await accounts.deliverPendingPasswordResets(2_100,PROTECTOR,provider.sender),{delivered:1,failed:0});
    const row=outboxRow(sql,REQUEST_ID)!;
    assert.equal(row.state,"delivered");
    assert.equal(row.deliveredAt,2_100);
    assert.equal(row.providerMessageId,"msg-1");
    // The recovered link is a real, working reset link.
    assert.deepEqual(await accounts.completePasswordReset(provider.delivered[0].token,NEW_PASSWORD,2_200),{status:"reset"});
  } finally {sql.close();}
});

// Crash point D: the provider fails; the row stays retryable and mints nothing.
test("a provider failure leaves the outbox retryable and never mints a second token",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    await accounts.preparePasswordResetFulfilment(intentFor(),2_000,PROTECTOR);
    const provider=fakeProvider();
    provider.failNext(2);
    assert.deepEqual(await accounts.deliverPendingPasswordResets(2_100,PROTECTOR,provider.sender),{delivered:0,failed:1});
    assert.deepEqual(await accounts.deliverPendingPasswordResets(2_200,PROTECTOR,provider.sender),{delivered:0,failed:1});
    assert.equal(outboxRow(sql,REQUEST_ID)!.state,"pending","a provider failure must leave the row retryable");
    assert.equal(outboxRow(sql,REQUEST_ID)!.attempts,2);
    assert.equal(resetTokens(sql),1,"retrying delivery must not mint another token");

    assert.deepEqual(await accounts.deliverPendingPasswordResets(2_300,PROTECTOR,provider.sender),{delivered:1,failed:0});
    assert.equal(outboxRow(sql,REQUEST_ID)!.state,"delivered");
    assert.equal(provider.attempts.length,3);
    assert.deepEqual([...new Set(provider.attempts)],[`password_reset:${REQUEST_ID}`],
      "every retry must present the same stable delivery idempotency key");
    assert.equal(provider.delivered.length,1);
  } finally {sql.close();}
});

// Crash point E: the provider accepted, then we died before writing the marker.
// The retry is unavoidable; the stable delivery key is what makes it harmless.
test("a provider accept followed by a local crash is deduplicated on retry",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    await accounts.preparePasswordResetFulfilment(intentFor(),2_000,PROTECTOR);
    const provider=fakeProvider();
    await accounts.deliverPendingPasswordResets(2_100,PROTECTOR,provider.sender);
    // Lose the local acknowledgement after the provider already accepted.
    sql.prepare(`UPDATE password_reset_outbox SET state='pending',delivered_at=NULL,provider_message_id=NULL
      WHERE request_id=?`).run(REQUEST_ID);

    assert.deepEqual(await accounts.deliverPendingPasswordResets(2_200,PROTECTOR,provider.sender),{delivered:1,failed:0});
    assert.equal(provider.attempts.length,2,"the retry must actually reach the provider");
    assert.equal(provider.delivered.length,1,"the provider must collapse the duplicate by delivery key");
    assert.equal(provider.accepted.size,1);
    assert.equal(outboxRow(sql,REQUEST_ID)!.providerMessageId,"msg-1",
      "the retry must resolve to the original provider message");
  } finally {sql.close();}
});

// Crash point F: replay after a completed delivery changes nothing.
test("replaying a request after delivery creates no second token, audit or mail",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const provider=fakeProvider();
    await accounts.preparePasswordResetFulfilment(intentFor(),2_000,PROTECTOR);
    await accounts.deliverPendingPasswordResets(2_100,PROTECTOR,provider.sender);

    for(const at of [2_200,2_300])
      assert.deepEqual(await accounts.preparePasswordResetFulfilment(intentFor(),at,PROTECTOR),{status:"already_processed"});
    await accounts.deliverPendingPasswordResets(2_400,PROTECTOR,provider.sender);

    assert.equal(resetTokens(sql),1);
    assert.equal(countOf(sql,"SELECT COUNT(*) AS n FROM password_reset_outbox"),1);
    assert.equal(resetAudits(sql),1);
    assert.equal(provider.delivered.length,1);
  } finally {sql.close();}
});

test("the outbox stores an encrypted envelope, never the reset link",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    await accounts.preparePasswordResetFulfilment(intentFor(),2_000,PROTECTOR);
    const provider=fakeProvider();
    await accounts.deliverPendingPasswordResets(2_100,PROTECTOR,provider.sender);
    const link=provider.delivered[0].token;
    const {secret}=parseToken(link)!;

    let scanned=0;
    for(const {name} of sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]) {
      if(name.startsWith("sqlite_"))continue;
      for(const row of sql.prepare(`SELECT * FROM "${name}"`).all() as Record<string,unknown>[])
        for(const [column,value] of Object.entries(row)) {
          scanned++;
          if(typeof value!=="string")continue;
          assert.ok(!value.includes(link),`${name}.${column} stored the plaintext reset link`);
          assert.ok(!value.includes(secret),`${name}.${column} stored the plaintext reset secret`);
        }
    }
    assert.ok(scanned>0,"the scan must actually have inspected stored values");

    const row=outboxRow(sql,REQUEST_ID)!;
    assert.equal(row.version,"v1-aes-256-gcm");
    assert.equal(row.keyId,"test-key-1");
    assert.ok(String(row.nonce).length>0,"every envelope carries its own nonce");
    // auth_tokens holds only the digest.
    const stored=sql.prepare("SELECT token_hash AS tokenHash FROM auth_tokens WHERE purpose='password_reset'").get() as {tokenHash:string};
    assert.notEqual(stored.tokenHash,secret);
    assert.ok(!stored.tokenHash.includes(secret));
    // Audit JSON records identifiers only.
    for(const audit of sql.prepare("SELECT details_json AS details FROM audit_events").all() as {details:string}[]) {
      assert.ok(!audit.details.includes(link));
      assert.ok(!audit.details.includes(secret));
    }
  } finally {sql.close();}
});

test("an envelope cannot be opened under the wrong key, context or ciphertext",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    await accounts.preparePasswordResetFulfilment(intentFor(),2_000,PROTECTOR);
    const row=outboxRow(sql,REQUEST_ID)!;
    const envelope={version:String(row.version),keyId:String(row.keyId),
      nonce:String(row.nonce),ciphertext:String(row.ciphertext)};

    assert.ok(await PROTECTOR.open(envelope,REQUEST_ID),"the right key and context must open it");
    assert.equal(await PROTECTOR.open(envelope,"a-different-request0"),null,"the envelope is bound to its request id");
    const wrongKey=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(9));
    assert.equal(await wrongKey.open(envelope,REQUEST_ID),null,"a wrong key must not open it");
    assert.equal(await PROTECTOR.open({...envelope,ciphertext:envelope.ciphertext.replace(/.$/,"A")},REQUEST_ID),null,
      "tampered ciphertext must not open");

    // An unreadable row is parked rather than retried forever, and no token is reissued.
    sql.prepare("UPDATE password_reset_outbox SET envelope_key_id='rotated-away' WHERE request_id=?").run(REQUEST_ID);
    const provider=fakeProvider();
    assert.deepEqual(await accounts.deliverPendingPasswordResets(2_100,PROTECTOR,provider.sender),{delivered:0,failed:1});
    assert.equal(outboxRow(sql,REQUEST_ID)!.state,"failed");
    assert.equal(provider.delivered.length,0);
    assert.equal(resetTokens(sql),1,"a parked row must not cause a replacement token");
  } finally {sql.close();}
});

test("stale, future, unknown, disabled and non-password requests create no outbox row",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    sql.prepare("UPDATE accounts SET disabled_at=1500 WHERE id='account-2'").run();
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at)
      VALUES ('account-3','sso','s','sso@example.test',1000)`).run();

    const cases:[string,PasswordResetRequestIntent,number][]=[
      ["stale",intentFor(2_000,"queue-stale-request001"),2_000+MAX_RESET_REQUEST_AGE_MS+1],
      ["future",intentFor(9_000,"queue-future-request01"),8_000],
      ["unknown",intentFor(2_000,"queue-unknown-request","nobody@example.test"),2_000],
      ["disabled",intentFor(2_000,"queue-disabled-reques",OTHER),2_000],
      ["non-password",intentFor(2_000,"queue-sso-request0001","sso@example.test"),2_000],
    ];
    for(const [label,intent,at] of cases)
      assert.deepEqual(await accounts.preparePasswordResetFulfilment(intent,at,PROTECTOR),{status:"discarded"},label);

    const provider=fakeProvider();
    await accounts.deliverPendingPasswordResets(3_000,PROTECTOR,provider.sender);
    assert.equal(countOf(sql,"SELECT COUNT(*) AS n FROM password_reset_outbox"),0,"no outbox row may exist");
    assert.equal(resetTokens(sql),0);
    assert.equal(resetAudits(sql),0);
    assert.equal(provider.delivered.length,0);
    assert.equal(countOf(sql,"SELECT COUNT(*) AS n FROM accounts"),3,"no account may be invented");
  } finally {sql.close();}
});

test("two distinct request ids stay independent through the outbox",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const provider=fakeProvider();
    for(const requestId of ["queue-independent-01","queue-independent-02"])
      assert.deepEqual(await accounts.preparePasswordResetFulfilment(intentFor(2_000,requestId),2_000,PROTECTOR),
        {status:"prepared"});
    await accounts.deliverPendingPasswordResets(2_100,PROTECTOR,provider.sender);

    assert.equal(countOf(sql,"SELECT COUNT(*) AS n FROM password_reset_outbox"),2);
    assert.equal(provider.delivered.length,2);
    assert.notEqual(provider.delivered[0].token,provider.delivered[1].token);
    assert.notEqual(provider.delivered[0].deliveryKey,provider.delivered[1].deliveryKey);
  } finally {sql.close();}
});
