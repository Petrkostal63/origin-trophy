import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Every file in `drizzle/` is applied by D1, through
 * `wrangler d1 migrations apply`, and D1 applies a file in exactly one way: as
 * one transaction, with foreign keys enforced, refusing any transaction control
 * inside it.
 *
 * Migration 0016 once carried its own BEGIN/COMMIT. Every harness in this suite
 * applied migrations as bare scripts, so nothing noticed, and the first real
 * apply on D1 rejected the file outright. These two checks are what would have
 * caught it: one reads every file for transaction control, the other applies
 * the whole chain the way D1 does.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();

/** The same harness the 0016 migration suite uses; see `applyAsD1` there. */
function applyAsD1(sql:DatabaseSync,text:string) {
  sql.exec("PRAGMA foreign_keys=ON");
  sql.exec("BEGIN");
  try {sql.exec(text);sql.exec("COMMIT");}
  catch(error) {
    try {sql.exec("ROLLBACK");}
    catch(rollback) {if(!/no transaction is active/.test(String(rollback)))throw rollback;}
    throw error;
  }
}

/** A migration's statements, comments and statement-breakpoint markers removed. */
const statements=(text:string)=>text.replace(/--[^\n]*/g,"").split(";").map(part=>part.trim()).filter(Boolean);

/**
 * A statement that is nothing but transaction control. A bare `END` is left
 * out on purpose: it is also how a trigger body closes, and the trigger itself
 * is fine. `END TRANSACTION` is not ambiguous and is caught.
 */
const TRANSACTION_CONTROL=new RegExp("^(?:"+[
  String.raw`BEGIN(?:\s+(?:DEFERRED|IMMEDIATE|EXCLUSIVE))?(?:\s+TRANSACTION(?:\s+\S+)?)?`,
  String.raw`(?:COMMIT|END)\s+TRANSACTION(?:\s+\S+)?`,
  String.raw`COMMIT`,
  String.raw`ROLLBACK(?:\s[\s\S]*)?`,
  String.raw`SAVEPOINT\s+\S+`,
  String.raw`RELEASE(?:\s+SAVEPOINT)?\s+\S+`,
].join("|")+")$","i");

test("the transaction-control check recognises what it is looking for, and only that",()=>{
  for(const statement of ["BEGIN","begin transaction","BEGIN IMMEDIATE","BEGIN EXCLUSIVE TRANSACTION",
    "COMMIT","commit transaction","END TRANSACTION","ROLLBACK","ROLLBACK TO SAVEPOINT rebuild",
    "SAVEPOINT rebuild","RELEASE rebuild","RELEASE SAVEPOINT rebuild"])
    assert.match(statement,TRANSACTION_CONTROL,statement);
  for(const statement of ["END","CREATE TABLE `begin_marker` (`id` text)","PRAGMA defer_foreign_keys=ON",
    "CREATE TRIGGER stamp AFTER INSERT ON t BEGIN UPDATE t SET at=1","INSERT INTO commits(id) VALUES (1)"])
    assert.doesNotMatch(statement,TRANSACTION_CONTROL,statement);
  // Comments may talk about BEGIN and COMMIT freely; only statements count.
  assert.deepEqual(statements("-- runs inside BEGIN/COMMIT\nCREATE TABLE a (id text);--> statement-breakpoint\nBEGIN;"),
    ["CREATE TABLE a (id text)","BEGIN"]);
});

test("no migration carries transaction control, which D1 refuses",()=>{
  const found=migrations().flatMap(file=>statements(readFileSync(`drizzle/${file}`,"utf8"))
    .filter(statement=>TRANSACTION_CONTROL.test(statement)).map(statement=>`${file}: ${statement}`));
  assert.deepEqual(found,[]);
});

test("the whole chain applies to a fresh database exactly the way D1 applies it",()=>{
  // This is the production path: a new D1 database receiving every file in
  // order, each in its own transaction, with foreign keys enforced throughout.
  const sql=new DatabaseSync(":memory:");
  try {
    for(const file of migrations()) {
      try {applyAsD1(sql,readFileSync(`drizzle/${file}`,"utf8"));}
      catch(error) {assert.fail(`${file} does not apply the way D1 applies it: ${(error as Error).message}`);}
    }
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.equal((sql.prepare("PRAGMA integrity_check").get() as {integrity_check:string}).integrity_check,"ok");
    // No rebuild left a scratch or legacy copy of a table behind.
    assert.deepEqual(sql.prepare(`SELECT name FROM sqlite_master WHERE type='table'
      AND (substr(name,1,2)='__' OR name GLOB '*_legacy')`).all(),[]);
  } finally {sql.close();}
});

test("0030 applies cleanly on top of 0029, keeping the table intact and the new column empty",()=>{
  const sql=new DatabaseSync(":memory:");
  try {
    const files=migrations();
    const at=files.findIndex(file=>file.startsWith("0030_"));
    assert.ok(at>0&&files[at-1].startsWith("0029_"),"0030 follows 0029");
    for(const file of files.slice(0,at))applyAsD1(sql,readFileSync(`drizzle/${file}`,"utf8"));
    const columns=()=>(sql.prepare("PRAGMA table_info(payment_orders)").all() as {name:string}[]).map(column=>column.name);
    assert.ok(!columns().includes("provider_closed_at"));
    applyAsD1(sql,readFileSync(`drizzle/${files[at]}`,"utf8"));
    assert.ok(columns().includes("provider_closed_at"));
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});

test("0031 applies cleanly on top of 0030 and adds an empty re-entry approvals table",()=>{
  const sql=new DatabaseSync(":memory:");
  try {
    const files=migrations();
    const at=files.findIndex(file=>file.startsWith("0031_"));
    assert.ok(at>0&&files[at-1].startsWith("0030_"),"0031 follows 0030");
    for(const file of files.slice(0,at))applyAsD1(sql,readFileSync(`drizzle/${file}`,"utf8"));
    const tables=()=>(sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]).map(row=>row.name);
    assert.ok(!tables().includes("company_reentry_approvals"));
    applyAsD1(sql,readFileSync(`drizzle/${files[at]}`,"utf8"));
    assert.ok(tables().includes("company_reentry_approvals"));
    assert.deepEqual((sql.prepare("PRAGMA table_info(company_reentry_approvals)").all() as {name:string}[]).map(column=>column.name),
      ["dispute_order_id","lost_minor","company_id","approved_by","approved_at","note"]);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM company_reentry_approvals").get() as {n:number}).n,0);
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});

test("0032 applies cleanly on top of 0031 and adds an empty top-up cap exceptions table with its limits",()=>{
  const sql=new DatabaseSync(":memory:");
  try {
    const files=migrations();
    const at=files.findIndex(file=>file.startsWith("0032_"));
    assert.ok(at>0&&files[at-1].startsWith("0031_"),"0032 follows 0031");
    for(const file of files.slice(0,at))applyAsD1(sql,readFileSync(`drizzle/${file}`,"utf8"));
    const tables=()=>(sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]).map(row=>row.name);
    assert.ok(!tables().includes("company_topup_cap_exceptions"));
    applyAsD1(sql,readFileSync(`drizzle/${files[at]}`,"utf8"));
    assert.ok(tables().includes("company_topup_cap_exceptions"));
    assert.deepEqual((sql.prepare("PRAGMA table_info(company_topup_cap_exceptions)").all() as {name:string}[]).map(column=>column.name),
      ["id","company_id","cap","starts_at","ends_at","granted_by","note","created_at"]);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM company_topup_cap_exceptions").get() as {n:number}).n,0);
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});
