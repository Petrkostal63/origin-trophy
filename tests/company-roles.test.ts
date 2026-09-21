import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  authorizeCompany, canWriteAsRole, WRITE_ROLES, type CompanyWorkEmailClaim, type Identity, type Role,
} from "../lib/preseason/authorization.ts";
import {
  COMPANY_MAY_WRITE_BRAND, companyMayWriteBrandBindings,
} from "../lib/preseason/company-workflow.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The Owner/Admin/Viewer role/capability boundary, exercised directly rather
 * than only incidentally through the one feature (brand assets) that
 * currently writes through it.
 *
 * `COMPANY_MAY_WRITE_BRAND` is not brand-specific in what it checks - it names
 * no brand-asset table - so these tests apply it to a plain write on
 * `companies` to prove it is the canonical, reusable company-write guard the
 * P0.3 status notes describe, and that it cannot drift from `authorizeCompany`
 * (`WRITE_ROLES` is the single list both derive from).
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

/** Holds a service at its transaction boundary so another write can land first. */
function heldAtTransaction(db:Database) {
  let release=()=>{}; let arrived=()=>{};
  const gate=new Promise<void>(settle=>{release=settle;});
  const reached=new Promise<void>(settle=>{arrived=settle;});
  const held:Database={
    prepare:(query:string)=>db.prepare(query),
    async batch<T>(statements:Statement[]) { arrived();await gate;return db.batch<T>(statements); },
  };
  return {db:held,release,reached};
}

type Fixture={sql:DatabaseSync;db:Database};

/**
 * A company with an owner, an admin, a viewer-role member, a second unrelated
 * company with its own owner, and a stranger with no relationship to either.
 * Seeded directly, exactly as the brand-asset suite does: the journey that
 * produces these rows is covered by the submission/review suites, and what is
 * under test here is the role boundary itself.
 */
function setup():Fixture {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const account=(id:string,email:string)=>
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
      work_email_verified_at,created_at) VALUES (?,'password',?,?,1,1,1)`).run(id,email,email);
  const company=(id:string,domain:string)=>
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,
      country,sector,summary,created_at) VALUES (?,?,?,?,?,?,'CZ','Manufacturing','',1)`)
      .run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,domain);
  const member=(companyId:string,accountId:string,role:Role)=>
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,?,1)")
      .run(companyId,accountId,role);
  const claim=(companyId:string,accountId:string,domain:string)=>
    sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,
      verified_at,created_at) VALUES (?,?,?,?,1,1)`).run(companyId,accountId,domain,`petr@${domain}`);

  account("owner","owner@personal.test");
  account("admin","admin@personal.test");
  account("colleague","colleague@personal.test");
  account("rival","rival@personal.test");
  account("stranger","stranger@personal.test");
  company("acme","acme.test");
  company("rival-co","rival.test");
  member("acme","owner","owner");
  member("acme","admin","admin");
  member("acme","colleague","viewer");
  member("rival-co","rival","owner");
  claim("acme","owner","acme.test");
  claim("acme","admin","acme.test");
  claim("acme","colleague","acme.test");
  claim("rival-co","rival","rival.test");

  return {sql,db};
}

/** Runs the exported SQL guard directly against a plain company write. */
function guardedSummaryWrite(sql:DatabaseSync,accountId:string,companyId:string,summary:string) {
  const authorized=companyMayWriteBrandBindings(accountId,companyId);
  return sql.prepare(`UPDATE companies SET summary=? WHERE id=? AND ${COMPANY_MAY_WRITE_BRAND}`)
    .run(summary,companyId,...authorized).changes;
}

const summary=(sql:DatabaseSync,companyId:string)=>
  (sql.prepare("SELECT summary FROM companies WHERE id=?").get(companyId) as {summary:string}).summary;

// 1
test("the SQL write guard accepts exactly the roles authorizeCompany accepts",()=>{
  const fixture=setup();
  try {
    // Owner and admin - the members of WRITE_ROLES - may write.
    assert.equal(guardedSummaryWrite(fixture.sql,"owner","acme","Written by owner"),1);
    assert.equal(summary(fixture.sql,"acme"),"Written by owner");
    assert.equal(guardedSummaryWrite(fixture.sql,"admin","acme","Written by admin"),1);
    assert.equal(summary(fixture.sql,"acme"),"Written by admin");

    // Viewer may not, and the row is left exactly as the last accepted write
    // left it - a refusal is total, not a partial write.
    assert.equal(guardedSummaryWrite(fixture.sql,"colleague","acme","Written by viewer"),0);
    assert.equal(summary(fixture.sql,"acme"),"Written by admin");

    // Every WRITE_ROLES entry really is accepted, and nothing outside it is -
    // this is what stops the SQL fragment's role list from silently drifting
    // from the one `authorizeCompany` enforces in memory.
    for(const role of WRITE_ROLES)assert.equal(canWriteAsRole(role),true);
    assert.equal((["owner","admin","viewer"] as Role[]).filter(role=>!canWriteAsRole(role)).length,1);
  } finally {fixture.sql.close();}
});

// 2
test("a stranger, another company's owner, and a missing claim all write nothing",()=>{
  const fixture=setup();
  try {
    // No membership at all.
    assert.equal(guardedSummaryWrite(fixture.sql,"stranger","acme","x"),0);
    // A real owner - of a different company.
    assert.equal(guardedSummaryWrite(fixture.sql,"rival","acme","x"),0);
    // A member of THIS company whose company-scoped claim was withdrawn:
    // membership alone is not Business standing, on the write path exactly as
    // on the submission path this guard was introduced for.
    fixture.sql.prepare("DELETE FROM business_work_email_claims WHERE account_id='owner'").run();
    assert.equal(guardedSummaryWrite(fixture.sql,"owner","acme","x"),0);
    assert.equal(summary(fixture.sql,"acme"),"");
  } finally {fixture.sql.close();}
});

// 3
test("a disabled or deactivated account writes nothing even with an owner role",()=>{
  const fixture=setup();
  try {
    fixture.sql.prepare("UPDATE accounts SET disabled_at=5,lifecycle_state='suspended' WHERE id='owner'").run();
    assert.equal(guardedSummaryWrite(fixture.sql,"owner","acme","x"),0);
    fixture.sql.prepare("UPDATE accounts SET disabled_at=6,lifecycle_state='self_deactivated' WHERE id='owner'").run();
    assert.equal(guardedSummaryWrite(fixture.sql,"owner","acme","x"),0);
    fixture.sql.prepare("UPDATE accounts SET disabled_at=NULL,lifecycle_state='active' WHERE id='owner'").run();
    assert.equal(guardedSummaryWrite(fixture.sql,"owner","acme","Back to active"),1);
  } finally {fixture.sql.close();}
});

// 4 - TOCTOU
test("a write authorized before a transaction opens writes nothing if the role is demoted first",async()=>{
  const fixture=setup();
  try {
    /**
     * The shape every writer in this codebase follows: authorize once, up
     * front, for a precise error message, and let the SQL guard - not the
     * earlier check - decide whether the eventual write actually lands. The
     * pre-check is deliberately real `authorizeCompany`, reading the same
     * membership/claim rows a production caller would, so the gap this test
     * opens is the same one `COMPANY_MAY_WRITE_BRAND` was written to close.
     */
    async function writeSummary(db:Database,accountId:string,companyId:string,text:string) {
      const identity=await db.prepare("SELECT id AS accountId, work_email_verified_at AS workEmailVerifiedAt, disabled_at AS disabledAt FROM accounts WHERE id=?")
        .bind(accountId).first<Identity>();
      const membership=await db.prepare("SELECT company_id AS companyId, account_id AS accountId, role FROM memberships WHERE account_id=? AND company_id=?")
        .bind(accountId,companyId).first<{companyId:string;accountId:string;role:Role}>();
      const claim=await db.prepare(`SELECT company_id AS companyId, account_id AS accountId, verified_at AS verifiedAt
        FROM business_work_email_claims WHERE account_id=? AND company_id=?`)
        .bind(accountId,companyId).first<CompanyWorkEmailClaim>();
      authorizeCompany(identity,membership,companyId,true,claim); // throws with a precise reason if this fails
      const authorized=companyMayWriteBrandBindings(accountId,companyId);
      const result=await db.batch<{id:string}>([
        db.prepare(`UPDATE companies SET summary=? WHERE id=? AND ${COMPANY_MAY_WRITE_BRAND} RETURNING id`)
          .bind(text,companyId,...authorized),
      ]);
      return result[0].results.length;
    }

    const held=heldAtTransaction(fixture.db);
    const inFlight=writeSummary(held.db,"owner","acme","A late edit");
    await held.reached;
    // Authorized when the pre-check ran, not when the write commits: the
    // membership is demoted between the two.
    fixture.sql.prepare("UPDATE memberships SET role='viewer' WHERE account_id='owner' AND company_id='acme'").run();
    held.release();

    assert.equal(await inFlight,0,"a demotion in flight must leave the guarded write with nothing to affect");
    assert.equal(summary(fixture.sql,"acme"),"");
  } finally {fixture.sql.close();}
});

// 5 - TOCTOU
test("a write authorized before a transaction opens writes nothing if the account is disabled first",async()=>{
  const fixture=setup();
  try {
    async function writeSummary(db:Database,accountId:string,companyId:string,text:string) {
      const identity=await db.prepare("SELECT id AS accountId, work_email_verified_at AS workEmailVerifiedAt, disabled_at AS disabledAt FROM accounts WHERE id=?")
        .bind(accountId).first<Identity>();
      const membership=await db.prepare("SELECT company_id AS companyId, account_id AS accountId, role FROM memberships WHERE account_id=? AND company_id=?")
        .bind(accountId,companyId).first<{companyId:string;accountId:string;role:Role}>();
      const claim=await db.prepare(`SELECT company_id AS companyId, account_id AS accountId, verified_at AS verifiedAt
        FROM business_work_email_claims WHERE account_id=? AND company_id=?`)
        .bind(accountId,companyId).first<CompanyWorkEmailClaim>();
      authorizeCompany(identity,membership,companyId,true,claim);
      const authorized=companyMayWriteBrandBindings(accountId,companyId);
      const result=await db.batch<{id:string}>([
        db.prepare(`UPDATE companies SET summary=? WHERE id=? AND ${COMPANY_MAY_WRITE_BRAND} RETURNING id`)
          .bind(text,companyId,...authorized),
      ]);
      return result[0].results.length;
    }

    const held=heldAtTransaction(fixture.db);
    const inFlight=writeSummary(held.db,"admin","acme","A late edit");
    await held.reached;
    fixture.sql.prepare("UPDATE accounts SET disabled_at=9,lifecycle_state='suspended' WHERE id='admin'").run();
    held.release();

    assert.equal(await inFlight,0);
    assert.equal(summary(fixture.sql,"acme"),"");
  } finally {fixture.sql.close();}
});
