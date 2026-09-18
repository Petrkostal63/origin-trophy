import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Migration 0014 adds the submission boundary: the registration number the
 * company record has always required, the pair of columns that record which
 * company a draft became, and the company-scoped work-email claim.
 *
 * It is hand-written as ADD COLUMN rather than generated, for the reason the
 * earlier migrations record: drizzle-kit's table rebuilds select columns that do
 * not exist yet, and `PRAGMA foreign_keys=OFF` is a no-op inside the transaction
 * D1 runs a migration in. ADD COLUMN has its own trap, which these tests exist
 * to hold: SQLite validates a CHECK attached to an added column against every
 * existing row, so a chain that applies on an empty database can still fail on a
 * real one. Each test therefore seeds rows FIRST and migrates afterwards.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
const MIGRATION="0014_business_submission.sql";

function databaseBefore() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of migrations()) {
    if(file===MIGRATION)break;
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  }
  return sql;
}

const apply=(sql:DatabaseSync)=>sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

function seedAccount(sql:DatabaseSync,id="account-1") {
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,work_email_verified_at,created_at)
    VALUES (?,'password',?,?,900,900)`).run(id,`${id}@personal.test`,`${id}@personal.test`);
}

function seedDraft(sql:DatabaseSync,overrides:Record<string,unknown>={}) {
  const row={id:"draft-1",accountId:"account-1",domain:"acme.test",workEmail:"petr@acme.test",
    workEmailState:"verified",workEmailVerifiedAt:1_000,attestedAt:1_000,
    attestationVersion:"v1",claimGenerationId:"generation-1",...overrides};
  sql.prepare(`INSERT INTO business_application_drafts(id,account_id,domain,work_email,
    work_email_state,work_email_verified_at,attested_at,attestation_version,
    claim_generation_id,revision,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,1,1,1)`)
    .run(row.id,row.accountId,row.domain,row.workEmail,row.workEmailState,row.workEmailVerifiedAt,
      row.attestedAt,row.attestationVersion,row.claimGenerationId);
}

function seedCompany(sql:DatabaseSync,id="company-1",domain="acme.test") {
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,created_at)
    VALUES (?,?,?,?,'CZ-1',?,'CZ','Technology',1)`).run(id,id,id,id,domain);
}

test("the new columns apply over existing rows and leave them untouched",()=>{
  const sql=databaseBefore();
  try {
    seedAccount(sql);
    // A draft that exists before the migration, in each of the states the CHECKs
    // being added talk about. The unverified one is the trap: a CHECK written as
    // a biconditional would be evaluated against it and would refuse to install.
    seedDraft(sql);
    apply(sql);

    const draft=sql.prepare(`SELECT registration_number AS registrationNumber,
      submitted_at AS submittedAt,company_id AS companyId,work_email_state AS workEmailState,revision
      FROM business_application_drafts WHERE id='draft-1'`).get() as Record<string,unknown>;
    assert.equal(draft.registrationNumber,null,"an existing draft has not collected one yet");
    assert.equal(draft.submittedAt,null);
    assert.equal(draft.companyId,null);
    assert.equal(draft.workEmailState,"verified","the migration changes no existing value");
    assert.equal(draft.revision,1);

    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.deepEqual(sql.prepare("PRAGMA integrity_check").all()
      .map(row=>(row as {integrity_check:string}).integrity_check),["ok"]);
  } finally {sql.close();}
});

test("an unverified and a manual-review draft do not block the migration",()=>{
  const sql=databaseBefore();
  try {
    seedAccount(sql);seedAccount(sql,"account-2");seedAccount(sql,"account-3");
    seedDraft(sql,{workEmailState:"unverified",workEmailVerifiedAt:null,attestedAt:null,
      attestationVersion:null});
    seedDraft(sql,{id:"draft-2",accountId:"account-2",workEmailState:"pending",
      workEmailVerifiedAt:null});
    sql.prepare(`INSERT INTO business_application_drafts(id,account_id,domain,work_email,
      work_email_state,manual_review_reason,claim_generation_id,revision,created_at,updated_at)
      VALUES ('draft-3','account-3','acme.test','petr@acme.test','manual_review','shared mailbox','g3',1,1,1)`)
      .run();

    apply(sql);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM business_application_drafts").get() as {n:number}).n,3);
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});

test("submission is all-or-nothing and only ever recorded on a proved claim",()=>{
  const sql=databaseBefore();
  try {
    seedAccount(sql);seedDraft(sql);apply(sql);seedCompany(sql);

    // The two columns are the same fact, so neither can be set alone.
    assert.throws(()=>sql.prepare("UPDATE business_application_drafts SET submitted_at=5 WHERE id='draft-1'").run(),
      /business_drafts_submitted/);
    assert.throws(()=>sql.prepare("UPDATE business_application_drafts SET company_id='company-1' WHERE id='draft-1'").run(),
      /business_drafts_submitted/);
    // A company id that is not a company is refused by the foreign key.
    assert.throws(()=>sql.prepare(
      "UPDATE business_application_drafts SET submitted_at=5,company_id='nothing' WHERE id='draft-1'").run(),
      /FOREIGN KEY|constraint/i);

    sql.prepare("UPDATE business_application_drafts SET submitted_at=5,company_id='company-1' WHERE id='draft-1'").run();
    const row=sql.prepare(`SELECT submitted_at AS submittedAt,company_id AS companyId
      FROM business_application_drafts WHERE id='draft-1'`).get() as Record<string,unknown>;
    assert.deepEqual([row.submittedAt,row.companyId],[5,"company-1"]);
  } finally {sql.close();}
});

test("an unproved draft can never be recorded as submitted",()=>{
  const sql=databaseBefore();
  try {
    seedAccount(sql);
    seedDraft(sql,{workEmailState:"pending",workEmailVerifiedAt:null});
    apply(sql);seedCompany(sql);
    // The gate the whole slice rests on, held by the database as well as by the
    // service: standing has to have been proved before a company exists.
    assert.throws(()=>sql.prepare(
      "UPDATE business_application_drafts SET submitted_at=5,company_id='company-1' WHERE id='draft-1'").run(),
      /business_drafts_submitted_verified/);
  } finally {sql.close();}
});

test("a work-email claim is one per company and account, and always on its domain",()=>{
  const sql=databaseBefore();
  try {
    seedAccount(sql);seedAccount(sql,"account-2");seedDraft(sql);apply(sql);
    seedCompany(sql);seedCompany(sql,"company-2","other.test");

    const insert=(companyId:string,accountId:string,domain:string,workEmail:string)=>sql.prepare(
      `INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
       VALUES (?,?,?,?,1,1)`).run(companyId,accountId,domain,workEmail);

    insert("company-1","account-1","acme.test","petr@acme.test");
    // The same rule the draft carries: an address only ever stands for the
    // domain it is on, so a claim cannot be stored pointing at another company's.
    assert.throws(()=>insert("company-2","account-1","other.test","petr@acme.test"),
      /business_claims_domain/);
    // One claim per account per company.
    assert.throws(()=>insert("company-1","account-1","acme.test","other@acme.test"),
      /UNIQUE|constraint|PRIMARY KEY/i);
    // A second account on the same company is allowed - that is how a colleague
    // is added later - and the same account may prove a second company.
    insert("company-1","account-2","acme.test","jana@acme.test");
    insert("company-2","account-1","other.test","petr@other.test");
    // Neither side may dangle.
    assert.throws(()=>insert("nothing","account-1","acme.test","petr@acme.test"),
      /FOREIGN KEY|constraint/i);
    assert.throws(()=>insert("company-1","nobody","acme.test","petr@acme.test"),
      /FOREIGN KEY|constraint/i);

    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});
