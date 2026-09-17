import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type AuthMailSender } from "../lib/auth/accounts.ts";
import { AccountLifecycleService } from "../lib/auth/lifecycle.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { SessionService, type SessionIdentity } from "../lib/auth/session.ts";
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
    identity:{sessionId:result.sessionId,accountId:result.accountId,email:EMAIL,expiresAt:result.expiresAt}};
}

const accountRow=(sql:DatabaseSync)=>sql.prepare(
  "SELECT lifecycle_state AS lifecycleState,disabled_at AS disabledAt,deletion_requested_at AS deletionRequestedAt FROM accounts WHERE id='account-1'")
  .get() as {lifecycleState:string;disabledAt:number|null;deletionRequestedAt:number|null};

const actions=(sql:DatabaseSync,like:string)=>(sql.prepare(
  "SELECT action FROM audit_events WHERE action LIKE ? ORDER BY created_at,id").all(like) as {action:string}[])
  .map(row=>row.action);

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;

/** A queued reset: one open token plus one pending outbox row. */
async function queueResetMail(accounts:AccountService,requestId:string,now:number) {
  assert.deepEqual(await accounts.preparePasswordResetFulfilment(
    {kind:"password_reset_request",requestId,email:EMAIL,requestedAt:now},now,PROTECTOR),{status:"prepared"});
}

// 1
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

// 2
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
    assert.equal(row.lifecycleState,"deactivated");
    assert.equal(row.disabledAt,2_100);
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

// 3
test("a deactivated account cannot sign in and cannot be deactivated again",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    assert.deepEqual(await accounts.signIn({email:EMAIL,password:PASSWORD},2_200),{status:"rejected"});
    // A second deactivation with the right password is still refused, so the
    // disabled_at timestamp cannot be pushed forward by a replay.
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_300),{status:"rejected"});
    assert.equal(accountRow(sql).disabledAt,2_100);
  } finally {sql.close();}
});

// 4
test("queued auth mail for a deactivated account is never delivered",async()=>{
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

// 5
test("reactivation restores a deactivated account and audits it",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"reactivated"});
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"active");
    assert.equal(row.disabledAt,null);
    assert.deepEqual(actions(sql,"account.reactivated"),["account.reactivated"]);
    // Reactivation issues no session of its own; the person signs in normally.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL"),0);
    assert.equal((await accounts.signIn({email:EMAIL,password:PASSWORD},2_300)).status,"authenticated");
  } finally {sql.close();}
});

// 6
test("reactivation never lifts an operator suspension",async()=>{
  const {sql,lifecycle}=await setup();
  try {
    // How an operator tool would record a moderation suspension. There is no
    // writer for it in this slice, and self-service must never undo it.
    sql.prepare("UPDATE accounts SET lifecycle_state='suspended',disabled_at=2000 WHERE id='account-1'").run();
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"rejected"});
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"suspended");
    assert.equal(row.disabledAt,2_000);
    assert.deepEqual(actions(sql,"account.reactivated"),[]);
    // The refusal is recorded with the reason, the way a rejected sign-in is.
    const details=sql.prepare(`SELECT details_json AS detailsJson FROM audit_events
      WHERE action='account.reactivate_rejected'`).all() as {detailsJson:string}[];
    assert.equal(details.length,1);
    assert.deepEqual(JSON.parse(details[0].detailsJson),{reason:"suspended"});
  } finally {sql.close();}
});

// 7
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
    assert.equal(accountRow(sql).lifecycleState,"deactivated");
    // A failed attempt against an address with no account writes no audit row at
    // all, so the audit table cannot be read back as an existence oracle.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='account.reactivate_rejected'"),2);
  } finally {sql.close();}
});

// 8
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

// 9
test("a deletion request is recorded and erases nothing",async()=>{
  const {sql,accounts,lifecycle,sessions}=await setup();
  try {
    const {identity,token}=await signedIn(accounts,2_000);
    const result=await lifecycle.requestDeletion(identity,PASSWORD,2_100);
    assert.deepEqual(result,{status:"deletion_requested",deletionRequestedAt:2_100});
    const row=accountRow(sql);
    assert.equal(row.deletionRequestedAt,2_100);
    // Not a disable: the person keeps a live session, which is what lets them
    // withdraw the request without going through support.
    assert.equal(row.lifecycleState,"active");
    assert.equal(row.disabledAt,null);
    assert.ok(await sessions.resolve(token,2_200));
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM accounts"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_credentials"),1);
    assert.deepEqual(actions(sql,"account.deletion_requested"),["account.deletion_requested"]);
  } finally {sql.close();}
});

// 10
test("a repeated deletion request keeps the first timestamp and writes one audit event",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.requestDeletion(identity,PASSWORD,2_100),
      {status:"deletion_requested",deletionRequestedAt:2_100});
    assert.deepEqual(await lifecycle.requestDeletion(identity,PASSWORD,2_500),
      {status:"deletion_requested",deletionRequestedAt:2_100});
    assert.equal(accountRow(sql).deletionRequestedAt,2_100);
    assert.deepEqual(actions(sql,"account.deletion_requested"),["account.deletion_requested"]);
  } finally {sql.close();}
});

// 11
test("a deletion request needs the current password; withdrawing it does not",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.requestDeletion(identity,WRONG,2_100),{status:"rejected"});
    assert.equal(accountRow(sql).deletionRequestedAt,null);
    assert.deepEqual(actions(sql,"account.deletion%"),[]);

    // Nothing to withdraw yet is reported as such, and is not an audit event.
    assert.deepEqual(await lifecycle.cancelDeletionRequest(identity,2_150),{status:"not_requested"});
    assert.deepEqual(actions(sql,"account.deletion%"),[]);

    assert.deepEqual(await lifecycle.requestDeletion(identity,PASSWORD,2_200),
      {status:"deletion_requested",deletionRequestedAt:2_200});
    assert.deepEqual(await lifecycle.cancelDeletionRequest(identity,2_300),{status:"cancelled"});
    assert.equal(accountRow(sql).deletionRequestedAt,null);
    assert.deepEqual(actions(sql,"account.deletion%"),
      ["account.deletion_requested","account.deletion_request_cancelled"]);
    // Withdrawing twice is not a second cancellation.
    assert.deepEqual(await lifecycle.cancelDeletionRequest(identity,2_400),{status:"not_requested"});
    assert.deepEqual(actions(sql,"account.deletion%"),
      ["account.deletion_requested","account.deletion_request_cancelled"]);
  } finally {sql.close();}
});

// 12
test("lifecycle operations on a disabled account are refused",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    sql.prepare("UPDATE accounts SET lifecycle_state='suspended',disabled_at=2050 WHERE id='account-1'").run();
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"rejected"});
    assert.deepEqual(await lifecycle.requestDeletion(identity,PASSWORD,2_100),{status:"rejected"});
    assert.deepEqual(await lifecycle.cancelDeletionRequest(identity,2_100),{status:"rejected"});
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"suspended");
    assert.equal(row.deletionRequestedAt,null);
  } finally {sql.close();}
});

// 13
test("read reports the lifecycle facts and the database keeps state and enforcement in step",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    assert.deepEqual(await lifecycle.read("account-1"),
      {lifecycleState:"active",disabledAt:null,deletionRequestedAt:null});
    assert.equal(await lifecycle.read("nobody"),null);

    // A non-active state that is not backed by a disable cannot exist, so no
    // lifecycle change can leave an account able to authenticate.
    for(const state of ["deactivated","suspended"])
      assert.throws(()=>sql.prepare("UPDATE accounts SET lifecycle_state=? WHERE id='account-1'").run(state),
        /accounts_lifecycle_enforcement/);
    assert.throws(()=>sql.prepare("UPDATE accounts SET lifecycle_state='closed',disabled_at=1 WHERE id='account-1'").run(),
      /accounts_lifecycle_state/);

    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    assert.deepEqual(await lifecycle.read("account-1"),
      {lifecycleState:"deactivated",disabledAt:2_100,deletionRequestedAt:null});
    // ...and it cannot be re-enabled without clearing the state either.
    assert.throws(()=>sql.prepare("UPDATE accounts SET disabled_at=NULL WHERE id='account-1'").run(),
      /accounts_lifecycle_enforcement/);
  } finally {sql.close();}
});
