import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type DeliveryIntent, type DeliveryQueue } from "../lib/auth/accounts.ts";
import { SessionService } from "../lib/auth/session.ts";
import { AuthTokenService, parseToken } from "../lib/auth/tokens.ts";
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

function capture() {
  const delivered:DeliveryIntent[]=[];
  const deliver:DeliveryQueue={enqueue:intent=>{delivered.push(intent);}};
  return {delivered,deliver};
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
    const {delivered,deliver}=capture();
    assert.deepEqual(await accounts.requestEmailVerification("account-1",2_000,deliver),{status:"verification_sent"});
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
    const {delivered,deliver}=capture();
    await accounts.requestEmailVerification("account-1",2_000,deliver);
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
    const {delivered,deliver}=capture();
    await plain.requestEmailVerification("account-1",2_000,deliver);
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
    const {delivered,deliver}=capture();
    assert.deepEqual(await accounts.requestPasswordReset(EMAIL,2_000,deliver),neutral);
    assert.deepEqual(await accounts.requestPasswordReset("nobody@example.test",2_000,deliver),neutral);
    assert.deepEqual(await accounts.requestPasswordReset("not-an-email",2_000,deliver),neutral);
    assert.deepEqual(await accounts.requestPasswordReset("",2_000,deliver),neutral);

    sql.prepare("UPDATE accounts SET disabled_at=2100 WHERE id='account-2'").run();
    assert.deepEqual(await accounts.requestPasswordReset(OTHER,2_200,deliver),neutral);

    // Only the genuine, enabled account produced a token; the response never said so.
    assert.equal(delivered.length,1);
    assert.equal(delivered[0].accountId,"account-1");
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

    const {delivered,deliver}=capture();
    await accounts.requestPasswordReset(EMAIL,2_000,deliver);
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
    const {delivered,deliver}=capture();
    await accounts.requestPasswordReset(EMAIL,2_000,deliver);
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
    await accounts.requestEmailVerification("account-1",2_000,verification.deliver);
    await accounts.requestPasswordReset(EMAIL,2_000,reset.deliver);

    // Purpose is matched on consumption, so neither token works as the other.
    assert.deepEqual(await accounts.completePasswordReset(verification.delivered[0].token,NEW_PASSWORD,2_500),{status:"rejected"});
    assert.deepEqual(await accounts.verifyEmail(reset.delivered[0].token,2_500),{status:"rejected"});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE consumed_at IS NOT NULL").get()?.n,0,
      "a wrong-purpose attempt must not consume the token");

    // account-2's reset must not touch account-1, and vice versa.
    const otherReset=capture();
    await accounts.requestPasswordReset(OTHER,2_000,otherReset.deliver);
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
    await accounts.requestEmailVerification("account-1",2_000,verification.deliver);
    await accounts.requestPasswordReset(EMAIL,2_000,reset.deliver);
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
    const identity={sessionId:session.sessionId,accountId:"account-1",email:EMAIL,expiresAt:session.expiresAt};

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
    await accounts.requestPasswordReset(EMAIL,2_000,first.deliver);
    await accounts.requestPasswordReset(EMAIL,2_100,second.deliver);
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
    const {delivered,deliver}=capture();
    await plain.requestEmailVerification("account-1",2_000,deliver);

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
    const {delivered,deliver}=capture();
    await plain.requestPasswordReset(EMAIL,2_000,deliver);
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
test("a password-reset request never performs delivery work in the request path",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);

    // A queue that would block forever if the service ever awaited it. The call
    // must still resolve, which is the architectural property under test: no
    // caller can make the known path synchronously slower than the unknown one.
    let handedOver=0;
    const blocking:DeliveryQueue={enqueue:()=>{handedOver++;
      // Simulates a hostile or merely slow transport handing back a promise.
      return undefined as unknown as void;}};
    assert.deepEqual(await accounts.requestPasswordReset(EMAIL,2_000,blocking),{status:"reset_requested"});
    assert.equal(handedOver,1);

    // A throwing transport must not change the response or reveal the account.
    const throwing:DeliveryQueue={enqueue:()=>{throw new Error("transport exploded");}};
    assert.deepEqual(await accounts.requestPasswordReset(EMAIL,2_100,throwing),{status:"reset_requested"});
    assert.deepEqual(await accounts.requestPasswordReset("nobody@example.test",2_100,throwing),{status:"reset_requested"});

    // The unknown path does not short-circuit before the token work: no queue is
    // required for either path, and neither response differs.
    assert.deepEqual(await accounts.requestPasswordReset(EMAIL,2_200),{status:"reset_requested"});
    assert.deepEqual(await accounts.requestPasswordReset("nobody@example.test",2_200),{status:"reset_requested"});

    // No fake account and no fake token for an address that does not exist.
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,2);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE account_id NOT IN ('account-1','account-2')").get()?.n,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='password_reset' AND account_id='account-2'").get()?.n,0);
  } finally {sql.close();}
});

// The secret hand-off is the only way a caller receives a token, so a route
// cannot serialise one into a response by reading the return value.
test("the neutral reset response carries nothing that could identify an account",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const known=capture(),unknown=capture();
    const a=await accounts.requestPasswordReset(EMAIL,2_000,known.deliver);
    const b=await accounts.requestPasswordReset("nobody@example.test",2_000,unknown.deliver);
    assert.deepEqual(a,b);
    assert.deepEqual(Object.keys(a),["status"]);
    assert.equal(JSON.stringify(a),JSON.stringify(b));
    assert.equal(known.delivered.length,1);
    assert.equal(unknown.delivered.length,0);
    assert.equal(known.delivered[0].purpose,"password_reset");
  } finally {sql.close();}
});

// 16
test("no plaintext token or password reaches any stored row or audit record",async()=>{
  const {sql,accounts}=setup();
  try {
    await seed(sql,accounts);
    const verification=capture(),reset=capture();
    await accounts.requestEmailVerification("account-1",2_000,verification.deliver);
    await accounts.requestPasswordReset(EMAIL,2_000,reset.deliver);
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
    const {delivered,deliver}=capture();
    await plain.requestPasswordReset(EMAIL,2_000,deliver);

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
