import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

/**
 * The lifecycle columns are added to `accounts`, which is the most heavily
 * referenced table in this schema. The migration therefore uses ALTER TABLE ADD
 * COLUMN rather than the create/copy/drop/rename rebuild a generator would emit:
 * a rebuild has to DROP the table every foreign key points at, inside a
 * migration transaction where PRAGMA foreign_keys cannot be turned off. These
 * tests apply the real chain, with foreign keys on and with real child rows, and
 * prove nothing is dropped and nothing is lost.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
const MIGRATION="0012_account_lifecycle_notifications.sql";

function databaseBefore() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of migrations()) {
    if(file===MIGRATION)break;
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  }
  return sql;
}

const ACTIVE={id:"account-active",provider:"password",subject:"live@example.test",
  email:"live@example.test",emailVerifiedAt:1_200,workEmailVerifiedAt:null,disabledAt:null,createdAt:1_000};
const DISABLED={id:"account-disabled",provider:"password",subject:"dead@example.test",
  email:"dead@example.test",emailVerifiedAt:null,workEmailVerifiedAt:1_300,disabledAt:1_900,createdAt:1_100};

function seed(sql:DatabaseSync) {
  const insert=sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
    work_email_verified_at,disabled_at,created_at) VALUES (?,?,?,?,?,?,?,?)`);
  for(const row of [ACTIVE,DISABLED])
    insert.run(row.id,row.provider,row.subject,row.email,row.emailVerifiedAt,
      row.workEmailVerifiedAt,row.disabledAt,row.createdAt);
  // One child row in every table that points at accounts through a foreign key,
  // so a rebuild of `accounts` could not pass this test silently.
  sql.prepare(`INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)
    VALUES (?,'pbkdf2-sha256',210000,'c2FsdA==','aGFzaA==',1000)`).run(ACTIVE.id);
  sql.prepare(`INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at)
    VALUES ('session-1','hash-1',?,1000,9000,1000)`).run(ACTIVE.id);
  sql.prepare(`INSERT INTO auth_tokens(id,token_hash,account_id,purpose,request_id,created_at,expires_at)
    VALUES ('token-1','hash-2',?,'password_reset','queue-legacy-lifec1',1000,9000)`).run(ACTIVE.id);
  sql.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,
    delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,created_at,updated_at)
    VALUES ('outbox-1','queue-legacy-lifec1','password_reset',?,'token-1',?,'password_reset:queue-legacy-lifec1',
      'v1-aes-256-gcm','k','n','c','pending',0,1000,1000)`).run(ACTIVE.id,ACTIVE.email);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES (?,'operator',1000)").run(DISABLED.id);
}

const tableExists=(sql:DatabaseSync,name:string)=>Boolean(
  sql.prepare("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name=?").get(name));
const columns=(sql:DatabaseSync,table:string)=>
  (sql.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).map(row=>row.name);

test("the lifecycle migration preserves every existing account column",()=>{
  const sql=databaseBefore();
  try {
    assert.equal(columns(sql,"accounts").includes("lifecycle_state"),false);
    assert.equal(tableExists(sql,"account_notification_preferences"),false);
    seed(sql);

    sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

    const rows=sql.prepare(`SELECT id,provider,subject,email,email_verified_at AS emailVerifiedAt,
      work_email_verified_at AS workEmailVerifiedAt,disabled_at AS disabledAt,created_at AS createdAt,
      lifecycle_state AS lifecycleState,deletion_requested_at AS deletionRequestedAt
      FROM accounts ORDER BY id`).all() as Record<string,unknown>[];
    assert.equal(rows.length,2);
    for(const [index,original] of [ACTIVE,DISABLED].entries())
      for(const [key,expected] of Object.entries(original))
        assert.equal(rows[index][key],expected,`${original.id}.${key} must be preserved`);

    // The new facts: an untouched account is active, and a disable that predates
    // the lifecycle model is labelled as what it can only have been - an
    // operator action, since no self-service path to it existed before now.
    assert.equal(rows[0].lifecycleState,"active");
    assert.equal(rows[0].deletionRequestedAt,null);
    assert.equal(rows[1].lifecycleState,"suspended");
    assert.equal(rows[1].deletionRequestedAt,null);
    // ...and the backfill leaves every row satisfying the new CHECK.
    assert.equal((sql.prepare(`SELECT COUNT(*) AS n FROM accounts
      WHERE NOT (lifecycle_state='active' OR disabled_at IS NOT NULL)`).get() as {n:number}).n,0);
  } finally {sql.close();}
});

test("nothing that references accounts is dropped, renamed or orphaned",()=>{
  const sql=databaseBefore();
  try {
    seed(sql);
    sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

    assert.equal(tableExists(sql,"__new_accounts"),false,
      "a rebuild would have left or needed this transient table");
    for(const [table,expected] of [["account_credentials",1],["auth_sessions",1],["auth_tokens",1],
      ["auth_mail_outbox",1],["platform_roles",1]] as const)
      assert.equal((sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {n:number}).n,expected,
        `${table} must be untouched`);
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.deepEqual(sql.prepare("PRAGMA integrity_check").all().map(row=>(row as {integrity_check:string}).integrity_check),
      ["ok"]);
    // The unique indexes on accounts still exist and still bite.
    assert.throws(()=>sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at)
      VALUES ('other','password','x@example.test',?,1)`).run(ACTIVE.email),/UNIQUE|constraint/i);
    // ...and the constraints the migration installs are live on the real table,
    // not only in the schema file.
    const update=(sets:string)=>sql.prepare(`UPDATE accounts SET ${sets} WHERE id=?`).run(ACTIVE.id);
    assert.throws(()=>update("lifecycle_state='self_deactivated'"),/accounts_lifecycle_enforcement/);
    assert.throws(()=>update("lifecycle_state='nonsense',disabled_at=1"),/accounts_lifecycle_state/);
    assert.throws(()=>update("lifecycle_state='deletion_requested',disabled_at=1"),/accounts_deletion_request/);
    assert.throws(()=>update("deletion_requested_at=1"),/accounts_deletion_scope/);
    update("lifecycle_state='deletion_requested',disabled_at=1,deletion_requested_at=1");
  } finally {sql.close();}
});

test("the migration chain applies with foreign keys on and introduces both features exactly once",()=>{
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  try {
    let lifecycleSeen=false;
    for(const file of migrations()) {
      sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
      const hasLifecycle=columns(sql,"accounts").includes("lifecycle_state");
      if(hasLifecycle)lifecycleSeen=true;
      if(lifecycleSeen)assert.ok(hasLifecycle,`after ${file} the lifecycle column must still be there`);
      assert.equal(tableExists(sql,"__new_accounts"),false,`${file} must not leave a rebuild table behind`);
    }
    assert.ok(lifecycleSeen,"the chain must introduce the lifecycle column");
    assert.ok(columns(sql,"accounts").includes("deletion_requested_at"));
    assert.ok(tableExists(sql,"account_notification_preferences"));
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});
