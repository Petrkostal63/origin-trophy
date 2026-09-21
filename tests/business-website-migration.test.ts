import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Migration 0017 adds one nullable column: `companies.website`.
 *
 * It is a plain `ALTER TABLE ... ADD COLUMN`, so unlike 0013/0014/0016 there is
 * no rebuild and no CHECK to trip over existing rows. What these tests hold is
 * the same thing every migration in this chain has to hold regardless of how
 * small it is: a company that existed before this column did keeps every value
 * it already had, gets no invented website, and the schema stays internally
 * consistent (`PRAGMA foreign_key_check` / `integrity_check`) afterwards.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
const MIGRATION="0017_company_website.sql";

function databaseBefore() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of migrations()) {
    if(file===MIGRATION)break;
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  }
  return sql;
}

const apply=(sql:DatabaseSync)=>sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

function seedCompany(sql:DatabaseSync,id:string,domain:string) {
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,
    summary,verification,ranking_eligible,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id,id,"Acme","Acme s.r.o.","CZ-1",domain,"CZ","Technology","We make things.","verified",1,1);
}

test("the new column applies over existing companies and invents nothing for them",()=>{
  const sql=databaseBefore();
  try {
    seedCompany(sql,"company-1","acme.test");
    seedCompany(sql,"company-2","other.test");
    apply(sql);

    const rows=sql.prepare(`SELECT id,name,legal_name AS legalName,domain,website,verification,
      ranking_eligible AS rankingEligible FROM companies ORDER BY id`).all() as Record<string,unknown>[];
    assert.equal(rows.length,2);
    for(const company of rows) {
      // A row that predates this column has no recorded website, and there is
      // no honest value to write into it - only NULL is truthful here.
      assert.equal(company.website,null);
    }
    assert.deepEqual([rows[0]?.name,rows[0]?.legalName,rows[0]?.domain,rows[0]?.verification,rows[0]?.rankingEligible],
      ["Acme","Acme s.r.o.","acme.test","verified",1],
      "the migration changes no pre-existing value on the row it touches");

    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.deepEqual(sql.prepare("PRAGMA integrity_check").all()
      .map(row=>(row as {integrity_check:string}).integrity_check),["ok"]);
  } finally {sql.close();}
});

test("a company created after the migration may record a website, or leave it unset",()=>{
  const sql=databaseBefore();
  try {
    apply(sql);
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,
      website,created_at) VALUES ('company-3','company-3','New Co','New Co s.r.o.','CZ-2','new.test','CZ',
      'Technology','https://new.test',1)`).run();
    seedCompany(sql,"company-4","legacy.test");

    const withSite=sql.prepare("SELECT website FROM companies WHERE id='company-3'").get() as {website:string};
    assert.equal(withSite.website,"https://new.test");
    const withoutSite=sql.prepare("SELECT website FROM companies WHERE id='company-4'").get() as {website:string|null};
    assert.equal(withoutSite.website,null);
  } finally {sql.close();}
});
