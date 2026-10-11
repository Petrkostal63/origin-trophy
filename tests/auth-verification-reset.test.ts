import {installDatabaseClock} from './helpers/database-clock.ts';
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  AccountService, MAX_RESET_REQUEST_AGE_MS, type EmailVerificationRequestIntent, type DeliveryIntent, type MailIntentSink,
  type PasswordResetRequestIntent, type AuthMailSender, type ResetRequestScheduler,
} from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { SessionService } from "../lib/auth/session.ts";
import { AuthTokenService, parseToken } from "../lib/auth/tokens.ts";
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

/** Fires `intercept` once, just before the consuming transaction opens. */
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

// Runtime-injected key; production key material and provider wiring are P0.4.
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

/**
 * Doubles as the email-verification sink and as an idempotent mail provider.
 * Keying accepted sends by deliveryKey is what lets a test simulate "provider
 * accepted, then we crashed before recording it" and show the resend collapses.
 */
function capture() {
  const delivered:{deliveryKey:string;email:string;token:string;expiresAt:number}[]=[];
  const attempts:string[]=[];
  const accepted=new Map<string,string>();
  let failures=0;
  const deliver:MailIntentSink={deliver:async (intent:DeliveryIntent)=>{
    delivered.push({deliveryKey:"verification",email:intent.email,token:intent.token,expiresAt:intent.expiresAt});
  }};
  const sender:AuthMailSender={async send(message) {
    attempts.push(message.deliveryKey);
    if(failures>0) {failures--;throw new Error("provider unavailable");}
    const already=accepted.get(message.deliveryKey);
    if(already)return {providerMessageId:already};
    const providerMessageId=`msg-${accepted.size+1}`;
    accepted.set(message.deliveryKey,providerMessageId);
    delivered.push({deliveryKey:message.deliveryKey,email:message.email,token:message.token,expiresAt:message.expiresAt});
    return {providerMessageId};
  }};
  return {delivered,attempts,accepted,deliver,sender,failNext(n:number){failures=n;}};
}

/** Records what the request path scheduled, and can replay it through fulfilment. */
function scheduling() {
  const scheduled:PasswordResetRequestIntent[]=[];
  const scheduler:ResetRequestScheduler={schedule:async intent=>{scheduled.push(intent);}};
  return {scheduled,scheduler};
}

/**
 * Drives a verification the way production will: the request schedules a generic
 * intent, then a worker fulfils it and hands the mail to the sink.
 */
async function requestVerification(accounts:AccountService,accountId:string,now:number,
  mail:ReturnType<typeof capture>) {
  const scheduled:EmailVerificationRequestIntent[]=[];
  const result=await accounts.requestEmailVerification(accountId,now,
    {schedule:async intent=>{scheduled.push(intent);}});
  for(const intent of scheduled)await accounts.prepareEmailVerificationFulfilment(intent,now,PROTECTOR);
  await accounts.deliverPendingAuthMail(now,PROTECTOR,mail.sender);
  return result;
}

/**
 * Drives a reset the way production will: the request schedules a generic
 * intent, then a worker fulfils it. Returns the request-side response, so tests
 * still assert on exactly what a caller would see.
 */
async function requestReset(accounts:AccountService,email:string,now:number,mail:ReturnType<typeof capture>) {
  const {scheduled,scheduler}=scheduling();
  const result=await accounts.requestPasswordReset(email,now,scheduler);
  for(const intent of scheduled)await accounts.preparePasswordResetFulfilment(intent,now,PROTECTOR);
  await accounts.deliverPendingAuthMail(now,PROTECTOR,mail.sender);
  return result;
}

async function seed(sql:DatabaseSync,accounts:AccountService) {
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  await accounts.signUp({email:OTHER,password:PASSWORD},1_000,"account-2");
  return sql;
}

function setup() {
  const sql=migratedDatabase();
  return {sql,accounts:new AccountService(adapter(sql),ITERATIONS),
    sessions:new SessionService(adapter(sql)),tokens:new AuthTokenService(adapter(sql))};
}

// 1, 3, 5
test("an email-verification token verifies once, cannot be replayed, and never grants work-domain standing",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const mail=capture(),delivered=mail.delivered;
    assert.deepEqual(await requestVerification(accounts,"account-1",2_000,mail),{status:"verification_sent"});
    assert.equal(delivered.length,1);

    assert.deepEqual(await accounts.verifyEmail(delivered[0].token,3_000),{status:"verified"});
    const account=sql.prepare("SELECT email_verified_at AS emailVerifiedAt,work_email_verified_at AS workVerifiedAt FROM accounts WHERE id='account-1'").get() as Record<string,unknown>;
    assert.equal(account.emailVerifiedAt,3_000);
    // The whole point of the separate column: confirming a personal address must
    // not confer the company-domain standing that Business authorization gates on.
    assert.equal(account.workVerifiedAt,null,"generic verification must not set work_email_verified_at");

    // Single use: the same token is dead afterwards.
    assert.deepEqual(await accounts.verifyEmail(delivered[0].token,4_000),{status:"rejected"});
    assert.equal(sql.prepare("SELECT consumed_at AS consumedAt FROM auth_tokens WHERE account_id='account-1'").get()?.consumedAt,3_000);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.email_verified'").get()?.n,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.email_verification_requested'").get()?.n,1);
  } finally {sql.close();}
});

// 2
test("an expired verification token fails closed and stays unconsumed",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const mail=capture(),delivered=mail.delivered;
    await requestVerification(accounts,"account-1",2_000,mail);
    const expiry=delivered[0].expiresAt;
    assert.deepEqual(await accounts.verifyEmail(delivered[0].token,expiry),{status:"rejected"});
    assert.deepEqual(await accounts.verifyEmail(delivered[0].token,expiry+1),{status:"rejected"});
    assert.equal(sql.prepare("SELECT email_verified_at AS v FROM accounts WHERE id='account-1'").get()?.v,null);
    assert.equal(sql.prepare("SELECT consumed_at AS c FROM auth_tokens").get()?.c,null,
      "an expired token must not be marked consumed by a failed attempt");
    // Still valid one millisecond earlier, so the boundary is the only difference.
    assert.deepEqual(await accounts.verifyEmail(delivered[0].token,expiry-1),{status:"verified"});
  } finally {sql.close();}
});

// 4
test("a concurrent second verification cannot consume the same token twice",async()=>{
  const sql=migratedDatabase();
  try {
    const plain=new AccountService(adapter(sql),ITERATIONS);
    await seed(sql,plain);
    const mail=capture(),delivered=mail.delivered;
    await requestVerification(plain,"account-1",2_000,mail);
    const token=delivered[0].token;

    // A competing consumption commits between inspect() and the transaction.
    const racing=new AccountService(racingAdapter(sql,()=>{
      sql.prepare("UPDATE auth_tokens SET consumed_at=2500 WHERE consumed_at IS NULL").run();
    }),ITERATIONS);
    assert.deepEqual(await racing.verifyEmail(token,3_000),{status:"rejected"},
      "the loser of a double consumption must not report success");
    assert.equal(sql.prepare("SELECT consumed_at AS c FROM auth_tokens").get()?.c,2_500,
      "the winner's consumption timestamp must stand");
    assert.equal(sql.prepare("SELECT email_verified_at AS v FROM accounts WHERE id='account-1'").get()?.v,null,
      "the losing transaction must leave no partial effect");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.email_verified'").get()?.n,0);
  } finally {sql.close();}
});

// 6
test("a password-reset request is neutral for known, unknown, disabled and malformed addresses",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const neutral={status:"reset_requested"};
    const mail=capture(),delivered=mail.delivered;
    assert.deepEqual(await requestReset(accounts,EMAIL,2_000,mail),neutral);
    assert.deepEqual(await requestReset(accounts,"nobody@example.test",2_000,mail),neutral);
    assert.deepEqual(await requestReset(accounts,"not-an-email",2_000,mail),neutral);
    assert.deepEqual(await requestReset(accounts,"",2_000,mail),neutral);

    sql.prepare("UPDATE accounts SET disabled_at=2100 WHERE id='account-2'").run();
    assert.deepEqual(await requestReset(accounts,OTHER,2_200,mail),neutral);

    // Only the genuine, enabled account produced a token; the response never said so.
    assert.equal(delivered.length,1);
    assert.equal(delivered[0].email,EMAIL);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'").get()?.n,1);
  } finally {sql.close();}
});

// 7, 11, 12, 13, 14
test("a reset token works once, replaces the credential and revokes every session",async()=>{
  const {sql,accounts,sessions}=setup();
  try {
    await seed(sql,accounts);
    const first=await accounts.signIn({email:EMAIL,password:PASSWORD},1_500);
    const second=await accounts.signIn({email:EMAIL,password:PASSWORD},1_501);
    assert.equal(first.status,"authenticated");assert.equal(second.status,"authenticated");
    const tokens=[first,second] as Extract<typeof first,{status:"authenticated"}>[];
    const before=sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get() as {hash:string};

    const mail=capture(),delivered=mail.delivered;
    await requestReset(accounts,EMAIL,2_000,mail);
    assert.deepEqual(await accounts.completePasswordReset(delivered[0].token,NEW_PASSWORD,3_000),{status:"reset"});

    const after=sql.prepare("SELECT hash,updated_at AS updatedAt FROM account_credentials WHERE account_id='account-1'").get() as Record<string,unknown>;
    assert.notEqual(after.hash,before.hash,"the stored credential must actually change");
    assert.equal(after.updatedAt,3_000);
    assert.deepEqual(await accounts.signIn({email:EMAIL,password:PASSWORD},4_000),{status:"rejected"},"the old password must stop working");
    const renewed=await accounts.signIn({email:EMAIL,password:NEW_PASSWORD},4_000);
    assert.equal(renewed.status,"authenticated","the new password must work");

    for(const session of tokens)
      assert.equal(await sessions.resolve(session.token,4_100),null,"every pre-reset session must be revoked");
    assert.equal(sql.prepare(`SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_reason='password_changed'`).get()?.n,2);

    // Single use, and the audit trail records both facts.
    assert.deepEqual(await accounts.completePasswordReset(delivered[0].token,"yet another passphrase",5_000),{status:"rejected"});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_reset_completed'").get()?.n,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.sessions_revoked'").get()?.n,1);
  } finally {sql.close();}
});

// 8, 9, 18
test("expired, consumed and malformed reset tokens all fail closed without side effects",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const mail=capture(),delivered=mail.delivered;
    await requestReset(accounts,EMAIL,2_000,mail);
    const {token,expiresAt}=delivered[0];
    const original=sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get() as {hash:string};

    assert.deepEqual(await accounts.completePasswordReset(token,NEW_PASSWORD,expiresAt),{status:"rejected"});
    assert.deepEqual(await accounts.completePasswordReset(token,NEW_PASSWORD,expiresAt+1),{status:"rejected"});
    const {id,secret}=parseToken(token)!;
    for(const malformed of ["",".","no-separator",`${id}.`,`.${secret}`,`${id}.${secret}!`,`${id}.${secret} `,
      "../../etc/passwd",`unknown.${secret}`,`${id}.wrong-secret`,null,undefined,42,{},[]])
      assert.deepEqual(await accounts.completePasswordReset(malformed,NEW_PASSWORD,2_500),{status:"rejected"},
        `malformed token ${String(malformed)} must fail closed`);
    // A too-short new password is refused before anything is consumed.
    assert.deepEqual(await accounts.completePasswordReset(token,"short",2_500),{status:"rejected"});

    assert.equal(sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get()?.hash,original.hash);
    assert.equal(sql.prepare("SELECT consumed_at AS c FROM auth_tokens").get()?.c,null,
      "no failed attempt may burn a live token");

    // Consumed: succeeds once, then the same token is dead.
    assert.deepEqual(await accounts.completePasswordReset(token,NEW_PASSWORD,2_500),{status:"reset"});
    assert.deepEqual(await accounts.completePasswordReset(token,"a third passphrase entirely",2_600),{status:"rejected"});
  } finally {sql.close();}
});

// 10, 15
test("a token cannot cross purpose or account boundaries",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const verification=capture(),reset=capture();
    await requestVerification(accounts,"account-1",2_000,verification);
    await requestReset(accounts,EMAIL,2_000,reset);

    // Purpose is matched on consumption, so neither token works as the other.
    assert.deepEqual(await accounts.completePasswordReset(verification.delivered[0].token,NEW_PASSWORD,2_500),{status:"rejected"});
    assert.deepEqual(await accounts.verifyEmail(reset.delivered[0].token,2_500),{status:"rejected"});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE consumed_at IS NOT NULL").get()?.n,0,
      "a wrong-purpose attempt must not consume the token");

    // account-2's reset must not touch account-1, and vice versa.
    const otherReset=capture();
    await requestReset(accounts,OTHER,2_000,otherReset);
    const victimHash=(sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get() as {hash:string}).hash;
    assert.deepEqual(await accounts.completePasswordReset(otherReset.delivered[0].token,NEW_PASSWORD,2_600),{status:"reset"});
    assert.equal(sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get()?.hash,victimHash,
      "resetting one account must not alter another account's credential");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE account_id='account-1' AND consumed_at IS NOT NULL").get()?.n,0);

    // A token belonging to account-2 cannot be redirected by swapping the id.
    const {secret}=parseToken(reset.delivered[0].token)!;
    const foreignId=(sql.prepare("SELECT id FROM auth_tokens WHERE account_id='account-2'").get() as {id:string}).id;
    assert.deepEqual(await accounts.completePasswordReset(`${foreignId}.${secret}`,NEW_PASSWORD,2_700),{status:"rejected"});
  } finally {sql.close();}
});

// A disabled account must not be resurrected by an outstanding token.
test("tokens issued before an account was disabled stop working",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const verification=capture(),reset=capture();
    await requestVerification(accounts,"account-1",2_000,verification);
    await requestReset(accounts,EMAIL,2_000,reset);
    sql.prepare("UPDATE accounts SET disabled_at=2500 WHERE id='account-1'").run();

    assert.deepEqual(await accounts.verifyEmail(verification.delivered[0].token,2_600),{status:"rejected"});
    assert.deepEqual(await accounts.completePasswordReset(reset.delivered[0].token,NEW_PASSWORD,2_600),{status:"rejected"});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE consumed_at IS NOT NULL").get()?.n,0);
    assert.equal(sql.prepare("SELECT email_verified_at AS v FROM accounts WHERE id='account-1'").get()?.v,null);
  } finally {sql.close();}
});

test("an authenticated password change proves the old password and revokes every session",async()=>{
  const {sql,accounts,sessions}=setup();
  try {
    await seed(sql,accounts);
    const signedIn=await accounts.signIn({email:EMAIL,password:PASSWORD},1_500);
    assert.equal(signedIn.status,"authenticated");
    const session=signedIn as Extract<typeof signedIn,{status:"authenticated"}>;
    const identity={sessionId:session.sessionId,accountId:"account-1",email:EMAIL,expiresAt:session.expiresAt,platformRole:"user" as const};

    assert.deepEqual(await accounts.changePassword(identity,"the wrong current password",NEW_PASSWORD,2_000),{status:"rejected"});
    assert.deepEqual(await accounts.changePassword(identity,PASSWORD,"short",2_000),{status:"rejected"});
    assert.ok(await sessions.resolve(session.token,2_100),"a refused change must not revoke anything");

    assert.deepEqual(await accounts.changePassword(identity,PASSWORD,NEW_PASSWORD,2_200),{status:"changed"});
    assert.equal(await sessions.resolve(session.token,2_300),null,"the changing session is revoked too");
    assert.deepEqual(await accounts.signIn({email:EMAIL,password:PASSWORD},2_400),{status:"rejected"});
    assert.equal((await accounts.signIn({email:EMAIL,password:NEW_PASSWORD},2_400)).status,"authenticated");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_changed'").get()?.n,1);
  } finally {sql.close();}
});

// A completed reset must also close every other outstanding reset token.
test("completing a reset invalidates the account's other outstanding reset tokens",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const first=capture(),second=capture();
    await requestReset(accounts,EMAIL,2_000,first);
    await requestReset(accounts,EMAIL,2_100,second);
    assert.deepEqual(await accounts.completePasswordReset(second.delivered[0].token,NEW_PASSWORD,2_200),{status:"reset"});
    assert.deepEqual(await accounts.completePasswordReset(first.delivered[0].token,"a third passphrase entirely",2_300),
      {status:"rejected"},"an older outstanding reset token must not survive a completed reset");
  } finally {sql.close();}
});

// Review blocker 1: account-enabled state used to be read before the consuming
// transaction, so an account disabled in the window between that check and the
// batch would still have its verification committed. The state is now part of
// the same guard the consumption is under.
test("an account disabled between inspection and the transaction cannot be verified",async()=>{
  const sql=migratedDatabase();
  try {
    const plain=new AccountService(adapter(sql),ITERATIONS);
    await seed(sql,plain);
    const mail=capture(),delivered=mail.delivered;
    await requestVerification(plain,"account-1",2_000,mail);

    // Disabled after the token is inspected, immediately before the batch opens.
    const racing=new AccountService(racingAdapter(sql,()=>{
      sql.prepare("UPDATE accounts SET disabled_at=2500 WHERE id='account-1'").run();
    }),ITERATIONS);
    assert.deepEqual(await racing.verifyEmail(delivered[0].token,3_000),{status:"rejected"});

    assert.equal(sql.prepare("SELECT email_verified_at AS v FROM accounts WHERE id='account-1'").get()?.v,null,
      "verification must not apply to an account disabled mid-flight");
    assert.equal(sql.prepare("SELECT consumed_at AS c FROM auth_tokens").get()?.c,null,
      "a rejected verification must leave the token unconsumed");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.email_verified'").get()?.n,0,
      "no dependent audit row may partially apply");

    // Re-enabling makes the same token usable again, proving the rejection was
    // the invariant and not an incidental token burn.
    sql.prepare("UPDATE accounts SET disabled_at=NULL WHERE id='account-1'").run();
    assert.deepEqual(await plain.verifyEmail(delivered[0].token,3_100),{status:"verified"});
  } finally {sql.close();}
});

// Review blocker 1, the higher-value half: the same race on a credential change.
test("an account disabled between inspection and the transaction cannot have its password reset",async()=>{
  const sql=migratedDatabase();
  try {
    const plain=new AccountService(adapter(sql),ITERATIONS);
    await seed(sql,plain);
    const signedIn=await plain.signIn({email:EMAIL,password:PASSWORD},1_500);
    assert.equal(signedIn.status,"authenticated");
    const mail=capture(),delivered=mail.delivered;
    await requestReset(plain,EMAIL,2_000,mail);
    const before=sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get() as {hash:string};

    const racing=new AccountService(racingAdapter(sql,()=>{
      sql.prepare("UPDATE accounts SET disabled_at=2500 WHERE id='account-1'").run();
    }),ITERATIONS);
    assert.deepEqual(await racing.completePasswordReset(delivered[0].token,NEW_PASSWORD,3_000),{status:"rejected"});

    assert.equal(sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get()?.hash,before.hash,
      "the credential must not change for an account disabled mid-flight");
    assert.equal(sql.prepare("SELECT consumed_at AS c FROM auth_tokens WHERE purpose='password_reset'").get()?.c,null,
      "a rejected reset must leave the token unconsumed");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_reason='password_changed'").get()?.n,0,
      "no session may be revoked by a rejected reset");
    for(const action of ["account.password_reset_completed","account.sessions_revoked"])
      assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action=?").get(action)?.n,0,
        `${action} must not be written by a rejected reset`);
    // The old password still works once the account is re-enabled.
    sql.prepare("UPDATE accounts SET disabled_at=NULL WHERE id='account-1'").run();
    assert.equal((await plain.signIn({email:EMAIL,password:PASSWORD},3_100)).status,"authenticated");
  } finally {sql.close();}
});

// Review blocker 2: the known-account path used to do materially more
// synchronous work, including awaiting delivery, which becomes a timing oracle
// once real mail is connected. Delivery is now a non-blocking hand-off the
// service never awaits, and the secret is generated on every path.
test("known and unknown addresses traverse an identical request-side contract",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    sql.prepare("UPDATE accounts SET disabled_at=1500 WHERE id='account-2'").run();

    // Every syntactically valid address schedules exactly one generic intent,
    // and the intents are indistinguishable apart from the address the requester
    // supplied. Nothing about account existence is resolved here.
    const observed=[];
    for(const address of [EMAIL,"nobody@example.test",OTHER]) {
      const {scheduled,scheduler}=scheduling();
      const before=sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens").get()?.n;
      const response=await accounts.requestPasswordReset(address,2_000,scheduler);
      const after=sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens").get()?.n;
      assert.deepEqual(response,{status:"reset_requested"});
      assert.equal(scheduled.length,1,`${address} must schedule exactly one intent`);
      assert.deepEqual(Object.keys(scheduled[0]).sort(),["email","kind","requestId","requestedAt"]);
      assert.equal(scheduled[0].kind,"password_reset_request");
      // Random per request, and never derived from the address, so it cannot be
      // precomputed or correlated back to a mailbox.
      assert.match(scheduled[0].requestId,/^[A-Za-z0-9_-]{16,}$/);
      assert.ok(!scheduled[0].requestId.includes(address));
      // The request path writes nothing at all, so there is no account-dependent
      // database work left whose cost could differ on an edge store.
      assert.equal(after,before,`${address} must create no token on the request path`);
      observed.push({response,keys:Object.keys(scheduled[0]).sort()});
    }
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_reset_requested'").get()?.n,0,
      "the request path must write no account-specific audit event");
    assert.equal(JSON.stringify(observed[0]),JSON.stringify(observed[1]));
    assert.equal(JSON.stringify(observed[1]),JSON.stringify(observed[2]));

    // A malformed address is rejected by validation, not by account lookup.
    const malformed=scheduling();
    assert.deepEqual(await accounts.requestPasswordReset("not-an-email",2_000,malformed.scheduler),{status:"reset_requested"});
    assert.equal(malformed.scheduled.length,0);
  } finally {sql.close();}
});

test("only a real enabled password account produces a token during fulfilment",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    sql.prepare("UPDATE accounts SET disabled_at=1500 WHERE id='account-2'").run();
    // An account with no password credential at all, e.g. a future SSO identity.
    sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at) VALUES ('account-3','sso','s','sso@example.test',1000)").run();
    const mail=capture();

    const outcomes:Record<string,string>={};
    for(const address of [EMAIL,"nobody@example.test",OTHER,"sso@example.test"]) {
      const result=await accounts.preparePasswordResetFulfilment(
        {kind:"password_reset_request",requestId:`req-${address.replace(/[^A-Za-z0-9]/g,"-")}-padding`,email:address,requestedAt:2_000},2_000,PROTECTOR);
      outcomes[address]=result.status;
    }
    assert.equal(outcomes[EMAIL],"prepared");
    assert.equal(outcomes["nobody@example.test"],"discarded","an unknown address must be discarded silently");
    assert.equal(outcomes[OTHER],"discarded","a disabled account must be discarded silently");
    assert.equal(outcomes["sso@example.test"],"discarded","an account without a password credential must be discarded");

    await accounts.deliverPendingAuthMail(2_000,PROTECTOR,mail.sender);
    // Exactly one real token, for the one eligible account, and no fake rows.
    const tokens=(sql.prepare("SELECT account_id AS accountId FROM auth_tokens WHERE purpose='password_reset'").all() as {accountId:string}[])
      .map(row=>row.accountId);
    assert.deepEqual(tokens,["account-1"]);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,3,"fulfilment must never create an account");
    // Only the eligible account got an audit event; discards leave no trace tied
    // to an address, so the audit log itself cannot answer "does this exist?".
    const audits=(sql.prepare("SELECT actor_id AS actorId FROM audit_events WHERE action='account.password_reset_requested'").all() as {actorId:string}[])
      .map(row=>row.actorId);
    assert.deepEqual(audits,["account-1"]);
    assert.equal(mail.delivered.length,1);
    assert.equal(mail.delivered[0].email,EMAIL);
  } finally {sql.close();}
});

// Review round 3: a durable queue is at-least-once, so the same intent can
// arrive more than once and must not mint a second live recovery secret.
test("replaying the same queued request produces at most one token, audit and mail",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const mail=capture();
    const intent:PasswordResetRequestIntent={kind:"password_reset_request",requestId:"queue-req-1-padding0",
      email:EMAIL,requestedAt:2_000};

    assert.deepEqual(await accounts.preparePasswordResetFulfilment(intent,2_000,PROTECTOR),{status:"prepared"});
    // Redelivered twice more, including after the first fulfilment fully settled.
    assert.deepEqual(await accounts.preparePasswordResetFulfilment(intent,2_050,PROTECTOR),{status:"already_processed"});
    assert.deepEqual(await accounts.preparePasswordResetFulfilment(intent,2_900,PROTECTOR),{status:"already_processed"});

    await accounts.deliverPendingAuthMail(2_950,PROTECTOR,mail.sender);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'").get()?.n,1,
      "a replay must not mint a second token");
    assert.equal(mail.delivered.length,1,"a replay must not emit a second mail intent");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_reset_requested'").get()?.n,1,
      "a replay must not write a second account-specific audit event");
    // The one token that exists still works, so de-duplication did not break the flow.
    assert.deepEqual(await accounts.completePasswordReset(mail.delivered[0].token,NEW_PASSWORD,2_950),{status:"reset"});
  } finally {sql.close();}
});

// Two genuine requests are two different requestIds and must stay independent.
test("two distinct reset requests for the same address are fulfilled independently",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const mail=capture();
    for(const requestId of ["queue-req-1-padding0","queue-req-2-padding0"])
      assert.deepEqual(await accounts.preparePasswordResetFulfilment(
        {kind:"password_reset_request",requestId,email:EMAIL,requestedAt:2_000},2_000,PROTECTOR),{status:"prepared"});
    await accounts.deliverPendingAuthMail(2_000,PROTECTOR,mail.sender);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'").get()?.n,2);
    assert.equal(mail.delivered.length,2);
    assert.notEqual(mail.delivered[0].token,mail.delivered[1].token);
    // The newer one works and, per the existing rule, closes the older one.
    assert.deepEqual(await accounts.completePasswordReset(mail.delivered[1].token,NEW_PASSWORD,2_100),{status:"reset"});
    assert.deepEqual(await accounts.completePasswordReset(mail.delivered[0].token,"a third passphrase entirely",2_200),{status:"rejected"});
  } finally {sql.close();}
});

// A message held or retried for too long must not hand out a fresh secret.
test("a stale queued reset request is discarded before any token is created",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const mail=capture();
    const requestedAt=2_000;
    const stale:PasswordResetRequestIntent={kind:"password_reset_request",requestId:"queue-stale-padding0",
      email:EMAIL,requestedAt};

    assert.deepEqual(await accounts.preparePasswordResetFulfilment(stale,requestedAt+MAX_RESET_REQUEST_AGE_MS+1,PROTECTOR),
      {status:"discarded"});
    // A requestedAt in the future is equally untrustworthy.
    assert.deepEqual(await accounts.preparePasswordResetFulfilment(stale,requestedAt-1,PROTECTOR),{status:"discarded"});

    await accounts.deliverPendingAuthMail(3_000,PROTECTOR,mail.sender);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'").get()?.n,0,
      "a stale request must create no token");
    assert.equal(mail.delivered.length,0,"a stale request must emit no mail intent");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_reset_requested'").get()?.n,0,
      "a stale request must write no account-specific audit event");

    // Exactly at the deadline it is still honoured, so the boundary is the only
    // difference and a slightly slow queue does not silently drop real requests.
    assert.deepEqual(await accounts.preparePasswordResetFulfilment(stale,requestedAt+MAX_RESET_REQUEST_AGE_MS,PROTECTOR),
      {status:"prepared"});
    await accounts.deliverPendingAuthMail(requestedAt+MAX_RESET_REQUEST_AGE_MS,PROTECTOR,mail.sender);
    assert.equal(mail.delivered.length,1);
  } finally {sql.close();}
});

// This test previously asserted that a scheduler rejection still produced the
// neutral success result. Review caught that as wrong: keeping the response
// account-independent is necessary but does not make a false success acceptable,
// because the person is told their reset is on the way when nothing was queued.
// Both original guarantees are kept - no oracle, no unhandled rejection - and
// the contract is now stricter, because the failure is actually reported.
test("a failing scheduler is reported without becoming an oracle or an unhandled rejection",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const rejections:unknown[]=[];
    const onRejection=(reason:unknown)=>rejections.push(reason);
    process.on("unhandledRejection",onRejection);
    try {
      // Rejects asynchronously, which a synchronous try/catch around a void
      // callback would have missed entirely.
      const failing:ResetRequestScheduler={schedule:async()=>{throw new Error("scheduler unavailable");}};
      const known=await accounts.requestPasswordReset(EMAIL,2_000,failing);
      const unknown=await accounts.requestPasswordReset("nobody@example.test",2_000,failing);
      // Reported rather than swallowed...
      assert.deepEqual(known,{status:"delivery_unavailable"});
      // ...and identical for an address that exists and one that does not, so
      // the honesty costs nothing in privacy.
      assert.deepEqual(known,unknown);
      await new Promise(resolve=>setImmediate(resolve));
      assert.deepEqual(rejections,[],"the scheduler rejection must be handled, not unhandled");
    } finally { process.off("unhandledRejection",onRejection); }
    // Still no account-dependent work behind the decision.
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'").get()?.n,0);
    assert.equal(sql.prepare(
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_reset_requested'").get()?.n,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_mail_outbox").get()?.n,0);
  } finally {sql.close();}
});

// The secret hand-off is the only way a caller receives a token, so a route
// cannot serialise one into a response by reading the return value.
test("the neutral reset response carries nothing that could identify an account",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const known=capture(),unknown=capture();
    const a=await requestReset(accounts,EMAIL,2_000,known);
    const b=await requestReset(accounts,"nobody@example.test",2_000,unknown);
    assert.deepEqual(a,b);
    assert.deepEqual(Object.keys(a),["status"]);
    assert.equal(JSON.stringify(a),JSON.stringify(b));
    assert.equal(known.delivered.length,1);
    assert.equal(unknown.delivered.length,0);
    assert.match(known.delivered[0].deliveryKey,/^password_reset:/);
  } finally {sql.close();}
});

// 16
test("no plaintext token or password reaches any stored row or audit record",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const verification=capture(),reset=capture();
    await requestVerification(accounts,"account-1",2_000,verification);
    await requestReset(accounts,EMAIL,2_000,reset);
    await accounts.verifyEmail(verification.delivered[0].token,2_100);
    await accounts.completePasswordReset(reset.delivered[0].token,NEW_PASSWORD,2_200);

    const secrets=[PASSWORD,NEW_PASSWORD,verification.delivered[0].token,reset.delivered[0].token,
      parseToken(verification.delivered[0].token)!.secret,parseToken(reset.delivered[0].token)!.secret];
    let scanned=0;
    for(const {name} of sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]) {
      if(name.startsWith("sqlite_"))continue;
      for(const row of sql.prepare(`SELECT * FROM "${name}"`).all() as Record<string,unknown>[])
        for(const [column,value] of Object.entries(row)) {
          scanned++;
          if(typeof value!=="string")continue;
          for(const secret of secrets)
            assert.ok(!value.includes(secret),`${name}.${column} stored a plaintext secret`);
        }
    }
    assert.ok(scanned>0,"the scan must actually have inspected stored values");
    // Audit JSON is a normal operational read surface; check it explicitly too.
    for(const row of sql.prepare("SELECT action,details_json AS details FROM audit_events").all() as {action:string;details:string}[])
      for(const secret of secrets)
        assert.ok(!row.details.includes(secret),`audit ${row.action} leaked a secret`);
  } finally {sql.close();}
});

// 17
test("an unrelated database failure during reset completion is not reported as a neutral rejection",async()=>{
  const sql=migratedDatabase();
  try {
    const plain=new AccountService(adapter(sql),ITERATIONS);
    await seed(sql,plain);
    const mail=capture(),delivered=mail.delivered;
    await requestReset(plain,EMAIL,2_000,mail);

    const broken=new AccountService(racingAdapter(sql,()=>{sql.exec("DROP TABLE account_credentials");}),ITERATIONS);
    await assert.rejects(broken.completePasswordReset(delivered[0].token,NEW_PASSWORD,2_500),
      error=>!/rejected|reset/.test(String(error)),
      "a genuine failure must propagate rather than look like an ordinary rejection");
    assert.equal(sql.prepare("SELECT consumed_at AS c FROM auth_tokens").get()?.c,null,
      "the rolled-back transaction must leave the token unconsumed");
  } finally {sql.close();}
});

test("token issuance validates its window and revocation closes outstanding tokens",async()=>{
  const {sql,accounts,tokens}=setup();
  try {
    await seed(sql,accounts);
    await assert.rejects(tokens.issue("account-1","password_reset",1_000,0),/token window/);
    await assert.rejects(tokens.issue("account-1","password_reset",-1,1_000),/token window/);
    await assert.rejects(tokens.issue("not a valid id!","password_reset",1_000,1_000));
    const issued=await tokens.issue("account-1","password_reset",1_000,60_000);
    assert.ok(await tokens.inspect(issued.token,"password_reset",1_100));
    assert.equal(await tokens.inspect(issued.token,"email_verification",1_100),null,"purpose must be matched on inspection");
    await tokens.revokeOutstanding("account-1","password_reset",1_200);
    assert.equal(await tokens.inspect(issued.token,"password_reset",1_300),null);
    // Only the raw digest is persisted, never the secret itself.
    const stored=sql.prepare("SELECT token_hash AS tokenHash FROM auth_tokens WHERE id=?").get(issued.tokenId) as {tokenHash:string};
    assert.notEqual(stored.tokenHash,parseToken(issued.token)!.secret);
    assert.ok(!stored.tokenHash.includes(parseToken(issued.token)!.secret));
  } finally {sql.close();}
});

// ---------------------------------------------------------------------------
// Review round 7: changePassword concurrency.
// ---------------------------------------------------------------------------

async function signedInIdentity(accounts:AccountService,now:number) {
  const result=await accounts.signIn({email:EMAIL,password:PASSWORD},now);
  assert.equal(result.status,"authenticated");
  const session=result as Extract<typeof result,{status:"authenticated"}>;
  return {identity:{sessionId:session.sessionId,accountId:"account-1",email:EMAIL,expiresAt:session.expiresAt,platformRole:"user" as const},
    token:session.token};
}

// Race A: disabled between the credential read and the guarded batch.
test("an account disabled mid-change cannot have its password changed",async()=>{
  const sql=migratedDatabase();
  try {
    const plain=new AccountService(adapter(sql),ITERATIONS);
    await seed(sql,plain);
    const {identity}=await signedInIdentity(plain,1_500);
    const before=(sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get() as {hash:string}).hash;

    const racing=new AccountService(racingAdapter(sql,()=>{
      sql.prepare("UPDATE accounts SET disabled_at=2050 WHERE id='account-1'").run();
    }),ITERATIONS);
    assert.deepEqual(await racing.changePassword(identity,PASSWORD,NEW_PASSWORD,2_100),{status:"rejected"});

    assert.equal(sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get()?.hash,before,
      "the credential must be untouched by a losing change");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_changed'").get()?.n,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.sessions_revoked'").get()?.n,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NOT NULL").get()?.n,0,
      "a losing change must not revoke sessions");
  } finally {sql.close();}
});

// Race B: two callers verify the same old credential; exactly one may win.
// The competing change runs to completion inside the window between the first
// caller's credential read and its own batch, which is the real interleaving.
function asyncRacingAdapter(sql:DatabaseSync,intercept:()=>Promise<void>):Database {
  const inner=adapter(sql);
  let fired=false;
  return {
    prepare:(query:string)=>inner.prepare(query),
    async batch<T>(statements:Statement[]) {
      if(!fired) {fired=true;await intercept();}
      return inner.batch<T>(statements);
    },
  };
}

test("two concurrent password changes cannot both succeed",async()=>{
  const sql=migratedDatabase();
  try {
    const plain=new AccountService(adapter(sql),ITERATIONS);
    await seed(sql,plain);
    const {identity}=await signedInIdentity(plain,1_500);
    const FIRST="the first replacement passphrase";
    const SECOND="the second replacement passphrase";

    const contender=new AccountService(adapter(sql),ITERATIONS);
    let winner:{status:string}|null=null;
    const racing=new AccountService(asyncRacingAdapter(sql,async()=>{
      // Both callers verified the same old credential; this one commits first.
      winner=await contender.changePassword(identity,PASSWORD,SECOND,2_050);
    }),ITERATIONS);

    const loser=await racing.changePassword(identity,PASSWORD,FIRST,2_100);
    assert.deepEqual(winner,{status:"changed"},"the change that committed first must succeed");
    assert.deepEqual(loser,{status:"rejected"},"the change that lost the credential race must be rejected");

    // Only the winner's password authenticates; the loser's never took effect.
    assert.equal((await plain.signIn({email:EMAIL,password:SECOND},2_200)).status,"authenticated");
    assert.deepEqual(await plain.signIn({email:EMAIL,password:FIRST},2_200),{status:"rejected"});
    assert.deepEqual(await plain.signIn({email:EMAIL,password:PASSWORD},2_200),{status:"rejected"});
    // Exactly one operation's worth of audit, not two.
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_changed'").get()?.n,1,
      "the losing change must write no audit event");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.sessions_revoked'").get()?.n,1);
  } finally {sql.close();}
});

test("a winning password change applies every dependent write atomically",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const first=await signedInIdentity(accounts,1_500);
    const second=await signedInIdentity(accounts,1_501);
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"queue-changepw-atomic",email:EMAIL,requestedAt:2_000},2_000,PROTECTOR);

    assert.deepEqual(await accounts.changePassword(first.identity,PASSWORD,NEW_PASSWORD,2_100),{status:"changed"});

    const sessions=new SessionService(adapter(sql));
    assert.equal(await sessions.resolve(first.token,2_200),null,"every session must be revoked");
    assert.equal(await sessions.resolve(second.token,2_200),null);
    assert.equal(sql.prepare(`SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset'
      AND consumed_at IS NULL`).get()?.n,0,"outstanding reset tokens must be revoked");
    assert.equal(sql.prepare("SELECT state FROM auth_mail_outbox WHERE request_id='queue-changepw-atomic'").get()?.state,
      "cancelled","queued reset mail must be cancelled in the same transaction");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.password_changed'").get()?.n,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.sessions_revoked'").get()?.n,1);
    assert.equal((await accounts.signIn({email:EMAIL,password:NEW_PASSWORD},2_300)).status,"authenticated");
  } finally {sql.close();}
});
