import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  BusinessPaymentStepService, COMPANY_MAY_START_PAYMENT, PAYMENT_CHECKOUT_AVAILABLE,
  PAYMENT_STEP_UNLOCKED, companyMayStartPaymentBindings,
  paymentStepBlockers, paymentStepUnlockedBindings,
} from "../lib/business/payment-step.ts";
import {
  authorizeCompany, type CompanyWorkEmailClaim, type Identity, type Role,
} from "../lib/preseason/authorization.ts";
import { CompanyWorkflow } from "../lib/preseason/company-workflow.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * Step 16 of the `/join` workflow: an approved Business unlocks the payment
 * step, and nothing else does.
 *
 * Three separate claims are under test here, because they fail in different
 * ways:
 *
 *   the RULE - exactly which durable facts open the step, proven positively
 *     through the real accepted transition and negatively against every state
 *     that must keep it shut, including a participant that is not a Business;
 *   the BOUNDARY - who may even ask, decided server-side from persisted
 *     membership, role and the company-scoped work-email claim, never from
 *     anything a caller asserts;
 *   the GUARD - that the same rule survives a time-of-check/time-of-use gap,
 *     so the checkout P0.5 will write can hang off it safely.
 *
 * And one thing that must stay true throughout: reading this creates no payment
 * order, no support record, no ledger entry, no Founding Ten entry, no provider
 * event and no audit row.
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

type Fixture={sql:DatabaseSync;db:Database;payment:BusinessPaymentStepService};

/**
 * A submitted-but-not-yet-approved company, seeded directly in exactly the
 * shape `BusinessSubmissionService.submit` leaves behind - company `pending`,
 * participant `draft`/`private`/`pending`, application `submitted`, an owner,
 * an admin, a viewer and the company-scoped claims - plus a second unrelated
 * company and a stranger.
 *
 * Seeded rather than driven through the whole journey for the same reason the
 * roles and brand-asset suites seed theirs: the journey that produces these rows
 * is covered by the submission and review suites, and what is under test here is
 * the unlock boundary. One test below does drive the real services end to end,
 * so the seed is checked against the thing it stands in for rather than trusted.
 */
function setup():Fixture {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const account=(id:string,email:string)=>
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
      work_email_verified_at,created_at) VALUES (?,'password',?,?,1,1,1)`).run(id,email,email);
  const company=(id:string,domain:string)=>{
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,
      country,sector,summary,created_at) VALUES (?,?,?,?,?,?,'CZ','Manufacturing','',1)`)
      .run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,domain);
    // The participant mirrors the company exactly as materialisation writes it:
    // same id, business type, and nothing approved yet.
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,
      lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,
      created_at,updated_at) VALUES (?,'business',?,?,'CZ','Manufacturing','draft','private',
      'pending','clear',0,1,1)`).run(id,id,id);
    sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(id,id);
    sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,
      terms_version,revision,updated_at) VALUES (?,?,?,'submitted',1,'v1',1,1)`)
      .run(`app-${id}`,id,`owner-${id}`);
  };
  const member=(companyId:string,accountId:string,role:Role)=>
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,?,1)")
      .run(companyId,accountId,role);
  const claim=(companyId:string,accountId:string,domain:string)=>
    sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,
      verified_at,created_at) VALUES (?,?,?,?,1,1)`).run(companyId,accountId,domain,`petr@${domain}`);

  account("owner-acme","owner@personal.test");
  account("admin-acme","admin@personal.test");
  account("viewer-acme","viewer@personal.test");
  account("owner-rival","rival@personal.test");
  account("stranger","stranger@personal.test");
  company("acme","acme.test");
  company("rival",  "rival.test");
  member("acme","owner-acme","owner");
  member("acme","admin-acme","admin");
  member("acme","viewer-acme","viewer");
  member("rival","owner-rival","owner");
  claim("acme","owner-acme","acme.test");
  claim("acme","admin-acme","acme.test");
  claim("acme","viewer-acme","acme.test");
  claim("rival","owner-rival","rival.test");

  return {sql,db,payment:new BusinessPaymentStepService(db)};
}

/** Exactly what an accepted reviewer transition writes, without the reviewer. */
function approve(sql:DatabaseSync,companyId:string) {
  sql.prepare("UPDATE applications SET state='accepted' WHERE company_id=?").run(companyId);
  sql.prepare("UPDATE companies SET verification='verified' WHERE id=?").run(companyId);
  sql.prepare(`UPDATE participants SET verification_state='verified',lifecycle_state='active',
    publication_state='published' WHERE id=(SELECT participant_id FROM business_participants
    WHERE company_id=?)`).run(companyId);
}

/** The exported predicate, run on its own, as a future checkout would read it. */
const unlockedInSql=(sql:DatabaseSync,companyId:string):boolean=>
  (sql.prepare(`SELECT (${PAYMENT_STEP_UNLOCKED}) AS unlocked`)
    .get(...paymentStepUnlockedBindings(companyId)) as {unlocked:number}).unlocked===1;

/** Every table a payment would ever touch, so "nothing was created" is checkable. */
const COMMERCIAL_TABLES=["payment_orders","payment_events","support_records",
  "commercial_ledger_entries","founding_entries","participant_events","audit_events"] as const;

const commercialCounts=(sql:DatabaseSync):Record<string,number>=>
  Object.fromEntries(COMMERCIAL_TABLES.map(table=>
    [table,(sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {n:number}).n]));

async function view(fixture:Fixture,accountId:string,companyId:string) {
  const result=await fixture.payment.readiness(accountId,companyId);
  assert.equal(result.status,"ok");
  if(result.status!=="ok")throw new Error("unreachable");
  return result.value;
}

// 1
test("an accepted application, a verified company and a live Business participant unlock the step",async()=>{
  const fixture=setup();
  try {
    // Submitted is not accepted. Nothing about having filled the form in opens
    // the step.
    const before=await view(fixture,"owner-acme","acme");
    assert.equal(before.unlocked,false);
    assert.deepEqual(before.blockers,
      ["application_not_accepted","company_not_verified","participant_not_active"]);
    assert.equal(unlockedInSql(fixture.sql,"acme"),false);

    approve(fixture.sql,"acme");

    const after=await view(fixture,"owner-acme","acme");
    assert.equal(after.unlocked,true);
    assert.deepEqual(after.blockers,[]);
    assert.equal(after.role,"owner");
    assert.equal(after.roleMayPay,true);
    // The predicate and the service agree, which is the point of there being
    // one rule in two forms.
    assert.equal(unlockedInSql(fixture.sql,"acme"),true);

    // The other company was approved by nothing and stays shut - approval does
    // not leak between companies.
    assert.equal(unlockedInSql(fixture.sql,"rival"),false);
    assert.equal((await view(fixture,"owner-rival","rival")).unlocked,false);
  } finally {fixture.sql.close();}
});

// 2
test("every application state other than accepted keeps the step shut",async()=>{
  const fixture=setup();
  try {
    approve(fixture.sql,"acme");
    assert.equal((await view(fixture,"owner-acme","acme")).unlocked,true);

    for(const state of ["draft","submitted","under_review","changes_requested","rejected"]) {
      fixture.sql.prepare("UPDATE applications SET state=? WHERE company_id='acme'").run(state);
      const value=await view(fixture,"owner-acme","acme");
      assert.equal(value.unlocked,false,state);
      assert.ok(value.blockers.includes("application_not_accepted"),state);
      assert.equal(unlockedInSql(fixture.sql,"acme"),false,state);
    }

    // And an application that is not there at all is not an unlocked step
    // either - a company with no application record fails closed rather than
    // falling through the `state<>'accepted'` test.
    fixture.sql.prepare("UPDATE applications SET state='accepted' WHERE company_id='acme'").run();
    fixture.sql.prepare("DELETE FROM applications WHERE company_id='acme'").run();
    const orphaned=await view(fixture,"owner-acme","acme");
    assert.equal(orphaned.unlocked,false);
    assert.deepEqual(orphaned.blockers,["application_missing"]);
  } finally {fixture.sql.close();}
});

// 3
test("an approval that is later revoked shuts the step again",async()=>{
  const fixture=setup();
  try {
    approve(fixture.sql,"acme");
    for(const verification of ["pending","rejected","suspended"]) {
      fixture.sql.prepare("UPDATE companies SET verification=? WHERE id='acme'").run(verification);
      const value=await view(fixture,"owner-acme","acme");
      assert.equal(value.unlocked,false,verification);
      assert.deepEqual(value.blockers,["company_not_verified"],verification);
      assert.equal(unlockedInSql(fixture.sql,"acme"),false,verification);
    }
    fixture.sql.prepare("UPDATE companies SET verification='verified' WHERE id='acme'").run();
    assert.equal((await view(fixture,"owner-acme","acme")).unlocked,true);

    // The participant behind the company is the third fact, and each of its
    // states shuts the step on its own.
    for(const [column,value] of [["lifecycle_state","suspended"],["lifecycle_state","retired"],
      ["verification_state","pending"],["verification_state","suspended"],
      ["moderation_state","blocked"],["moderation_state","review"]] as const) {
      fixture.sql.prepare(`UPDATE participants SET ${column}=? WHERE id='acme'`).run(value);
      const shut=await view(fixture,"owner-acme","acme");
      assert.equal(shut.unlocked,false,`${column}=${value}`);
      assert.deepEqual(shut.blockers,["participant_not_active"],`${column}=${value}`);
      assert.equal(unlockedInSql(fixture.sql,"acme"),false,`${column}=${value}`);
      fixture.sql.prepare(`UPDATE participants SET ${column}=
        (CASE ? WHEN 'lifecycle_state' THEN 'active' WHEN 'verification_state' THEN 'verified'
          ELSE 'clear' END) WHERE id='acme'`).run(column);
    }
    assert.equal((await view(fixture,"owner-acme","acme")).unlocked,true);
  } finally {fixture.sql.close();}
});

// 4
test("no Person participant can reach the Business payment step",async()=>{
  const fixture=setup();
  try {
    approve(fixture.sql,"acme");
    assert.equal((await view(fixture,"owner-acme","acme")).unlocked,true);

    // The participant behind an approved company is retyped as a Person, which
    // is the only shape in which a Person could ever be reached through the
    // Business join. The type is checked on the participant row the join lands
    // on, so it shuts the step even though every other fact still says approved.
    fixture.sql.prepare("UPDATE participants SET type='person' WHERE id='acme'").run();
    const retyped=await view(fixture,"owner-acme","acme");
    assert.equal(retyped.unlocked,false);
    assert.deepEqual(retyped.blockers,["participant_not_business"]);
    assert.equal(unlockedInSql(fixture.sql,"acme"),false);

    // A Person participant that is not mapped to a company at all is not
    // reachable either: there is no company row for it, so the company gate
    // refuses before the unlock is ever evaluated, with the same answer a
    // stranger gets rather than one that reveals it exists.
    fixture.sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,
      lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,
      created_at,updated_at) VALUES ('person-1','person','a-person','A Person','CZ','Music',
      'active','published','verified','clear',0,1,1)`).run();
    fixture.sql.prepare(`INSERT INTO person_participants(participant_id,owner_account_id,
      representation_state) VALUES ('person-1','owner-acme','self_verified')`).run();
    const asCompany=await fixture.payment.readiness("owner-acme","person-1");
    assert.deepEqual(asCompany,{status:"rejected",reason:"forbidden"});
    assert.equal(unlockedInSql(fixture.sql,"person-1"),false);
  } finally {fixture.sql.close();}
});

// 5
test("the explanatory blockers and the SQL predicate never disagree",async()=>{
  const fixture=setup();
  try {
    const states=["draft","submitted","under_review","changes_requested","accepted","rejected"];
    const verifications=["pending","verified","rejected","suspended"];
    const lifecycles=["draft","active","suspended","retired"];
    const participantVerifications=["pending","verified","rejected","suspended"];

    // The whole cross product of the three facts the rule rests on. `unlocked`
    // is taken from SQL and the reasons are derived in TypeScript, so this is
    // what stops one from drifting from the other the way a hand-copied role
    // list would.
    for(const state of states)
      for(const verification of verifications)
        for(const lifecycle of lifecycles)
          for(const participantVerification of participantVerifications) {
            fixture.sql.prepare("UPDATE applications SET state=? WHERE company_id='acme'").run(state);
            fixture.sql.prepare("UPDATE companies SET verification=? WHERE id='acme'").run(verification);
            fixture.sql.prepare("UPDATE participants SET lifecycle_state=?,verification_state=? WHERE id='acme'")
              .run(lifecycle,participantVerification);
            const label=`${state}/${verification}/${lifecycle}/${participantVerification}`;
            const expected=state==="accepted"&&verification==="verified"
              &&lifecycle==="active"&&participantVerification==="verified";
            const value=await view(fixture,"owner-acme","acme");
            assert.equal(unlockedInSql(fixture.sql,"acme"),expected,label);
            assert.equal(value.unlocked,expected,label);
            assert.equal(value.blockers.length===0,expected,label);
            // And the exported reason function agrees with both, reading the
            // same row.
            const derived=paymentStepBlockers({applicationState:state,companyVerification:verification,
              participantType:"business",participantLifecycle:lifecycle,
              participantVerification,participantModeration:"clear"});
            assert.equal(derived.length===0,expected,label);
          }
  } finally {fixture.sql.close();}
});

// 6
test("a viewer sees the unlocked step but is never told they may pay",async()=>{
  const fixture=setup();
  try {
    approve(fixture.sql,"acme");
    const viewer=await view(fixture,"viewer-acme","acme");
    // The company's unlock is a fact about the company, so a read-only member
    // sees it truthfully...
    assert.equal(viewer.unlocked,true);
    assert.equal(viewer.role,"viewer");
    // ...and the role boundary is reported separately, from the canonical
    // WRITE_ROLES list rather than a second copy of it.
    assert.equal(viewer.roleMayPay,false);

    const owner=await view(fixture,"owner-acme","acme");
    assert.equal(owner.roleMayPay,true);
    const admin=await view(fixture,"admin-acme","acme");
    assert.equal(admin.role,"admin");
    assert.equal(admin.roleMayPay,true);
  } finally {fixture.sql.close();}
});

// 7
test("only a member with live standing may read the payment step at all",async()=>{
  const fixture=setup();
  try {
    approve(fixture.sql,"acme");
    const refused=async(accountId:string,companyId:unknown)=>
      assert.deepEqual(await fixture.payment.readiness(accountId,companyId),
        {status:"rejected",reason:"forbidden"});

    // No membership at all, and a real owner of a different company. Both get
    // the same answer an unknown company gets, so this cannot be used to
    // discover which companies were approved.
    await refused("stranger","acme");
    await refused("owner-rival","acme");
    await refused("owner-acme","no-such-company");

    // A member whose company-scoped claim was withdrawn: membership alone has
    // not been Business standing since submission.
    fixture.sql.prepare("DELETE FROM business_work_email_claims WHERE account_id='admin-acme'").run();
    await refused("admin-acme","acme");

    // A disabled account, and a deactivated one, each fail closed even holding
    // the owner role on an approved company.
    fixture.sql.prepare("UPDATE accounts SET disabled_at=5,lifecycle_state='suspended' WHERE id='owner-acme'").run();
    await refused("owner-acme","acme");
    fixture.sql.prepare("UPDATE accounts SET disabled_at=6,lifecycle_state='self_deactivated' WHERE id='owner-acme'").run();
    await refused("owner-acme","acme");
    fixture.sql.prepare(`UPDATE accounts SET disabled_at=7,lifecycle_state='deletion_requested',
      deletion_requested_at=7 WHERE id='owner-acme'`).run();
    await refused("owner-acme","acme");
    fixture.sql.prepare(`UPDATE accounts SET disabled_at=NULL,lifecycle_state='active',
      deletion_requested_at=NULL WHERE id='owner-acme'`).run();
    assert.equal((await view(fixture,"owner-acme","acme")).unlocked,true);

    // A membership pointing at the other company is not a membership here.
    fixture.sql.prepare("UPDATE memberships SET company_id='rival' WHERE account_id='viewer-acme'").run();
    await refused("viewer-acme","acme");

    // A malformed identifier is refused before anything is read.
    assert.deepEqual(await fixture.payment.readiness("owner-acme","acme'; DROP TABLE companies;--"),
      {status:"rejected",reason:"invalid_request"});
  } finally {fixture.sql.close();}
});

// 8
test("reading the payment step creates no order, support, credit, badge or event",async()=>{
  const fixture=setup();
  try {
    const before=commercialCounts(fixture.sql);
    approve(fixture.sql,"acme");
    // Every caller and every state, including the unlocked one.
    await fixture.payment.readiness("owner-acme","acme");
    await fixture.payment.readiness("admin-acme","acme");
    await fixture.payment.readiness("viewer-acme","acme");
    await fixture.payment.readiness("stranger","acme");
    await fixture.payment.readiness("owner-rival","rival");
    assert.deepEqual(commercialCounts(fixture.sql),before,
      "a readiness read must never write a commercial or audit row");
    // Nothing was invented about money either: no price, tier or currency is
    // reported at all in this slice.
    const value=await view(fixture,"owner-acme","acme");
    assert.deepEqual(Object.keys(value).sort(),
      ["blockers","checkoutAvailable","companyId","platformGaps","role","roleMayPay","unlocked"]);
  } finally {fixture.sql.close();}
});

// 9
test("our side's limits stay declared beside an open step: test payments only, draft terms, and the provider",async()=>{
  const fixture=setup();
  try {
    approve(fixture.sql,"acme");
    const value=await view(fixture,"owner-acme","acme");
    // An unlocked company is still told, in the same response, that payment
    // cannot be completed - the two are separate facts and the approved case is
    // exactly where hiding ours would mislead.
    assert.equal(value.unlocked,true);
    // Without the provider's credentials no checkout can open here, and the
    // response says so first.
    assert.equal(value.checkoutAvailable,false);
    assert.deepEqual([...value.platformGaps],
      ["provider_not_configured","live_payments_not_enabled","payment_terms_draft"]);
    // With them, the checkout can open - and our remaining limits are still listed.
    const configured=await fixture.payment.readiness("owner-acme","acme",true);
    assert.equal(configured.status,"ok");
    if(configured.status!=="ok")throw new Error("unreachable");
    assert.equal(configured.value.checkoutAvailable,true);
    assert.deepEqual([...configured.value.platformGaps],["live_payments_not_enabled","payment_terms_draft"]);
    assert.equal(PAYMENT_CHECKOUT_AVAILABLE,true);
    // A shut step stays shut whatever the provider: configuration opens nothing by itself.
    const shut=await fixture.payment.readiness("owner-rival","rival",true);
    assert.equal(shut.status==="ok"&&shut.value.unlocked,false);
  } finally {fixture.sql.close();}
});

/**
 * The shape a future checkout must use: authorize up front for a precise error,
 * and let the SQL guard - not that earlier check - decide whether the write
 * lands. The pre-check is deliberately the real `authorizeCompany` plus the real
 * readiness read, so the gap these tests open is the same one production would
 * have.
 *
 * The write itself is a plain `companies.summary` update rather than an invented
 * payment table: this slice creates no payment state, and what is under test is
 * the guard, not a schema that does not exist yet.
 */
async function guardedWrite(db:Database,accountId:string,companyId:string,text:string) {
  const identity=await db.prepare(`SELECT id AS accountId,work_email_verified_at AS workEmailVerifiedAt,
    disabled_at AS disabledAt FROM accounts WHERE id=?`).bind(accountId).first<Identity>();
  const membership=await db.prepare(`SELECT company_id AS companyId,account_id AS accountId,role
    FROM memberships WHERE account_id=? AND company_id=?`)
    .bind(accountId,companyId).first<{companyId:string;accountId:string;role:Role}>();
  const claim=await db.prepare(`SELECT company_id AS companyId,account_id AS accountId,
    verified_at AS verifiedAt FROM business_work_email_claims WHERE account_id=? AND company_id=?`)
    .bind(accountId,companyId).first<CompanyWorkEmailClaim>();
  authorizeCompany(identity,membership,companyId,true,claim);
  const readiness=await new BusinessPaymentStepService(db).readiness(accountId,companyId);
  assert.equal(readiness.status,"ok");
  if(readiness.status!=="ok"||!readiness.value.unlocked)throw new Error("payment step is locked");
  const authorized=companyMayStartPaymentBindings(accountId,companyId);
  const result=await db.batch<{id:string}>([
    db.prepare(`UPDATE companies SET summary=? WHERE id=? AND ${COMPANY_MAY_START_PAYMENT} RETURNING id`)
      .bind(text,companyId,...authorized),
  ]);
  return result[0].results.length;
}

const summaryOf=(sql:DatabaseSync,companyId:string)=>
  (sql.prepare("SELECT summary FROM companies WHERE id=?").get(companyId) as {summary:string}).summary;

// 10 - TOCTOU
test("the composed payment guard lands only while every condition still holds",async()=>{
  const fixture=setup();
  try {
    approve(fixture.sql,"acme");
    // The happy path first, so the negative results below mean "the guard
    // refused" rather than "the guard never matches anything".
    assert.equal(await guardedWrite(fixture.db,"owner-acme","acme","Paid by owner"),1);
    assert.equal(summaryOf(fixture.sql,"acme"),"Paid by owner");
    assert.equal(await guardedWrite(fixture.db,"admin-acme","acme","Paid by admin"),1);

    // A viewer never reaches the write at all: the read-path pre-check throws
    // for them, and the guard would refuse anyway.
    await assert.rejects(()=>guardedWrite(fixture.db,"viewer-acme","acme","Paid by viewer"));
    const viewerBindings=companyMayStartPaymentBindings("viewer-acme","acme");
    assert.equal(fixture.sql.prepare(`UPDATE companies SET summary='x' WHERE id=?
      AND ${COMPANY_MAY_START_PAYMENT}`).run("acme",...viewerBindings).changes,0);
    assert.equal(summaryOf(fixture.sql,"acme"),"Paid by admin");
  } finally {fixture.sql.close();}
});

// 11 - TOCTOU
test("a demotion, a disabling or a withdrawn claim in flight leaves the guarded write nothing",async()=>{
  for(const [label,interfere] of [
    ["demoted to viewer",(sql:DatabaseSync)=>sql.prepare(
      "UPDATE memberships SET role='viewer' WHERE account_id='owner-acme' AND company_id='acme'").run()],
    ["account disabled",(sql:DatabaseSync)=>sql.prepare(
      "UPDATE accounts SET disabled_at=9,lifecycle_state='suspended' WHERE id='owner-acme'").run()],
    ["claim withdrawn",(sql:DatabaseSync)=>sql.prepare(
      "DELETE FROM business_work_email_claims WHERE account_id='owner-acme' AND company_id='acme'").run()],
    ["membership removed",(sql:DatabaseSync)=>sql.prepare(
      "DELETE FROM memberships WHERE account_id='owner-acme' AND company_id='acme'").run()],
  ] as const) {
    const fixture=setup();
    try {
      approve(fixture.sql,"acme");
      const held=heldAtTransaction(fixture.db);
      const inFlight=guardedWrite(held.db,"owner-acme","acme","A late payment");
      await held.reached;
      interfere(fixture.sql);
      held.release();
      assert.equal(await inFlight,0,label);
      assert.equal(summaryOf(fixture.sql,"acme"),"",label);
    } finally {fixture.sql.close();}
  }
});

// 12 - TOCTOU
test("an approval revoked in flight leaves the guarded write nothing",async()=>{
  for(const [label,interfere] of [
    ["application sent back",(sql:DatabaseSync)=>sql.prepare(
      "UPDATE applications SET state='changes_requested' WHERE company_id='acme'").run()],
    ["company verification revoked",(sql:DatabaseSync)=>sql.prepare(
      "UPDATE companies SET verification='suspended' WHERE id='acme'").run()],
    ["participant retired",(sql:DatabaseSync)=>sql.prepare(
      "UPDATE participants SET lifecycle_state='retired' WHERE id='acme'").run()],
    ["participant retyped as a Person",(sql:DatabaseSync)=>sql.prepare(
      "UPDATE participants SET type='person' WHERE id='acme'").run()],
  ] as const) {
    const fixture=setup();
    try {
      approve(fixture.sql,"acme");
      const held=heldAtTransaction(fixture.db);
      // Readiness was read, and said unlocked, before this ran.
      const inFlight=guardedWrite(held.db,"owner-acme","acme","A late payment");
      await held.reached;
      interfere(fixture.sql);
      held.release();
      assert.equal(await inFlight,0,label);
      assert.equal(summaryOf(fixture.sql,"acme"),"",label);
    } finally {fixture.sql.close();}
  }
});

// 13
test("the real reviewer transition is what opens the step, end to end",async()=>{
  const fixture=setup();
  try {
    // A genuine platform reviewer, not a member of the company, moving the
    // application through the accepted state machine - so the unlock is proven
    // against the transition that actually produces it rather than against the
    // seed's idea of one.
    fixture.sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
      work_email_verified_at,created_at) VALUES ('reviewer','password','r@ot.test','r@ot.test',1,1,1)`).run();
    fixture.sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
    const workflow=new CompanyWorkflow(fixture.db);

    assert.equal((await view(fixture,"owner-acme","acme")).unlocked,false);
    await workflow.transition("reviewer","acme",1,"under_review",{notes:"Picking this up now."},100);
    assert.equal((await view(fixture,"owner-acme","acme")).unlocked,false);
    await workflow.transition("reviewer","acme",2,"accepted",
      {notes:"Legal entity, domain and authority all confirmed.",
        checks:{legalEntity:true,domain:true,authority:true}},200);

    const unlocked=await view(fixture,"owner-acme","acme");
    assert.equal(unlocked.unlocked,true);
    assert.deepEqual(unlocked.blockers,[]);
    // Acceptance makes the company ranking-eligible (2026-10-14) but pays for
    // nothing: no order and no support exist, so it is not on the board yet.
    assert.equal((fixture.sql.prepare("SELECT ranking_eligible AS eligible FROM companies WHERE id='acme'")
      .get() as {eligible:number}).eligible,1);
    assert.deepEqual(commercialCounts(fixture.sql).payment_orders,0);
    assert.deepEqual(commercialCounts(fixture.sql).support_records,0);
  } finally {fixture.sql.close();}
});
