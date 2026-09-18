import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Migration 0015 adds the one table this slice needs: the change request a
 * reviewer writes and the applicant reads.
 *
 * It is a plain CREATE TABLE - nothing existing is altered - so unlike 0013 and
 * 0014 there is no ADD COLUMN trap and no rebuild. What these tests hold is the
 * shape: a change request always carries a reason somebody can act on, a round
 * is either open or closed with both of its columns together, and an application
 * never has two open rounds at once.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
const MIGRATION="0015_application_change_requests.sql";

function databaseBefore() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of migrations()) {
    if(file===MIGRATION)break;
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  }
  return sql;
}

const tableExists=(sql:DatabaseSync,name:string)=>Boolean(
  sql.prepare("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name=?").get(name));

/** An application that already exists when the migration runs. */
function seed(sql:DatabaseSync) {
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,work_email_verified_at,created_at)
    VALUES ('applicant','password','applicant@personal.test','applicant@personal.test',900,900)`).run();
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,work_email_verified_at,created_at)
    VALUES ('reviewer','password','reviewer@operator.test','reviewer@operator.test',900,900)`).run();
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,created_at)
    VALUES ('company-1','company-1','Acme','Acme s.r.o.','CZ-1','acme.test','CZ','Technology',1)`).run();
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,updated_at)
    VALUES ('application-1','company-1','applicant','submitted',1)`).run();
}

const NOTES="The registered name does not match the register entry.";

const insert=(sql:DatabaseSync,overrides:Record<string,unknown>={})=>{
  const rowValues={id:"cr-1",applicationId:"application-1",companyId:"company-1",
    reviewerId:"reviewer",notes:NOTES,requestedAt:10,requestedRevision:2,
    resolvedAt:null,resolvedRevision:null,...overrides};
  sql.prepare(`INSERT INTO application_change_requests(id,application_id,company_id,reviewer_id,
    notes,requested_at,requested_revision,resolved_at,resolved_revision)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(rowValues.id as string,rowValues.applicationId as string,rowValues.companyId as string,
      rowValues.reviewerId as string,rowValues.notes as string,rowValues.requestedAt as number,
      rowValues.requestedRevision as number,rowValues.resolvedAt as number|null,
      rowValues.resolvedRevision as number|null);
};

test("the migration applies over existing applications and leaves them untouched",()=>{
  const sql=databaseBefore();
  try {
    assert.equal(tableExists(sql,"application_change_requests"),false);
    seed(sql);
    sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

    assert.equal(tableExists(sql,"application_change_requests"),true);
    const application=sql.prepare("SELECT state,revision FROM applications WHERE id='application-1'")
      .get() as {state:string;revision:number};
    assert.deepEqual([application.state,application.revision],["submitted",1]);
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.deepEqual(sql.prepare("PRAGMA integrity_check").all()
      .map(row=>(row as {integrity_check:string}).integrity_check),["ok"]);
  } finally {sql.close();}
});

test("a change request always carries a reason the applicant can act on",()=>{
  const sql=databaseBefore();
  try {
    seed(sql);sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));
    insert(sql);
    // Nothing that leaves the applicant guessing.
    assert.throws(()=>insert(sql,{id:"cr-2",notes:""}),/change_requests_notes/);
    assert.throws(()=>insert(sql,{id:"cr-3",notes:"too short"}),/change_requests_notes/);
    assert.throws(()=>insert(sql,{id:"cr-4",notes:"   ".padEnd(40," ")}),/change_requests_notes/);
    assert.throws(()=>insert(sql,{id:"cr-5",notes:"x".repeat(2_001)}),/change_requests_notes/);
    // ...and neither side of the row may dangle.
    assert.throws(()=>insert(sql,{id:"cr-6",applicationId:"nothing"}),/FOREIGN KEY|constraint/i);
    assert.throws(()=>insert(sql,{id:"cr-7",reviewerId:"nobody"}),/FOREIGN KEY|constraint/i);
    assert.throws(()=>insert(sql,{id:"cr-8",companyId:"nothing"}),/FOREIGN KEY|constraint/i);
  } finally {sql.close();}
});

test("a round is open or closed as one fact, and only one may be open",()=>{
  const sql=databaseBefore();
  try {
    seed(sql);sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));
    insert(sql);

    // Resolved and the revision it was resolved at exist together or not at all.
    assert.throws(()=>sql.prepare("UPDATE application_change_requests SET resolved_at=20 WHERE id='cr-1'").run(),
      /change_requests_resolution/);
    assert.throws(()=>sql.prepare("UPDATE application_change_requests SET resolved_revision=3 WHERE id='cr-1'").run(),
      /change_requests_resolution/);

    // Two open rounds on one application would make "the thing you must fix"
    // ambiguous, so the partial index refuses the second.
    assert.throws(()=>insert(sql,{id:"cr-second"}),/UNIQUE|constraint/i);

    // Closing the first one lets the next round open, which is what a second
    // pass over a resubmitted application is.
    sql.prepare("UPDATE application_change_requests SET resolved_at=20,resolved_revision=3 WHERE id='cr-1'").run();
    insert(sql,{id:"cr-second",requestedRevision:4});
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM application_change_requests").get() as {n:number}).n,2);
    assert.equal((sql.prepare(`SELECT COUNT(*) AS n FROM application_change_requests
      WHERE resolved_at IS NULL`).get() as {n:number}).n,1);

    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});
