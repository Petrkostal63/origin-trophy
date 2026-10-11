import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type AuthMailSender } from "../lib/auth/accounts.ts";
import { AccountLifecycleService, DELETION_GRACE_PERIOD_MS } from "../lib/auth/lifecycle.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { SessionService, type SessionIdentity } from "../lib/auth/session.ts";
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
const WRONG="not the right passphrase at all";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  return {sql,db,accounts,sessions:new SessionService(db),
    lifecycle:new AccountLifecycleService(db,ITERATIONS)};
}

/** Signs in for real, so the identity under test is one the system issued. */
async function signedIn(accounts:AccountService,now:number):Promise<{identity:SessionIdentity;token:string}> {
  const result=await accounts.signIn({email:EMAIL,password:PASSWORD},now);
  assert.equal(result.status,"authenticated");
  if(result.status!=="authenticated")throw new Error("unreachable");
  return {token:result.token,
    identity:{sessionId:result.sessionId,accountId:result.accountId,email:EMAIL,expiresAt:result.expiresAt,platformRole:"user" as const}};
}

const accountRow=(sql:DatabaseSync)=>sql.prepare(
  `SELECT lifecycle_state AS lifecycleState,disabled_at AS disabledAt,
   deletion_requested_at AS deletionRequestedAt FROM accounts WHERE id='account-1'`)
  .get() as {lifecycleState:string;disabledAt:number|null;deletionRequestedAt:number|null};

const actions=(sql:DatabaseSync,like:string)=>(sql.prepare(
  "SELECT action FROM audit_events WHERE action LIKE ? ORDER BY created_at,id").all(like) as {action:string}[])
  .map(row=>row.action);

const auditDetails=(sql:DatabaseSync,action:string)=>(sql.prepare(
  "SELECT details_json AS detailsJson FROM audit_events WHERE action=? ORDER BY created_at,id")
  .all(action) as {detailsJson:string}[]).map(row=>JSON.parse(row.detailsJson) as Record<string,unknown>);

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;

/** A queued reset: one open token plus one pending outbox row. */
async function queueResetMail(accounts:AccountService,requestId:string,now:number) {
  assert.deepEqual(await accounts.preparePasswordResetFulfilment(
    {kind:"password_reset_request",requestId,email:EMAIL,requestedAt:now},now,PROTECTOR),{status:"prepared"});
}

/** How an operator tool would record a moderation suspension. No writer exists. */
const suspend=(sql:DatabaseSync,now:number)=>sql.prepare(
  "UPDATE accounts SET lifecycle_state='suspended',disabled_at=? WHERE id='account-1'").run(now);

// 1
test("the deletion grace period is thirty days",()=>{
  assert.equal(DELETION_GRACE_PERIOD_MS,30*24*60*60*1000);
});

// 2
test("deactivation needs the current password and changes nothing without it",async()=>{
  const {sql,accounts,lifecycle,sessions}=await setup();
  try {
    const {identity,token}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.deactivate(identity,WRONG,2_100),{status:"rejected"});
    assert.deepEqual(await lifecycle.deactivate(identity,"",2_100),{status:"rejected"});
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"active");
    assert.equal(row.disabledAt,null);
    assert.ok(await sessions.resolve(token,2_200),"the session must survive a failed attempt");
    assert.deepEqual(actions(sql,"account.deactivated"),[]);
  } finally {sql.close();}
});

// 3
test("deactivation disables the account, ends every session and closes queued auth mail",async()=>{
  const {sql,accounts,lifecycle,sessions}=await setup();
  try {
    const first=await signedIn(accounts,2_000);
    const second=await signedIn(accounts,2_010);
    await queueResetMail(accounts,"queue-reset-deact001",2_020);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens WHERE consumed_at IS NULL"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox WHERE state='pending'"),1);

    assert.deepEqual(await lifecycle.deactivate(first.identity,PASSWORD,2_100),{status:"deactivated"});

    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"self_deactivated");
    assert.equal(row.disabledAt,2_100);
    assert.equal(row.deletionRequestedAt,null,"a deactivation is not a deletion request");
    assert.equal(await sessions.resolve(first.token,2_200),null);
    assert.equal(await sessions.resolve(second.token,2_200),null);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_reason='account_disabled'"),2);
    // Both purposes are cancelled: a disabled account cannot use any auth link.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox WHERE state='pending'"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox WHERE state='cancelled'"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens WHERE consumed_at IS NULL"),0);
    assert.deepEqual(actions(sql,"account.deactivated"),["account.deactivated"]);
    assert.equal(actions(sql,"account.sessions_revoked").length,1);

    // Nothing was deleted: the account and its credential are still there.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM accounts"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_credentials"),1);
  } finally {sql.close();}
});

// 4
test("a deactivated account cannot sign in and cannot be deactivated again",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    assert.deepEqual(await accounts.signIn({email:EMAIL,password:PASSWORD},2_200),{status:"rejected"});
    // A second deactivation with the right password is still refused, so the
    // disabled_at timestamp cannot be pushed forward by a replay.
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_300),{status:"rejected"});
    assert.deepEqual(await lifecycle.requestDeletion(identity,PASSWORD,2_300),{status:"rejected"});
    assert.equal(accountRow(sql).disabledAt,2_100);
  } finally {sql.close();}
});

// 5
test("queued auth mail for a disabled account is never delivered",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    await queueResetMail(accounts,"queue-reset-deact002",2_020);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    const sender:AuthMailSender={async send(){throw new Error("the provider must never be called");}};
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_200,PROTECTOR,sender),
      {delivered:0,failed:0,expired:0,cancelled:0});
  } finally {sql.close();}
});

// 6
test("reactivation restores a self-deactivated account, rotates sessions and audits it",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    // A session row that somehow survived the disable must not come back to life
    // with the account; the reviewer asked for prior sessions to be rotated out.
    sql.prepare(`INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at)
      VALUES ('stale-session','stale-hash','account-1',2050,99999,2050)`).run();

    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"reactivated"});
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"active");
    assert.equal(row.disabledAt,null);
    assert.deepEqual(actions(sql,"account.reactivated"),["account.reactivated"]);
    assert.deepEqual(auditDetails(sql,"account.reactivated"),[{previousState:"self_deactivated"}]);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL"),0);
    assert.equal((sql.prepare("SELECT revoked_reason AS reason FROM auth_sessions WHERE id='stale-session'")
      .get() as {reason:string}).reason,"rotated");
    // Reactivation issues no session of its own; the person signs in normally.
    assert.equal((await accounts.signIn({email:EMAIL,password:PASSWORD},2_300)).status,"authenticated");
  } finally {sql.close();}
});

// 7
test("reactivation never lifts an operator suspension or a completed deletion",async()=>{
  const {sql,lifecycle}=await setup();
  try {
    suspend(sql,2_000);
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"rejected"});
    let row=accountRow(sql);
    assert.equal(row.lifecycleState,"suspended");
    assert.equal(row.disabledAt,2_000);
    assert.deepEqual(actions(sql,"account.reactivated"),[]);
    // A rejected reactivation writes nothing at all. An audit row here would
    // exist only when the address belongs to an account, which is the
    // account-existence signal the single generic rejection exists to remove.
    assert.deepEqual(actions(sql,"account.reactivate%"),[]);

    // The reserved terminal state a future erasure job will set is equally
    // out of reach of a password.
    sql.prepare(`UPDATE accounts SET lifecycle_state='deletion_completed',deletion_requested_at=1500
      WHERE id='account-1'`).run();
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_300),{status:"rejected"});
    row=accountRow(sql);
    assert.equal(row.lifecycleState,"deletion_completed");
    assert.deepEqual(actions(sql,"account.reactivate%"),[]);
  } finally {sql.close();}
});

// 8
test("reactivation refuses a wrong password, an unknown address and an active account",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_050),{status:"rejected"},
      "an account that is already active has nothing to reactivate");
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:WRONG},2_200),{status:"rejected"});
    assert.deepEqual(await lifecycle.reactivate({email:"nobody@example.test",password:PASSWORD},2_200),
      {status:"rejected"});
    assert.deepEqual(await lifecycle.reactivate({email:"not-an-email",password:PASSWORD},2_200),{status:"rejected"});
    assert.equal(accountRow(sql).lifecycleState,"self_deactivated");
    // No rejected attempt writes anything, for a known address or an unknown
    // one, so the audit table cannot be read back as an existence oracle.
    assert.deepEqual(actions(sql,"account.reactivate%"),[]);
  } finally {sql.close();}
});

// 9
test("reactivation does not resurrect the tokens the deactivation closed",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    await queueResetMail(accounts,"queue-reset-deact003",2_020);
    const token=sql.prepare("SELECT id,consumed_at AS consumedAt FROM auth_tokens").get() as
      {id:string;consumedAt:number|null};
    assert.equal(token.consumedAt,null);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"reactivated"});
    const after=sql.prepare("SELECT consumed_at AS consumedAt FROM auth_tokens WHERE id=?").get(token.id) as
      {consumedAt:number|null};
    assert.equal(after.consumedAt,2_100,"a reset token minted before the deactivation stays closed");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox WHERE state='pending'"),0);
  } finally {sql.close();}
});

// 10
test("a deletion request blocks the account immediately and erases nothing",async()=>{
  const {sql,accounts,lifecycle,sessions}=await setup();
  try {
    const first=await signedIn(accounts,2_000);
    const second=await signedIn(accounts,2_010);
    await queueResetMail(accounts,"queue-reset-delete01",2_020);

    assert.deepEqual(await lifecycle.requestDeletion(first.identity,PASSWORD,2_100),
      {status:"deletion_requested",deletionRequestedAt:2_100,gracePeriodEndsAt:2_100+DELETION_GRACE_PERIOD_MS});

    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"deletion_requested");
    assert.equal(row.deletionRequestedAt,2_100);
    // The reviewer decision: revoke all sessions and block normal authenticated
    // use immediately, rather than leaving the account live during the grace.
    assert.equal(row.disabledAt,2_100);
    assert.equal(await sessions.resolve(first.token,2_200),null);
    assert.equal(await sessions.resolve(second.token,2_200),null);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL"),0);
    assert.deepEqual(await accounts.signIn({email:EMAIL,password:PASSWORD},2_200),{status:"rejected"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox WHERE state='pending'"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens WHERE consumed_at IS NULL"),0);

    // Nothing was erased, and the audit says so explicitly.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM accounts"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_credentials"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),1);
    assert.deepEqual(auditDetails(sql,"account.deletion_requested"),[{sessionId:first.identity.sessionId,
      gracePeriodEndsAt:2_100+DELETION_GRACE_PERIOD_MS,erasure:"deferred",lifecycleState:"deletion_requested"}]);
    assert.equal(actions(sql,"account.sessions_revoked").length,1);
  } finally {sql.close();}
});

// 11
test("a pending deletion request is withdrawn by reactivation inside the grace period",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.equal((await lifecycle.requestDeletion(identity,PASSWORD,2_100)).status,"deletion_requested");
    const lastMoment=2_100+DELETION_GRACE_PERIOD_MS-1;
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},lastMoment),
      {status:"reactivated"});
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"active");
    assert.equal(row.disabledAt,null);
    assert.equal(row.deletionRequestedAt,null,"withdrawing must clear the grace clock");
    assert.deepEqual(auditDetails(sql,"account.reactivated"),[{previousState:"deletion_requested"}]);
    assert.equal((await accounts.signIn({email:EMAIL,password:PASSWORD},lastMoment+1)).status,"authenticated");
  } finally {sql.close();}
});

// 12
test("once the grace period has run out the request can no longer be withdrawn",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.equal((await lifecycle.requestDeletion(identity,PASSWORD,2_100)).status,"deletion_requested");
    const expired=2_100+DELETION_GRACE_PERIOD_MS;
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},expired),{status:"rejected"});
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"deletion_requested");
    assert.equal(row.deletionRequestedAt,2_100);
    assert.equal(row.disabledAt,2_100);
    assert.deepEqual(actions(sql,"account.reactivate%"),[]);
    // Still nothing erased. The account is now eligible for a future retention
    // job, which is the only thing allowed to move it to 'deletion_completed'.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM accounts"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_credentials"),1);
  } finally {sql.close();}
});

// 13
test("lifecycle operations on a suspended account are refused",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    suspend(sql,2_050);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"rejected"});
    assert.deepEqual(await lifecycle.requestDeletion(identity,PASSWORD,2_100),{status:"rejected"});
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"suspended");
    assert.equal(row.deletionRequestedAt,null);
  } finally {sql.close();}
});

// 14
test("read reports the lifecycle facts and the database keeps every state rule",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    assert.deepEqual(await lifecycle.read("account-1"),
      {lifecycleState:"active",disabledAt:null,deletionRequestedAt:null});
    assert.equal(await lifecycle.read("nobody"),null);

    // A non-active state that is not backed by a disable cannot exist, so no
    // lifecycle change can leave an account able to authenticate.
    for(const state of ["self_deactivated","deletion_requested","suspended","deletion_completed"])
      assert.throws(()=>sql.prepare("UPDATE accounts SET lifecycle_state=? WHERE id='account-1'").run(state),
        /accounts_lifecycle_enforcement/);
    assert.throws(()=>sql.prepare("UPDATE accounts SET lifecycle_state='closed',disabled_at=1 WHERE id='account-1'").run(),
      /accounts_lifecycle_state/);
    // A deletion request without its timestamp is a grace period with no start.
    assert.throws(()=>sql.prepare(
      "UPDATE accounts SET lifecycle_state='deletion_requested',disabled_at=1 WHERE id='account-1'").run(),
      /accounts_deletion_request/);
    // ...and the timestamp cannot sit on a live account.
    assert.throws(()=>sql.prepare("UPDATE accounts SET deletion_requested_at=1 WHERE id='account-1'").run(),
      /accounts_deletion_scope/);

    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.requestDeletion(identity,PASSWORD,2_100),
      {status:"deletion_requested",deletionRequestedAt:2_100,gracePeriodEndsAt:2_100+DELETION_GRACE_PERIOD_MS});
    assert.deepEqual(await lifecycle.read("account-1"),
      {lifecycleState:"deletion_requested",disabledAt:2_100,deletionRequestedAt:2_100});
    // Re-enabling without clearing the state, or without clearing the clock, is
    // refused by the database rather than by a convention in the service.
    assert.throws(()=>sql.prepare("UPDATE accounts SET disabled_at=NULL WHERE id='account-1'").run(),
      /accounts_lifecycle_enforcement/);
    assert.throws(()=>sql.prepare(
      "UPDATE accounts SET lifecycle_state='active',disabled_at=NULL WHERE id='account-1'").run(),
      /accounts_deletion_scope/);
    // The one state that may keep the timestamp is the reserved terminal one.
    sql.prepare("UPDATE accounts SET lifecycle_state='deletion_completed' WHERE id='account-1'").run();
    assert.deepEqual(await lifecycle.read("account-1"),
      {lifecycleState:"deletion_completed",disabledAt:2_100,deletionRequestedAt:2_100});
  } finally {sql.close();}
});
