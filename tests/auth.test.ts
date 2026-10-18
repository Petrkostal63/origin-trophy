import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import nodeCrypto from "node:crypto";
import path from "node:path";
import { AccountService, REJECTION_AUDIT_BUCKET_MS, UNKNOWN_SIGNIN_SUBJECT } from "../lib/auth/accounts.ts";
import { SessionService, parseSessionCookie } from "../lib/auth/session.ts";
import {
  DEFAULT_ITERATIONS, MAXIMUM_ITERATIONS, MINIMUM_ITERATIONS, PASSWORD_ALGORITHM, SCRYPT_BLOCK_SIZE, SCRYPT_PARALLELISM,
  MAXIMUM_WORKING_SET_BYTES, WEBCRYPTO_MAX_ITERATIONS_PER_CALL, hashPassword, needsRehash,
  timingSafeEqual, verifyPassword, workingSetBytes,
} from "../lib/auth/password.ts";
import {
  SESSION_COOKIE_NAME, clearedSessionCookie, isSecureContext, readSessionCookie, sessionCookie,
} from "../lib/auth/cookies.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

// The real migrations, so the tests exercise the constraints that will exist in
// production rather than a hand-built schema that could drift from them.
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

// Production uses 600k; the tests run at the enforced floor so they exercise a
// real cost without making the suite unusable.
const ITERATIONS=MINIMUM_ITERATIONS;
const PASSWORD="correct horse battery staple";
const EMAIL="founder@example.test";

function setup() {
  const sql=migratedDatabase();
  return {sql,accounts:new AccountService(adapter(sql),ITERATIONS),sessions:new SessionService(adapter(sql))};
}

async function registerAndSignIn(sql:DatabaseSync,accounts:AccountService,now=1_000) {
  await accounts.signUp({email:EMAIL,password:PASSWORD},now,"account-1");
  const result=await accounts.signIn({email:EMAIL,password:PASSWORD},now+1);
  assert.equal(result.status,"authenticated");
  return result as Extract<Awaited<ReturnType<AccountService["signIn"]>>,{status:"authenticated"}>;
}

test("password hashing verifies, rejects malformed material and refuses a weak iteration count",async()=>{
  const stored=await hashPassword(PASSWORD,ITERATIONS);
  assert.equal(stored.algorithm,"scrypt-v1");
  assert.notEqual(stored.hash,PASSWORD);
  assert.ok(!stored.hash.includes(PASSWORD));
  assert.equal(await verifyPassword(PASSWORD,stored),true);
  assert.equal(await verifyPassword(PASSWORD+"x",stored),false);
  assert.equal(await verifyPassword("",stored),false);
  // Two hashes of the same password must differ: the salt has to be per credential.
  assert.notEqual((await hashPassword(PASSWORD,ITERATIONS)).hash,stored.hash);
  // Unknown algorithm and corrupt stored values fail closed rather than throw.
  assert.equal(await verifyPassword(PASSWORD,{...stored,algorithm:"md5"}),false);
  assert.equal(await verifyPassword(PASSWORD,{...stored,salt:"!!!not base64!!!"}),false);
  assert.equal(await verifyPassword(PASSWORD,{...stored,iterations:1}),false);
  assert.equal(needsRehash(stored,ITERATIONS),false);
  assert.equal(needsRehash(stored,ITERATIONS*4),true);
  assert.equal(needsRehash({...stored,algorithm:"md5"},ITERATIONS),true);
  await assert.rejects(hashPassword(PASSWORD,1000),/cost floor/);
  await assert.rejects(hashPassword("short",ITERATIONS));
  assert.equal(timingSafeEqual(new Uint8Array([1,2]),new Uint8Array([1,2])),true);
  assert.equal(timingSafeEqual(new Uint8Array([1,2]),new Uint8Array([1,3])),false);
  assert.equal(timingSafeEqual(new Uint8Array([1]),new Uint8Array([1,2])),false);
});

test("the database refuses a credential below the iteration floor",()=>{
  const sql=migratedDatabase();
  try {
    sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at) VALUES ('a','password','a@x.test','a@x.test',1)").run();
    assert.throws(()=>sql.prepare(`INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)
      VALUES ('a','pbkdf2-sha256',1000,'s','h',1)`).run(),/constraint/i);
    assert.throws(()=>sql.prepare(`INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)
      VALUES ('a','md5',600000,'s','h',1)`).run(),/constraint/i);
  } finally {sql.close();}
});

test("sign-up persists no plaintext password anywhere in the database",async()=>{
  const {sql,accounts}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    const tables=sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[];
    let scanned=0;
    for(const {name} of tables) {
      if(name.startsWith("sqlite_"))continue;
      for(const row of sql.prepare(`SELECT * FROM "${name}"`).all() as Record<string,unknown>[]) {
        for(const value of Object.values(row)) {
          scanned++;
          if(typeof value==="string")assert.ok(!value.includes(PASSWORD),`${name} stored the plaintext password`);
        }
      }
    }
    assert.ok(scanned>0,"scan must actually have inspected stored values");
    const credential=sql.prepare("SELECT algorithm,iterations,salt,hash FROM account_credentials WHERE account_id='account-1'").get() as Record<string,unknown>;
    assert.equal(credential.algorithm,"scrypt-v1");
    assert.equal(credential.iterations,ITERATIONS);
    assert.ok(String(credential.salt).length>0);
    assert.notEqual(credential.hash,PASSWORD);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.created'").get()?.n,1);
  } finally {sql.close();}
});

test("duplicate registration neither reveals the account nor disturbs the existing credential",async()=>{
  const {sql,accounts}=setup();
  try {
    const first=await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    const before=sql.prepare("SELECT hash,updated_at AS updatedAt FROM account_credentials WHERE account_id='account-1'").get() as Record<string,unknown>;
    const second=await accounts.signUp({email:EMAIL,password:"a completely different password"},2_000,"account-2");
    // Identical response: the form is not an account-existence oracle.
    // The service also tells its route the address is taken (never sent to the
    // browser) so the owner can be mailed - see the HTTP test of the same case.
    assert.equal(second.status,first.status);
    assert.ok(second.status==="verification_pending"&&second.existing?.accountId==="account-1");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM account_credentials").get()?.n,1);
    const after=sql.prepare("SELECT hash,updated_at AS updatedAt FROM account_credentials WHERE account_id='account-1'").get() as Record<string,unknown>;
    assert.deepEqual(after,before,"a second sign-up must not overwrite the existing password");
    // The original password still works; the attacker-supplied one does not.
    assert.equal((await accounts.signIn({email:EMAIL,password:PASSWORD},3_000)).status,"authenticated");
    assert.equal((await accounts.signIn({email:EMAIL,password:"a completely different password"},3_000)).status,"rejected");
    // Case and surrounding whitespace must not create a second account either.
    await accounts.signUp({email:"  FOUNDER@Example.TEST ",password:PASSWORD},4_000,"account-3");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,1);
  } finally {sql.close();}
});

/**
 * Wraps the database so that a competing registration lands between the
 * existence check and the insert, putting this caller on the losing side of the
 * uniqueness race that the neutral response has to survive.
 */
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

// Review finding 1: the existence check cannot be atomic with the insert, so the
// loser of a concurrent duplicate registration used to escape as a raw unique
// constraint error. A caller able to tell "error" from "verification_pending"
// can use sign-up as an account-existence oracle, which is exactly what the
// neutral response is for.
test("the losing side of a duplicate registration race still returns the neutral result",async()=>{
  const sql=migratedDatabase();
  try {
    const winnerCredential=await hashPassword("winner password value",ITERATIONS);
    const racing=new AccountService(racingAdapter(sql,()=>{
      // A concurrent registration commits first, after our existence check.
      sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at) VALUES ('winner','password',?,?,900)").run(EMAIL,EMAIL);
      sql.prepare(`INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)
        VALUES ('winner',?,?,?,?,900)`).run(winnerCredential.algorithm,winnerCredential.iterations,winnerCredential.salt,winnerCredential.hash);
    }),ITERATIONS);

    const result=await racing.signUp({email:EMAIL,password:PASSWORD},1_000,"loser");
    assert.deepEqual(result,{status:"verification_pending"},"the loser must not surface a database error");

    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,1);
    assert.equal(sql.prepare("SELECT id FROM accounts WHERE email=?").get(EMAIL)?.id,"winner");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts WHERE id='loser'").get()?.n,0,
      "the rolled-back loser must leave no partial account row");
    const stored=sql.prepare("SELECT account_id AS accountId,hash FROM account_credentials").all() as Record<string,unknown>[];
    assert.equal(stored.length,1);
    assert.equal(stored[0].accountId,"winner");
    assert.equal(stored[0].hash,winnerCredential.hash,"the winner's credential must not be overwritten by the loser");

    // The winner's password is the one that works afterwards.
    const plain=new AccountService(adapter(sql),ITERATIONS);
    assert.equal((await plain.signIn({email:EMAIL,password:"winner password value"},2_000)).status,"authenticated");
    assert.equal((await plain.signIn({email:EMAIL,password:PASSWORD},2_000)).status,"rejected");
  } finally {sql.close();}
});

// The neutral result must be reserved for the race. A database failure that is
// not a lost duplicate has to keep propagating, or real faults become invisible.
test("an unrelated database failure during sign-up is not swallowed",async()=>{
  const sql=migratedDatabase();
  try {
    const broken=new AccountService(racingAdapter(sql,()=>{
      sql.exec("DROP TABLE account_credentials");
    }),ITERATIONS);
    await assert.rejects(broken.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1"),
      error=>!/verification_pending/.test(String(error)),
      "a genuine failure must propagate rather than be reported as neutral success");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM accounts").get()?.n,0);
  } finally {sql.close();}
});

// Review finding 2: sign-out used to accept a loose (sessionId, accountId) pair,
// so a caller could end someone else's session and write an audit line naming
// the wrong account. It now takes the proven identity and is scoped by account
// in SQL.
test("sign-out cannot end a session belonging to another account",async()=>{
  const {sql,accounts,sessions}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    await accounts.signUp({email:"other@example.test",password:PASSWORD},1_000,"account-2");
    const victim=await accounts.signIn({email:EMAIL,password:PASSWORD},1_001);
    assert.equal(victim.status,"authenticated");
    const target=victim as Extract<typeof victim,{status:"authenticated"}>;
    const auditBefore=sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.signout'").get()?.n;

    // account-2 presents its own account id with account-1's session id.
    await assert.rejects(
      accounts.signOut({sessionId:target.sessionId,accountId:"account-2",email:"other@example.test",expiresAt:target.expiresAt,platformRole:"user" as const},1_100),
      /does not belong/);
    await assert.rejects(
      accounts.signOut({sessionId:"no-such-session",accountId:"account-2",email:"other@example.test",expiresAt:9_999,platformRole:"user" as const},1_100),
      /does not belong/);

    assert.ok(await sessions.resolve(target.token,1_200),"a mismatched sign-out must not revoke the victim's session");
    assert.equal(sql.prepare("SELECT revoked_at AS revokedAt FROM auth_sessions WHERE id=?").get(target.sessionId)?.revokedAt,null);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.signout'").get()?.n,auditBefore,
      "a mismatched sign-out must not write a misleading audit record");
    assert.equal(await sessions.revoke(target.sessionId,"account-2","signed_out",1_100),false);

    // The rightful owner can still sign out, and repeating it is idempotent
    // rather than an error, keeping the original revocation reason.
    const identity={sessionId:target.sessionId,accountId:"account-1",email:EMAIL,expiresAt:target.expiresAt,platformRole:"user" as const};
    await accounts.signOut(identity,1_300);
    await accounts.signOut(identity,1_400);
    const row=sql.prepare("SELECT revoked_at AS revokedAt,revoked_reason AS reason FROM auth_sessions WHERE id=?").get(target.sessionId) as Record<string,unknown>;
    assert.equal(row.revokedAt,1_300,"a repeat sign-out must not relabel the original revocation");
    assert.equal(row.reason,"signed_out");
    assert.equal(await sessions.resolve(target.token,1_500),null);
  } finally {sql.close();}
});

test("sign-in rejects unknown address, wrong password and disabled account identically",async()=>{
  const {sql,accounts}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    assert.deepEqual(await accounts.signIn({email:"nobody@example.test",password:PASSWORD},2_000),{status:"rejected"});
    assert.deepEqual(await accounts.signIn({email:EMAIL,password:"wrong password entirely"},2_000),{status:"rejected"});
    assert.deepEqual(await accounts.signIn({email:"not an email!",password:PASSWORD},2_000),{status:"rejected"});
    assert.deepEqual(await accounts.signIn({email:EMAIL,password:""},2_000),{status:"rejected"});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions").get()?.n,0,"no rejected attempt may create a session");

    sql.prepare("UPDATE accounts SET disabled_at=2500 WHERE id='account-1'").run();
    assert.deepEqual(await accounts.signIn({email:EMAIL,password:PASSWORD},3_000),{status:"rejected"},
      "a disabled account must not sign in even with the correct password");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions").get()?.n,0);
    assert.ok((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.signin_rejected'").get()?.n as number)>0);
  } finally {sql.close();}
});

/**
 * Every rejection must do the same work, not merely return the same shape.
 *
 * Spending the same derivation was never enough: only a rejection for an
 * account that exists had an audit row to write, so that path awaited a
 * database write the others did not. Measured on the deployed preview it was
 * worth 60-80 ms on a ~300 ms request - median 342 ms against 266 ms - which is
 * an account-existence oracle for anyone who can send two requests.
 *
 * So this counts the statements, which is the thing that differed. A comment
 * promising comparable work is not a guarantee; an assertion that the two paths
 * execute the same statements is.
 */
function recording(sql:DatabaseSync):{db:Database;queries:string[]} {
  const inner=adapter(sql);
  const queries:string[]=[];
  const shape=(query:string)=>query.replace(/\s+/g," ").trim().slice(0,60);
  const wrap=(query:string,statement:Statement):Statement=>({
    bind:(...values:unknown[])=>wrap(query,statement.bind(...values)),
    async first<T>() {
      const result=await statement.first<T>();queries.push(shape(query));return result;
    },
    async all<T>() {
      const result=await statement.all<T>();queries.push(shape(query));return result;
    },
  });
  return {queries,db:{
    prepare:(query:string)=>wrap(query,inner.prepare(query)),
    batch:inner.batch.bind(inner),
  }};
}

test("the audit recorder ignores prepared statements until execution completes",async()=>{
  const sql=migratedDatabase();
  try {
    const {db,queries}=recording(sql);
    const unused=db.prepare("SELECT ? AS value").bind("unused");
    assert.deepEqual(queries,[],"preparation and binding are not database execution");
    const executed=db.prepare("SELECT ? AS value").bind("executed");
    assert.equal((await executed.first<{value:string}>())?.value,"executed");
    assert.equal(queries.length,1,"only the completed first() is counted");
    await unused.all();
    assert.equal(queries.length,2,"all() is also counted on completion");
  } finally {sql.close();}
});

test("a rejection for an account that exists does the same work as one for an address that does not",async()=>{
  const sql=migratedDatabase();
  try {
    const {db,queries}=recording(sql);
    const accounts=new AccountService(db,ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");

    const capture=async(input:{email:string;password:string},now:number)=>{
      queries.length=0;
      assert.deepEqual(await accounts.signIn(input,now),{status:"rejected"});
      return [...queries];
    };
    // Different buckets, so each attempt really does insert rather than being
    // ignored: the expensive case, and the one the two paths must share.
    const known=await capture({email:EMAIL,password:"wrong password entirely"},1*REJECTION_AUDIT_BUCKET_MS);
    const unknown=await capture({email:"nobody@example.test",password:PASSWORD},2*REJECTION_AUDIT_BUCKET_MS);
    const malformed=await capture({email:"not an email!",password:PASSWORD},3*REJECTION_AUDIT_BUCKET_MS);

    // The known path reads the credential row; the other two have nothing to
    // read. What matters is that all three end in the same audit write, which
    // is the round trip that used to happen on one path only.
    const audit=(list:string[])=>list.filter(q=>q.startsWith("INSERT OR IGNORE INTO audit_events"));
    assert.equal(audit(known).length,1,"a rejection for a real account writes one audit row");
    assert.equal(audit(unknown).length,1,"so does a rejection for an unknown address");
    assert.equal(audit(malformed).length,1,"and so does malformed input");
    assert.deepEqual(audit(unknown),audit(known),"the same statement, not merely a statement");
    assert.deepEqual(audit(malformed),audit(known));

    // Nobody's typed address reaches the log: it would be a privacy leak and an
    // oracle of its own, readable by anyone who can read the log.
    const rows=sql.prepare(`SELECT id,actor_id AS actorId,target_id AS targetId,details_json AS details
      FROM audit_events WHERE action='account.signin_rejected' ORDER BY created_at`)
      .all() as {id:string;actorId:string|null;targetId:string;details:string}[];
    assert.equal(rows.length,3);
    for(const row of rows) {
      assert.ok(!row.id.includes("@")&&!row.details.includes("@")&&!row.targetId.includes("@"),row.id);
      assert.ok(!row.details.includes("nobody")&&!row.details.includes(EMAIL));
    }
    // The subject is the account when there is one, and a shared placeholder
    // when there is not - never an invented actor.
    assert.deepEqual(rows.map(row=>[row.actorId,row.targetId]),[
      ["account-1","account-1"],
      [null,UNKNOWN_SIGNIN_SUBJECT],
      [null,UNKNOWN_SIGNIN_SUBJECT],
    ]);
    assert.deepEqual(rows.map(row=>JSON.parse(row.details).reason),
      ["invalid_credentials","unknown_identifier","malformed_input"]);

    // Bucketed, so repeated guessing cannot grow the table without limit - and
    // the ignored write is still the same round trip, so the paths stay equal.
    const before=(sql.prepare("SELECT COUNT(*) AS n FROM audit_events").get() as {n:number}).n;
    const again=await capture({email:EMAIL,password:"wrong again"},1*REJECTION_AUDIT_BUCKET_MS+5);
    assert.equal(audit(again).length,1,"the statement still runs");
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events").get() as {n:number}).n,before,
      "and adds no row inside the same bucket");
    // The reason is part of the key, so one kind of rejection cannot hide
    // another inside the same hour. Malformed input in the bucket that already
    // holds an unknown-identifier row still records itself.
    await capture({email:"also not an email!",password:PASSWORD},2*REJECTION_AUDIT_BUCKET_MS+7);
    assert.deepEqual(sql.prepare(`SELECT details_json AS d FROM audit_events
      WHERE target_id=? AND created_at BETWEEN ? AND ? ORDER BY d`)
      .all(UNKNOWN_SIGNIN_SUBJECT,2*REJECTION_AUDIT_BUCKET_MS,3*REJECTION_AUDIT_BUCKET_MS-1)
      .map(row=>JSON.parse((row as {d:string}).d).reason),
      ["malformed_input","unknown_identifier"],
      "both reasons are kept in one hour, rather than the first one winning");

    // A disabled account is recorded as disabled, not as a wrong password - and
    // it is its own row even though the account already has one this hour.
    sql.prepare("UPDATE accounts SET disabled_at=? WHERE id='account-1'").run(10);
    await capture({email:EMAIL,password:PASSWORD},1*REJECTION_AUDIT_BUCKET_MS+9);
    assert.deepEqual(sql.prepare(`SELECT details_json AS d FROM audit_events
      WHERE target_id='account-1' AND created_at BETWEEN ? AND ? ORDER BY d`)
      .all(1*REJECTION_AUDIT_BUCKET_MS,2*REJECTION_AUDIT_BUCKET_MS-1)
      .map(row=>JSON.parse((row as {d:string}).d).reason),
      ["disabled","invalid_credentials"]);
  } finally {sql.close();}
});

test("an unknown address still pays the verification cost",async()=>{
  const {sql,accounts}=setup();
  try {
    const started=Date.now();
    await accounts.signIn({email:"nobody@example.test",password:PASSWORD},1_000);
    // A lower bound only: an unknown address must not short-circuit to an
    // instant answer, which would make sign-in an existence oracle by timing.
    assert.ok(Date.now()-started>=10,"unknown-address sign-in returned too fast to have derived a key");
  } finally {sql.close();}
});

test("session creation returns a usable token whose secret is never stored",async()=>{
  const {sql,accounts,sessions}=setup();
  try {
    const signedIn=await registerAndSignIn(sql,accounts);
    const parsed=parseSessionCookie(signedIn.token);
    assert.ok(parsed);
    const stored=sql.prepare("SELECT id,token_hash AS tokenHash,account_id AS accountId,revoked_at AS revokedAt FROM auth_sessions").get() as Record<string,unknown>;
    assert.equal(stored.id,parsed!.id);
    assert.equal(stored.accountId,"account-1");
    assert.equal(stored.revokedAt,null);
    assert.notEqual(stored.tokenHash,parsed!.secret,"the raw secret must not be stored");
    assert.ok(!String(stored.tokenHash).includes(parsed!.secret));
    const identity=await sessions.resolve(signedIn.token,1_002);
    assert.equal(identity?.accountId,"account-1");
    assert.equal(identity?.email,EMAIL);
  } finally {sql.close();}
});

test("session resolution rejects tampering, expiry, revocation and malformed cookies",async()=>{
  const {sql,accounts,sessions}=setup();
  try {
    const signedIn=await registerAndSignIn(sql,accounts);
    const {id,secret}=parseSessionCookie(signedIn.token)!;

    assert.equal(await sessions.resolve(`${id}.${secret}x`,1_002),null,"a modified secret must not resolve");
    assert.equal(await sessions.resolve(`${id}.`,1_002),null);
    assert.equal(await sessions.resolve(`unknown-id.${secret}`,1_002),null,"the secret must be bound to its session id");
    for(const malformed of ["",".","no-separator","a.b c","../../etc",`${id}.${secret}.extra`,null,undefined])
      assert.equal(await sessions.resolve(malformed as string,1_002),null,`malformed cookie ${String(malformed)} must not resolve`);

    assert.equal(await sessions.resolve(signedIn.token,signedIn.expiresAt),null,"an expired session must not resolve");
    assert.equal(await sessions.resolve(signedIn.token,signedIn.expiresAt+1),null);
    assert.ok(await sessions.resolve(signedIn.token,signedIn.expiresAt-1));

    assert.equal(await sessions.revoke(id,"account-1","signed_out",1_500),true);
    assert.equal(await sessions.resolve(signedIn.token,1_600),null,"a revoked session must not resolve");
    const row=sql.prepare("SELECT revoked_at AS revokedAt,revoked_reason AS reason FROM auth_sessions WHERE id=?").get(id) as Record<string,unknown>;
    assert.equal(row.revokedAt,1_500);
    assert.equal(row.reason,"signed_out");
  } finally {sql.close();}
});

test("sign-out revokes only its own session and disabling an account kills every live one",async()=>{
  const {sql,accounts,sessions}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    const a=await accounts.signIn({email:EMAIL,password:PASSWORD},1_001);
    const b=await accounts.signIn({email:EMAIL,password:PASSWORD},1_002);
    assert.equal(a.status,"authenticated");assert.equal(b.status,"authenticated");
    const first=a as Extract<typeof a,{status:"authenticated"}>,second=b as Extract<typeof b,{status:"authenticated"}>;

    await accounts.signOut({sessionId:first.sessionId,accountId:"account-1",email:EMAIL,expiresAt:first.expiresAt,platformRole:"user" as const},1_100);
    assert.equal(await sessions.resolve(first.token,1_200),null);
    assert.ok(await sessions.resolve(second.token,1_200),"signing out one session must not affect the others");

    // A live, unexpired, unrevoked session must stop working the moment the
    // account is disabled - not at its next expiry.
    sql.prepare("UPDATE accounts SET disabled_at=1300 WHERE id='account-1'").run();
    assert.equal(await sessions.resolve(second.token,1_400),null,"a disabled account must not retain an active session");

    sql.prepare("UPDATE accounts SET disabled_at=NULL WHERE id='account-1'").run();
    assert.ok(await sessions.resolve(second.token,1_500));
    await accounts.signOutEverywhere("account-1","password_changed",1_600);
    assert.equal(await sessions.resolve(second.token,1_700),null);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL").get()?.n,0);
    assert.equal(sql.prepare("SELECT revoked_reason AS reason FROM auth_sessions WHERE id=?").get(second.sessionId)?.reason,"password_changed");
  } finally {sql.close();}
});

test("session cookie carries the right security attributes for its environment",async()=>{
  const production={APP_ENV:"production",APP_BASE_URL:"https://origintrophy.com"};
  const cookie=sessionCookie(production,"abc.def",3600);
  assert.ok(cookie.startsWith(`${SESSION_COOKIE_NAME}=abc.def`));
  for(const attribute of ["Path=/","HttpOnly","SameSite=Lax","Secure","Max-Age=3600"])
    assert.ok(cookie.includes(attribute),`production cookie must set ${attribute}`);
  assert.ok(isSecureContext(production));
  assert.ok(isSecureContext({APP_ENV:"development",APP_BASE_URL:"https://staging.example.test"}));
  // Secure would simply be dropped on local http and leave development
  // silently unauthenticated, so it is off there and only there.
  assert.equal(isSecureContext({APP_ENV:"development",APP_BASE_URL:"http://localhost:5173"}),false);
  assert.ok(!sessionCookie({APP_ENV:"development",APP_BASE_URL:"http://localhost:5173"},"abc.def",3600).includes("Secure"));
  assert.equal(isSecureContext({APP_ENV:"development"}),false);
  assert.equal(isSecureContext({APP_ENV:"development",APP_BASE_URL:"not a url"}),false);

  const cleared=clearedSessionCookie(production);
  assert.ok(cleared.includes("Max-Age=0")&&cleared.includes("HttpOnly")&&cleared.includes("Secure"));
  assert.throws(()=>sessionCookie(production,"bad value; Domain=evil.test",3600),/malformed/);
  assert.throws(()=>sessionCookie(production,"abc.def",0),/lifetime/);

  assert.equal(readSessionCookie(`other=1; ${SESSION_COOKIE_NAME}=abc.def; x=2`),"abc.def");
  assert.equal(readSessionCookie(`${SESSION_COOKIE_NAME}=`),null);
  assert.equal(readSessionCookie("other=1"),null);
  assert.equal(readSessionCookie(null),null);
  assert.equal(readSessionCookie(undefined),null);
});

// The deleted oai-authenticated-user-* helper derived identity from request
// headers. Nothing in the auth module may reintroduce that shape: identity comes
// from the session cookie secret, which the client cannot forge without the
// stored hash preimage.
test("no request header can authenticate anyone",async()=>{
  const {sql,accounts,sessions}=setup();
  try {
    await registerAndSignIn(sql,accounts);
    for(const forged of ["account-1","founder@example.test","admin","1","true"]) {
      assert.equal(await sessions.resolve(forged,1_002),null,`raw value ${forged} must not authenticate`);
      assert.equal(await sessions.resolve(`account-1.${forged}`,1_002),null);
    }
    // Knowing the session id is not enough; the secret is required.
    const {id}=parseSessionCookie((await accounts.signIn({email:EMAIL,password:PASSWORD},1_003) as {token:string}).token)!;
    assert.equal(await sessions.resolve(`${id}.guessed-secret`,1_004),null);

    const sources=readdirSync("lib/auth").map(file=>readFileSync(path.join("lib/auth",file),"utf8")).join("\n");
    assert.equal(/oai-authenticated-user/i.test(sources),false,"auth must never read an identity header");
    assert.equal(/headers\(\)/.test(sources),false,"auth identity must not come from request headers");
  } finally {sql.close();}
});

test("auth failures never surface the password, session secret or hash",async()=>{
  const {sql,accounts}=setup();
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
    const signedIn=await accounts.signIn({email:EMAIL,password:PASSWORD},1_001);
    const secret=parseSessionCookie((signedIn as {token:string}).token)!.secret;
    const credential=sql.prepare("SELECT hash FROM account_credentials WHERE account_id='account-1'").get() as {hash:string};

    const messages:string[]=[];
    const collect=(error:unknown)=>{messages.push(String(error),JSON.stringify(error instanceof Error?{message:error.message,stack:error.stack}:error)??"");};
    try { await hashPassword("short",ITERATIONS); } catch(error) { collect(error); }
    try { await hashPassword(PASSWORD,10); } catch(error) { collect(error); }
    try { sessionCookie({APP_ENV:"production"},"bad value",3600); } catch(error) { collect(error); }
    try { await new SessionService(adapter(sql)).revoke("not a valid id!","account-1","signed_out",1); } catch(error) { collect(error); }
    // Audit rows are written on every attempt and are a normal read surface.
    for(const row of sql.prepare("SELECT details_json AS details FROM audit_events").all() as {details:string}[])messages.push(row.details);

    assert.ok(messages.length>=4,"the test must actually have captured error output");
    for(const message of messages) {
      assert.ok(!message.includes(PASSWORD),"an error or audit record leaked the plaintext password");
      assert.ok(!message.includes(secret),"an error or audit record leaked the session secret");
      assert.ok(!message.includes(credential.hash),"an error or audit record leaked the stored password hash");
    }
  } finally {sql.close();}
});

/**
 * The deployed Workers runtime refuses any PBKDF2 call above 100k iterations,
 * through WebCrypto and through node:crypto alike, and that is below the floor
 * this codebase requires: every sign-up and sign-in threw while the Node test
 * runner, which has no such cap, saw nothing. These hold the properties of the
 * scrypt derivation that replaced it, including the ones the runtime forced.
 */
test("the derivation never touches the PBKDF2 path the deployed runtime caps",async()=>{
  const asked:number[]=[];
  const real=crypto.subtle.deriveBits.bind(crypto.subtle);
  const spy=((algorithm:AlgorithmIdentifier&{iterations?:number},...rest:unknown[])=>{
    if(typeof algorithm==="object"&&typeof algorithm.iterations==="number")asked.push(algorithm.iterations);
    return (real as unknown as (...a:unknown[])=>Promise<ArrayBuffer>)(algorithm,...rest);
  }) as typeof crypto.subtle.deriveBits;
  Object.defineProperty(crypto.subtle,"deriveBits",{value:spy,configurable:true,writable:true});
  try {
    const stored=await hashPassword(PASSWORD,MINIMUM_ITERATIONS);
    assert.equal(await verifyPassword(PASSWORD,stored),true);
    assert.deepEqual(asked,[],
      `the derivation asked WebCrypto for ${asked.join(", ")} iterations; the runtime refuses anything above ${WEBCRYPTO_MAX_ITERATIONS_PER_CALL}`);
  } finally {
    Object.defineProperty(crypto.subtle,"deriveBits",{value:real,configurable:true,writable:true});
  }
});

test("the cost is bounded at both ends, and the ceiling is what stops one row exhausting a Worker",async()=>{
  // scrypt's memory and time are both linear in N, so an unbounded N read back
  // from a row is a resource-exhaustion primitive: one mistyped write would take
  // the next sign-in down. Refused before any of it is spent.
  await assert.rejects(hashPassword(PASSWORD,MAXIMUM_ITERATIONS*2),/cost ceiling/);
  await assert.rejects(hashPassword(PASSWORD,Number.MAX_SAFE_INTEGER),/cost ceiling/);
  await assert.rejects(hashPassword(PASSWORD,MINIMUM_ITERATIONS/2),/cost floor/);
  await assert.rejects(hashPassword(PASSWORD,0),/cost floor/);
  await assert.rejects(hashPassword(PASSWORD,-1),/cost floor/);
  await assert.rejects(hashPassword(PASSWORD,1.5),/cost floor/);
  // scrypt requires a power of two, so anything else is refused here rather than
  // surfacing as an opaque runtime error.
  await assert.rejects(hashPassword(PASSWORD,MINIMUM_ITERATIONS+1),/power of two/);
  // Verification of a row outside the policy fails closed; it never throws and
  // never derives.
  const stored=await hashPassword(PASSWORD,MINIMUM_ITERATIONS);
  assert.equal(await verifyPassword(PASSWORD,{...stored,iterations:MAXIMUM_ITERATIONS*2}),false);
  assert.equal(await verifyPassword(PASSWORD,{...stored,iterations:1}),false);
  assert.equal(await verifyPassword(PASSWORD,{...stored,iterations:MINIMUM_ITERATIONS+1}),false);
});

/**
 * The ceiling has to be a cost the runtime can actually hold, or it is not a
 * guard.
 *
 * scrypt's working set is 128 * N * r bytes. A Worker isolate has 128 MiB for
 * everything it does, across concurrent requests, so a derivation that reached
 * for a large share of it would take the isolate down under a handful of
 * simultaneous sign-ins. An earlier ceiling of N=2^20 was 1 GiB at r=8: a
 * mistyped row would have passed both the code check and the database CHECK, and
 * then failed inside the runtime - which is exactly the resource exhaustion the
 * ceiling exists to prevent.
 *
 * So this asserts the one property that matters: `nodeCrypto.scrypt` is never
 * reached with a cost the runtime cannot hold. Not "it throws eventually" -
 * never called at all.
 */
test("a cost the runtime cannot hold never reaches scrypt at all",async()=>{
  const sound=await hashPassword(PASSWORD,DEFAULT_ITERATIONS);
  const original=nodeCrypto.scrypt;
  const asked:unknown[]=[];
  nodeCrypto.scrypt=function(this:unknown,...args:Parameters<typeof nodeCrypto.scrypt>) {
    asked.push((args[3] as {N?:number})?.N);
    return (original as (...a:unknown[])=>unknown).apply(nodeCrypto,args);
  } as typeof nodeCrypto.scrypt;
  try {
    // 32 MiB, 64 MiB, 256 MiB, 1 GiB, and a number no machine could serve.
    for(const cost of [32_768,65_536,262_144,1_048_576,Number.MAX_SAFE_INTEGER]) {
      await assert.rejects(hashPassword(PASSWORD,cost),/cost ceiling/,`hash at N=${cost}`);
      assert.equal(await verifyPassword(PASSWORD,{...sound,iterations:cost}),false,`verify at N=${cost}`);
    }
    assert.deepEqual(asked,[],
      `the runtime was asked to derive at N=${asked.join(", ")}, which it cannot hold`);
  } finally { nodeCrypto.scrypt=original; }

  // The ceiling is the memory budget expressed as a cost, not a round number,
  // and for v1 it is the floor as well: one value, pinned by the version exactly
  // as r, p and the output length are.
  assert.equal(workingSetBytes(MAXIMUM_ITERATIONS),MAXIMUM_WORKING_SET_BYTES);
  assert.equal(MAXIMUM_WORKING_SET_BYTES,16*1024*1024);
  assert.equal(MAXIMUM_ITERATIONS,MINIMUM_ITERATIONS);
  assert.equal(MAXIMUM_ITERATIONS,DEFAULT_ITERATIONS);
  // What the superseded ceiling would have asked the runtime for.
  assert.equal(workingSetBytes(1_048_576),1024*1024*1024);
});

test("the database refuses a scrypt cost the runtime cannot hold",async()=>{
  const sql=migratedDatabase();
  const stored=await hashPassword(PASSWORD,DEFAULT_ITERATIONS);
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at)
    VALUES('a','password','a@example.test','a@example.test',1)`).run();
  const write=(algorithm:string,iterations:number)=>
    sql.prepare(`INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)
      VALUES('a',?,?,?,?,1)`).run(algorithm,iterations,stored.salt,stored.hash);
  // Above the runtime-safe ceiling, below the floor, and the superseded
  // algorithm's own bound - none of them can be written even by a caller that
  // bypasses this module entirely.
  for(const iterations of [32_768,1_048_576,2_097_152,1024,0])
    assert.throws(()=>write("scrypt-v1",iterations),
      /account_credentials_iterations/,`scrypt-v1 at N=${iterations}`);
  assert.throws(()=>write("argon2id",DEFAULT_ITERATIONS),/account_credentials_algorithm/);
  assert.throws(()=>write("pbkdf2-sha256",100_000),/account_credentials_iterations/);
  // And the one value v1 does deploy with is accepted.
  write("scrypt-v1",DEFAULT_ITERATIONS);
  assert.equal((sql.prepare("SELECT iterations AS n FROM account_credentials").get() as {n:number}).n,
    DEFAULT_ITERATIONS);
});

test("the algorithm name is versioned, and a row under any other name is refused",async()=>{
  const stored=await hashPassword(PASSWORD,MINIMUM_ITERATIONS);
  assert.equal(stored.algorithm,"scrypt-v1");
  assert.equal(PASSWORD_ALGORITHM,"scrypt-v1");
  assert.match(PASSWORD_ALGORITHM,/-v\d+$/,"the version is part of the name, so parameters can change safely");
  // r, p and the output length are pinned by the version rather than stored, so
  // the version is the only thing that can make them mean something else.
  assert.equal(SCRYPT_BLOCK_SIZE,8);
  assert.equal(SCRYPT_PARALLELISM,5);
  assert.equal(Buffer.from(stored.hash,"base64").length,32);
  // The superseded name, and anything unknown, fails closed rather than being
  // replayed under the new parameters.
  for(const algorithm of ["pbkdf2-sha256","pbkdf2-sha256-chained","scrypt","scrypt-v2","md5"])
    assert.equal(await verifyPassword(PASSWORD,{...stored,algorithm}),false,algorithm);
  assert.equal(needsRehash({...stored,algorithm:"pbkdf2-sha256"},MINIMUM_ITERATIONS),true);
});

test("the default cost is the one the deployed runtime actually runs",async()=>{
  const stored=await hashPassword(PASSWORD,DEFAULT_ITERATIONS);
  assert.equal(stored.iterations,DEFAULT_ITERATIONS);
  assert.equal(await verifyPassword(PASSWORD,stored),true);
  assert.equal(await verifyPassword(PASSWORD+"x",stored),false);
  // 128 * N * r is the working set: the rung that leaves room in a 128 MiB
  // isolate for more than one request at a time.
  assert.equal(128*DEFAULT_ITERATIONS*SCRYPT_BLOCK_SIZE,16*1024*1024);
});
