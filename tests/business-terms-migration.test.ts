import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Migration 0018 adds one table: `application_terms_acceptances`.
 *
 * It is a pure addition - no rebuild, no column change, no backfill - and the
 * absence of a backfill is the point rather than an omission. An application
 * submitted before these terms existed accepted something else, and writing a
 * row that claims otherwise would fabricate a legal acceptance. So a
 * pre-existing application keeps the `terms_version` it was actually submitted
 * under, gains no acceptance row, and is distinguishable from a new one forever.
 *
 * What the tests hold beyond that: the two uniqueness rules that make the
 * evidence trustworthy - one acceptance per submission round, and one per
 * winning submission mutation - are enforced by the DATABASE and not only by
 * the service, and the foreign keys make an orphan acceptance impossible.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
const MIGRATION="0018_business_participation_terms.sql";

function databaseBefore() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of migrations()) {
    if(file===MIGRATION)break;
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  }
  return sql;
}

const apply=(sql:DatabaseSync)=>sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

function seedSubmittedApplication(sql:DatabaseSync,suffix:string,termsVersion:string|null) {
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at)
    VALUES (?,'password',?,?,1)`)
    .run(`account-${suffix}`,`subject-${suffix}`,`owner-${suffix}@acme.test`);
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,
    sector,summary,created_at) VALUES (?,?,'Acme','Acme s.r.o.','CZ-1',?,'CZ','Technology','',1)`)
    .run(`company-${suffix}`,`company-${suffix}`,`acme-${suffix}.test`);
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,terms_version,revision,updated_at)
    VALUES (?,?,?,'submitted',?,2,1)`)
    .run(`application-${suffix}`,`company-${suffix}`,`account-${suffix}`,termsVersion);
}

test("the new table applies over existing applications and invents no acceptance for them",()=>{
  const sql=databaseBefore();
  try {
    seedSubmittedApplication(sql,"1","business-submission-disclosure-2026-09");
    seedSubmittedApplication(sql,"2",null);
    apply(sql);

    const rows=sql.prepare(`SELECT id,state,terms_version AS termsVersion,revision
      FROM applications ORDER BY id`).all() as Record<string,unknown>[];
    assert.deepEqual(rows.map(application=>[application.state,application.termsVersion]),
      [["submitted","business-submission-disclosure-2026-09"],["submitted",null]],
      "an application submitted before these terms keeps exactly what it was submitted under");
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM application_terms_acceptances")
      .get() as {n:number}).n,0,
      "and is never retroactively recorded as having accepted them");

    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.deepEqual(sql.prepare("PRAGMA integrity_check").all()
      .map(row=>(row as {integrity_check:string}).integrity_check),["ok"]);
  } finally {sql.close();}
});

test("the database itself allows one acceptance per round and per winning mutation",()=>{
  const sql=databaseBefore();
  try {
    seedSubmittedApplication(sql,"1","business-participation-terms-2026-09-22");
    apply(sql);
    const insert=(id:string,revision:number,mutation:string,version="business-participation-terms-2026-09-22")=>
      sql.prepare(`INSERT INTO application_terms_acceptances(id,application_id,company_id,account_id,
        terms_version,application_revision,accepted_at,mutation_id) VALUES (?,?,?,?,?,?,?,?)`)
        .run(id,"application-1","company-1","account-1",version,revision,1_000,mutation);

    insert("acceptance-1",2,"mutation-1");
    // A later round is a second, separate acceptance. That is the whole reason
    // this is a table.
    insert("acceptance-2",5,"mutation-2");
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM application_terms_acceptances")
      .get() as {n:number}).n,2);

    // Two acceptances for the same submission round cannot exist...
    assert.throws(()=>insert("acceptance-3",5,"mutation-3"),/UNIQUE/i);
    // ...and neither can two for the same winning mutation, which is what makes
    // a replay incapable of duplicating the evidence.
    assert.throws(()=>insert("acceptance-4",7,"mutation-2"),/UNIQUE/i);
    // An acceptance of nothing is not an acceptance.
    assert.throws(()=>insert("acceptance-5",8,"mutation-5","   "),/CHECK/i);

    // ...and none of it can be orphaned from the application, company or
    // account it names.
    assert.throws(()=>sql.prepare(`INSERT INTO application_terms_acceptances(id,application_id,
      company_id,account_id,terms_version,application_revision,accepted_at,mutation_id)
      VALUES ('acceptance-6','no-such-application','company-1','account-1','v',9,1,'mutation-6')`)
      .run(),/FOREIGN KEY/i);
    assert.throws(()=>sql.prepare(`INSERT INTO application_terms_acceptances(id,application_id,
      company_id,account_id,terms_version,application_revision,accepted_at,mutation_id)
      VALUES ('acceptance-7','application-1','company-1','no-such-account','v',10,1,'mutation-7')`)
      .run(),/FOREIGN KEY/i);
  } finally {sql.close();}
});
