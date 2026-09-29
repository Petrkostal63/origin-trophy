import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AccountLifecycleService, DELETION_GRACE_PERIOD_MS } from "../lib/auth/lifecycle.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { SessionService, type SessionIdentity } from "../lib/auth/session.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * Contract tests for the two properties that cannot be checked by looking at a
 * single happy path: that a rejected reactivation is indistinguishable from one
 * against an address with no account, and that a losing or stale request can
 * never perform the side effects of a transition it did not win.
 */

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
const UNKNOWN="nobody@example.test";
const PASSWORD="correct horse battery staple";
const WRONG="not the right passphrase at all";

/**
 * Records every statement the service actually executes, so a test can compare
 * the durable-write shape of two request paths rather than trusting a comment
 * that says they are the same.
 */
function recording(db:Database) {
  const executed:string[]=[];
  const wrap=(query:string,statement:Statement):Statement=>({
    bind:(...values:unknown[])=>wrap(query,statement.bind(...values)),
    async all<T>() {executed.push(query);return statement.all<T>();},
    async first<T>() {executed.push(query);return statement.first<T>();},
  });
  const recorded:Database={
    prepare:(query:string)=>wrap(query,db.prepare(query)),
    batch:<T,>(statements:Statement[])=>db.batch<T>(statements),
  };
  const writes=()=>executed.filter(query=>/^\s*(INSERT|UPDATE|DELETE)/i.test(query));
  return {db:recorded,executed,writes};
}

function deferred() {
  let resolve=()=>{};
  const promise=new Promise<void>(settle=>{resolve=settle;});
  return {promise,resolve};
}

/**
 * Holds a service at its transaction boundary so another request can commit
 * first. `reached` settles once the held request is genuinely inside `batch`,
 * which is what makes the interleaving deterministic instead of a sleep.
 */
function heldAtTransaction(db:Database) {
  const gate=deferred();
  const reached=deferred();
  const held:Database={
    prepare:(query:string)=>db.prepare(query),
    async batch<T>(statements:Statement[]) {
      reached.resolve();
      await gate.promise;
      return db.batch<T>(statements);
    },
  };
  return {db:held,release:gate.resolve,reached:reached.promise};
}

/**
 * Counts the key-derivation work, which is the cost a timing attacker measures.
 * One derivation is spent as a chain of calls that each stay under the runtime's
 * PBKDF2 cap, so the calls are summed by the iterations they ask for and
 * reported as whole derivations. Counting calls instead would make the same work
 * look different whenever the iteration count crosses a multiple of the cap.
 */
async function countingDerivations<T>(run:()=>Promise<T>):Promise<{result:T;derivations:number}> {
  const subtle=crypto.subtle as SubtleCrypto&{deriveBits:SubtleCrypto["deriveBits"]};
  const original=subtle.deriveBits;
  let iterations=0;
  subtle.deriveBits=function(this:SubtleCrypto,...args:Parameters<SubtleCrypto["deriveBits"]>) {
    const algorithm=args[0] as {iterations?:number};
    iterations+=typeof algorithm?.iterations==="number"?algorithm.iterations:0;
    return original.apply(subtle,args);
  } as SubtleCrypto["deriveBits"];
  try {
    const result=await run();
    assert.equal(iterations%ITERATIONS,0,"every derivation must spend the configured iteration count in full");
    return {result,derivations:iterations/ITERATIONS};
  }
  finally { subtle.deriveBits=original; }
}

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  return {sql,db,accounts,sessions:new SessionService(db),
    lifecycle:new AccountLifecycleService(db,ITERATIONS)};
}

async function signedIn(accounts:AccountService,now:number):Promise<{identity:SessionIdentity;token:string}> {
  const result=await accounts.signIn({email:EMAIL,password:PASSWORD},now);
  assert.equal(result.status,"authenticated");
  if(result.status!=="authenticated")throw new Error("unreachable");
  return {token:result.token,
    identity:{sessionId:result.sessionId,accountId:result.accountId,email:EMAIL,expiresAt:result.expiresAt}};
}

const accountRow=(sql:DatabaseSync)=>sql.prepare(
  `SELECT lifecycle_state AS lifecycleState,disabled_at AS disabledAt,
   deletion_requested_at AS deletionRequestedAt FROM accounts WHERE id='account-1'`)
  .get() as {lifecycleState:string;disabledAt:number|null;deletionRequestedAt:number|null};

const actions=(sql:DatabaseSync,like:string)=>(sql.prepare(
  "SELECT action FROM audit_events WHERE action LIKE ? ORDER BY created_at,id").all(like) as {action:string}[])
  .map(row=>row.action);

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;

/** The lifecycle generation currently recorded on the account. */
const transitionId=(sql:DatabaseSync)=>(sql.prepare(
  "SELECT lifecycle_transition_id AS id FROM accounts WHERE id='account-1'").get() as {id:string|null}).id;

/** One rejected reactivation, measured. */
async function probe(seed:(sql:DatabaseSync)=>void,email:string,password:string,now=5_000) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  seed(sql);
  const {db:recorded,executed,writes}=recording(db);
  const service=new AccountLifecycleService(recorded,ITERATIONS);
  const measured=await countingDerivations(()=>service.reactivate({email,password},now));
  const auditRows=count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action LIKE 'account.reactivate%'");
  sql.close();
  return {status:measured.result.status,derivations:measured.derivations,
    executed:[...executed],writes:writes().length,auditRows};
}

const deactivated=(sql:DatabaseSync)=>sql.prepare(
  "UPDATE accounts SET lifecycle_state='self_deactivated',disabled_at=2000 WHERE id='account-1'").run();
const suspended=(sql:DatabaseSync)=>sql.prepare(
  "UPDATE accounts SET lifecycle_state='suspended',disabled_at=2000 WHERE id='account-1'").run();
const graceExpired=(sql:DatabaseSync)=>sql.prepare(
  "UPDATE accounts SET lifecycle_state='deletion_requested',disabled_at=1500,deletion_requested_at=1500 WHERE id='account-1'")
  .run();

// BLOCKER 1
test("every rejected reactivation costs the same derivation and writes nothing",async()=>{
  // The grace-expired probe runs far enough past the request for the window to
  // have closed, so it is a genuine expiry rather than a state mismatch.
  const expired=1_500+DELETION_GRACE_PERIOD_MS+1;
  const probes=[
    {label:"unknown address",result:await probe(deactivated,UNKNOWN,PASSWORD)},
    {label:"known address, wrong password",result:await probe(deactivated,EMAIL,WRONG)},
    {label:"known address, no credential row",result:await probe(sql=>{
      deactivated(sql);
      sql.prepare("DELETE FROM account_credentials WHERE account_id='account-1'").run();
    },EMAIL,PASSWORD)},
    {label:"suspended",result:await probe(suspended,EMAIL,PASSWORD)},
    {label:"already active",result:await probe(()=>{},EMAIL,PASSWORD)},
    {label:"deletion request past its grace period",result:await probe(graceExpired,EMAIL,PASSWORD,expired)},
  ];

  for(const {label,result} of probes) {
    assert.equal(result.status,"rejected",`${label} must be rejected`);
    // One verification-equivalent cost on every path. An unknown address pays
    // for the equalisation, a known one for the real verification.
    assert.equal(result.derivations,1,`${label} must cost exactly one key derivation`);
    // Nothing durable at all, so the audit table cannot be read back as an
    // existence oracle and a remote database sees no extra round trip.
    assert.equal(result.writes,0,`${label} must write nothing`);
    assert.equal(result.auditRows,0,`${label} must leave no audit row`);
  }

  // ...and the statements are not merely equal in count, they are the same
  // statements: a single account lookup, identical for every address.
  const shapes=new Set(probes.map(({result})=>JSON.stringify(result.executed)));
  assert.equal(shapes.size,1,
    `every rejected path must run the same statements, saw:\n${[...shapes].join("\n")}`);
  assert.equal(probes[0].result.executed.length,1);
});

// BLOCKER 1, the path that never reaches a lookup
test("a malformed password costs the same whether or not the address exists",async()=>{
  for(const password of ["","x".repeat(201)]) {
    const unknown=await probe(deactivated,UNKNOWN,password);
    const known=await probe(deactivated,EMAIL,password);
    assert.equal(unknown.status,"rejected");
    assert.equal(known.status,"rejected");
    // verifyPassword refuses an empty or oversized password without deriving
    // anything, so this is checked before the lookup; both sides therefore pay
    // the equalisation and neither performs a lookup at all.
    assert.equal(known.derivations,unknown.derivations,
      `a ${password.length}-character password must cost the same for both`);
    assert.equal(known.derivations,1);
    assert.deepEqual(known.executed,unknown.executed);
    assert.equal(known.executed.length,0);
    assert.equal(known.writes,0);
  }
});

// BLOCKER 2
test("a losing reactivation cannot revoke the session created after the winner",async()=>{
  const {sql,db,accounts,sessions,lifecycle}=await setup();
  try {
    const first=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.deactivate(first.identity,PASSWORD,2_100),{status:"deactivated"});

    // A second request is already in flight: it has read the account as
    // self-deactivated and is about to open its transaction.
    const held=heldAtTransaction(db);
    const loser=new AccountLifecycleService(held.db,ITERATIONS);
    const losing=loser.reactivate({email:EMAIL,password:PASSWORD},2_200);
    await held.reached;

    // The winner commits, and the person signs in again on the strength of it.
    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"reactivated"});
    const fresh=await signedIn(accounts,2_300);
    assert.ok(await sessions.resolve(fresh.token,2_400));

    held.release();
    assert.deepEqual(await losing,{status:"rejected"},
      "the losing request must not report a transition it did not perform");

    // The whole point: the brand-new session is untouched. Gating the dependent
    // writes on the resulting state rather than on the winning attempt would
    // have let this request revoke it.
    assert.ok(await sessions.resolve(fresh.token,2_400),
      "a session created after the winning reactivation must stay live");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL"),1);
    assert.deepEqual(actions(sql,"account.reactivated"),["account.reactivated"]);
    const row=accountRow(sql);
    assert.equal(row.lifecycleState,"active");
    assert.equal(row.disabledAt,null);
  } finally {sql.close();}
});

// ABA BLOCKER (re-review round 2)
//
// The state predicates on the reactivation UPDATE are an ABA test on their own:
// a request that read a reversible state, stalled, and woke up after the account
// had been reactivated by someone else and then deliberately disabled again
// would find a reversible state true a second time - a different lifecycle
// generation than the one it verified - and undo that newer decision.
for(const newer of ["deactivate","requestDeletion"] as const)
  test(`a stale reactivation cannot undo a newer ${newer} after an ABA cycle`,async()=>{
    const {sql,db,accounts,sessions,lifecycle}=await setup();
    try {
      const first=await signedIn(accounts,2_000);
      assert.deepEqual(await lifecycle.deactivate(first.identity,PASSWORD,2_100),{status:"deactivated"});
      const generationA=transitionId(sql);
      assert.ok(generationA,"the first disable must record a lifecycle generation");

      // R1 reads generation A and stalls on the way to its transaction.
      const held=heldAtTransaction(db);
      const stale=new AccountLifecycleService(held.db,ITERATIONS);
      const staleReactivation=stale.reactivate({email:EMAIL,password:PASSWORD},2_200);
      await held.reached;

      // R2 reactivates (generation B), the person signs in on the strength of
      // it, and then deliberately acts again (generation C).
      assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"reactivated"});
      const generationB=transitionId(sql);
      assert.notEqual(generationB,generationA);
      const second=await signedIn(accounts,2_300);
      if(newer==="deactivate")
        assert.deepEqual(await lifecycle.deactivate(second.identity,PASSWORD,2_400),{status:"deactivated"});
      else
        assert.deepEqual(await lifecycle.requestDeletion(second.identity,PASSWORD,2_400),
          {status:"deletion_requested",deletionRequestedAt:2_400,
            gracePeriodEndsAt:2_400+DELETION_GRACE_PERIOD_MS});
      const generationC=transitionId(sql);
      assert.notEqual(generationC,generationB);
      const expectedState=newer==="deactivate"?"self_deactivated":"deletion_requested";
      assert.equal(accountRow(sql).lifecycleState,expectedState);

      // R1 now resumes. The account is in a reversible state again, so the state
      // predicates alone would let it win; the observed generation is what stops it.
      held.release();
      assert.deepEqual(await staleReactivation,{status:"rejected"},
        "a reactivation that observed an older lifecycle generation must not win");

      // The newer decision stands, untouched.
      const row=accountRow(sql);
      assert.equal(row.lifecycleState,expectedState);
      assert.equal(row.disabledAt,2_400);
      assert.equal(row.deletionRequestedAt,newer==="deactivate"?null:2_400);
      assert.equal(transitionId(sql),generationC,"the stale request must not have swapped the generation");
      assert.equal(await sessions.resolve(second.token,2_500),null,
        "the newer disable revoked this session and the stale request must not undo that");
      assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL"),0);

      // Exactly one reactivation happened - R2's - and the newer action is
      // recorded exactly once, with no extra side effects from the stale request.
      assert.deepEqual(actions(sql,"account.reactivated"),["account.reactivated"]);
      const newerAction=newer==="deactivate"?"account.deactivated":"account.deletion_requested";
      assert.deepEqual(actions(sql,newerAction),
        newer==="deactivate"?["account.deactivated","account.deactivated"]:["account.deletion_requested"]);
    } finally {sql.close();}
  });

// ABA BLOCKER, the null-safe half of the comparison
test("an account whose lifecycle generation is null can still be reactivated",async()=>{
  const {sql,lifecycle}=await setup();
  try {
    // A reversible state carrying no generation marker: what a row written
    // before this column existed, or by an operator tool, looks like. A plain
    // `=` comparison is never true against NULL, which would leave such an
    // account permanently unreactivatable instead of merely guarded.
    sql.prepare(`UPDATE accounts SET lifecycle_state='self_deactivated',disabled_at=2000,
      lifecycle_transition_id=NULL WHERE id='account-1'`).run();
    assert.equal(transitionId(sql),null);

    assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"reactivated"});
    assert.equal(accountRow(sql).lifecycleState,"active");
    // ...and it now carries a generation, so the next stale request is guarded.
    assert.notEqual(transitionId(sql),null);
  } finally {sql.close();}
});

// BLOCKER 3
for(const operation of ["deactivate","requestDeletion"] as const)
  test(`a stale ${operation} whose session was revoked cannot disable the account again`,async()=>{
    const {sql,db,accounts,sessions,lifecycle}=await setup();
    try {
      const authorized=await signedIn(accounts,2_000);

      // Two lifecycle requests authorized by the same live session. The second
      // has proved the password and is about to open its transaction.
      const held=heldAtTransaction(db);
      const stale=new AccountLifecycleService(held.db,ITERATIONS);
      const staleRequest=operation==="deactivate"
        ? stale.deactivate(authorized.identity,PASSWORD,2_100)
        : stale.requestDeletion(authorized.identity,PASSWORD,2_100);
      await held.reached;

      // The first one disables the account and revokes every session...
      assert.deepEqual(await lifecycle.deactivate(authorized.identity,PASSWORD,2_100),{status:"deactivated"});
      assert.equal(await sessions.resolve(authorized.token,2_150),null);
      // ...the person reactivates and signs in again...
      assert.deepEqual(await lifecycle.reactivate({email:EMAIL,password:PASSWORD},2_200),{status:"reactivated"});
      const fresh=await signedIn(accounts,2_300);

      // ...and only now does the stale request reach its transaction.
      held.release();
      assert.equal((await staleRequest).status,"rejected",
        "a request whose authorizing session was revoked must not commit");

      // The account is still the live one the person just came back to.
      const row=accountRow(sql);
      assert.equal(row.lifecycleState,"active");
      assert.equal(row.disabledAt,null);
      assert.equal(row.deletionRequestedAt,null);
      assert.ok(await sessions.resolve(fresh.token,2_400),"the new session must survive the stale request");
      // No second transition happened: one deactivation, one reactivation, one
      // session-revocation event, and no deletion request at all.
      assert.deepEqual(actions(sql,"account.deactivated"),["account.deactivated"]);
      assert.deepEqual(actions(sql,"account.deletion_requested"),[]);
      assert.deepEqual(actions(sql,"account.sessions_revoked"),["account.sessions_revoked"]);
      assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL"),1);
    } finally {sql.close();}
  });

// BLOCKER 3, the ordinary case must still work
test("a lifecycle request authorized by a live session still commits",async()=>{
  const {sql,accounts,lifecycle}=await setup();
  try {
    const {identity}=await signedIn(accounts,2_000);
    assert.deepEqual(await lifecycle.deactivate(identity,PASSWORD,2_100),{status:"deactivated"});
    assert.equal(accountRow(sql).lifecycleState,"self_deactivated");
  } finally {sql.close();}
});

// BLOCKER 3, the session must belong to the account it names
test("a lifecycle request naming another account's session cannot commit",async()=>{
  const {sql,db,lifecycle}=await setup();
  try {
    const other=new AccountService(db,ITERATIONS);
    await other.signUp({email:"second@example.test",password:PASSWORD},1_100,"account-2");
    const outsider=await other.signIn({email:"second@example.test",password:PASSWORD},2_000);
    assert.equal(outsider.status,"authenticated");
    if(outsider.status!=="authenticated")throw new Error("unreachable");

    // A hand-built identity pairing account-1 with account-2's session id. The
    // freshness check is scoped by account, so it cannot be satisfied by
    // somebody else's live session.
    const forged:SessionIdentity={sessionId:outsider.sessionId,accountId:"account-1",
      email:EMAIL,expiresAt:outsider.expiresAt};
    assert.deepEqual(await lifecycle.deactivate(forged,PASSWORD,2_100),{status:"rejected"});
    assert.equal(accountRow(sql).lifecycleState,"active");
    assert.deepEqual(actions(sql,"account.deactivated"),[]);
  } finally {sql.close();}
});
