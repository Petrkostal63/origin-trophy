import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {DatabaseSync,type SQLInputValue} from "node:sqlite";
import {CompanyWorkflow} from "../lib/preseason/company-workflow.ts";
import type {Database,Statement} from "../lib/preseason/repository.ts";
import {mutationDatabase,MutationPermissionError} from "../lib/auth/mutation-database.ts";
import type {SessionIdentity} from "../lib/auth/session.ts";
import {installDatabaseClock} from "./helpers/database-clock.ts";

const NOW=1_800_000_000_000;
const state=(sql:DatabaseSync)=>Object.fromEntries(["companies","participants","audit_events","mutation_authorization_guards"]
  .map(table=>[table,sql.prepare(`SELECT * FROM ${table} ORDER BY id`).all()]));

function setup(eligible=false){
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  installDatabaseClock(sql,()=>NOW);
  let before:(()=>void)|undefined;let batches=0;
  function prepare(query:string,values:SQLInputValue[]=[]):Statement{return {
    bind:(...args:unknown[])=>prepare(query,args as SQLInputValue[]),
    async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
    async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};},
  };}
  const db:Database={prepare,async batch<T>(statements:Statement[]){
    batches++;
    // This is the boundary after the service's prechecks, before its transaction.
    if(before){const action=before;before=undefined;action();}
    sql.exec("BEGIN");
    try{const result=[];for(const statement of statements)result.push(await statement.all<T>());sql.exec("COMMIT");return result;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,work_email_verified_at,email_verified_at,created_at)
    VALUES ('operator','test','operator','operator@example.test',1,1,1)`).run();
  sql.exec("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('operator','operator',1)");
  for(const id of ["acme","other"]){
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,verification,ranking_eligible,created_at)
      VALUES (?,?,?,?,'TEST',?,'CZ','Technology','verified',?,1)`)
      .run(id,id,id,id,`${id}.test`,eligible?1:0);
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
      verification_state,moderation_state,ranking_eligible,created_at,updated_at)
      VALUES (?,'business',?,?,'CZ','Technology','active','published','verified','clear',?,1,1)`)
      .run(`participant-${id}`,id,id,eligible?1:0);
    sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(`participant-${id}`,id);
  }
  sql.exec(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
    verification_state,moderation_state,ranking_eligible,created_at,updated_at)
    VALUES ('person','person','person','Person','CZ','Music','active','published','verified','clear',0,1,1)`);
  sql.exec("INSERT INTO audit_events(id,action,target_id,details_json,created_at) VALUES ('existing-audit','fixture','acme','{}',1)");
  const addSession=(id:string)=>sql.prepare(`INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at)
    VALUES (?,?,'operator',?,?,?)`).run(id,`fixture-hash-${id}`,NOW-1000,NOW+10_000,NOW-1000);
  addSession("original");
  const identity:SessionIdentity={accountId:"operator",sessionId:"original",email:"operator@example.test",expiresAt:NOW+10_000,platformRole:"user"};
  return {sql,db,identity,addSession,interleave:(action:()=>void)=>{before=action;},batches:()=>batches};
}

for(const lost of ["operator role","enabled account","active lifecycle","work-email proof"] as const)
  for(const grant of [true,false])test(`${grant?"grant":"revoke"} loses ${lost} before the batch and changes no eligibility, mirror or audit`,async()=>{
    const f=setup(!grant);
    try{
      let expected=state(f.sql);
      f.interleave(()=>{
        if(lost==="operator role")f.sql.exec("DELETE FROM platform_roles WHERE account_id='operator' AND role='operator'");
        if(lost==="enabled account")f.sql.prepare("UPDATE accounts SET disabled_at=? WHERE id='operator'").run(NOW);
        if(lost==="active lifecycle")f.sql.prepare("UPDATE accounts SET disabled_at=?,lifecycle_state='suspended' WHERE id='operator'").run(NOW);
        if(lost==="work-email proof")f.sql.exec("UPDATE accounts SET work_email_verified_at=NULL WHERE id='operator'");
        expected=state(f.sql);
      });
      await assert.rejects(new CompanyWorkflow(f.db).setEligibility("operator","acme",grant,"Reviewed",NOW),/Eligibility authorization changed/);
      assert.deepEqual(state(f.sql),expected);
      assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM mutation_authorization_guards").get()?.n,0);
    }finally{f.sql.close();}
  });

for(const verification of ["pending","rejected","suspended"] as const)
  test(`a company becoming ${verification} before a grant prevents every dependent write`,async()=>{
    // Already eligible: equal target values cannot serve as a winner marker.
    const f=setup(true);
    try{
      let expected=state(f.sql);
      f.interleave(()=>{
        f.sql.prepare("UPDATE companies SET verification=? WHERE id='acme'").run(verification);
        expected=state(f.sql);
      });
      await assert.rejects(new CompanyWorkflow(f.db).setEligibility("operator","acme",true,"Reviewed",NOW),/Eligibility authorization changed/);
      assert.deepEqual(state(f.sql),expected);
    }finally{f.sql.close();}
  });

test("a company deleted after the precheck leaves its surviving participant and audit unchanged",async()=>{
  const f=setup();
  try{
    let expected=state(f.sql);
    f.interleave(()=>{
      f.sql.exec("DELETE FROM business_participants WHERE company_id='acme'; DELETE FROM companies WHERE id='acme'");
      expected=state(f.sql);
    });
    await assert.rejects(new CompanyWorkflow(f.db).setEligibility("operator","acme",true,"Reviewed",NOW),/Eligibility authorization changed/);
    assert.deepEqual(state(f.sql),expected);
  }finally{f.sql.close();}
});

for(const authenticated of [false,true])test(`authorized ${authenticated?"session-bound":"internal"} grant/revoke update only the mapped Business and audit, preserving own-company policy`,async()=>{
  const f=setup();
  try{
    // This policy has never excluded an operator who is a member of the company.
    f.sql.exec("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('acme','operator','owner',1)");
    const workflow=new CompanyWorkflow(authenticated?mutationDatabase(f.db,f.identity):f.db);
    const untouched=f.sql.prepare("SELECT * FROM participants WHERE id IN ('person','participant-other') ORDER BY id").all();
    const other=f.sql.prepare("SELECT * FROM companies WHERE id='other'").get();
    for(const [eligible,reason,now] of [[true,"  Approved for ranking  ",NOW],[false,"Suspended listing",NOW+1]] as const){
      if(!eligible)f.sql.exec("UPDATE companies SET verification='suspended' WHERE id='acme'");
      await workflow.setEligibility("operator","acme",eligible,reason,now);
      assert.equal(f.sql.prepare("SELECT ranking_eligible FROM companies WHERE id='acme'").get()?.ranking_eligible,eligible?1:0);
      const participant=f.sql.prepare("SELECT ranking_eligible,updated_at,verification_state FROM participants WHERE id='participant-acme'").get();
      assert.equal(participant?.ranking_eligible,eligible?1:0);assert.equal(participant?.updated_at,now);
      assert.equal(participant?.verification_state,"verified","the operation changes only eligibility");
      const audits=f.sql.prepare("SELECT actor_id,target_id,details_json FROM audit_events WHERE action='company.eligibility' AND created_at=?").all(now);
      assert.equal(audits.length,1);assert.equal(audits[0].actor_id,"operator");assert.equal(audits[0].target_id,"acme");
      assert.deepEqual(JSON.parse(audits[0].details_json as string),{eligible,reason});
      assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM mutation_authorization_guards").get()?.n,0);
    }
    assert.deepEqual(f.sql.prepare("SELECT * FROM participants WHERE id IN ('person','participant-other') ORDER BY id").all(),untouched);
    assert.deepEqual(f.sql.prepare("SELECT * FROM companies WHERE id='other'").get(),other);
    assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='company.eligibility'").get()?.n,2);
  }finally{f.sql.close();}
});

test("invalid reasons, an unknown company and an unverified grant write nothing before reaching a batch",async()=>{
  const f=setup();
  try{
    const workflow=new CompanyWorkflow(f.db);const before=state(f.sql);
    for(const reason of [""," \t\n ","x".repeat(2001)])
      await assert.rejects(workflow.setEligibility("operator","acme",true,reason,NOW),/Reason required/);
    await assert.rejects(workflow.setEligibility("operator","missing",false,"Reviewed",NOW),/Only verified companies/);
    assert.deepEqual(state(f.sql),before);
    f.sql.exec("UPDATE companies SET verification='pending' WHERE id='acme'");
    const pending=state(f.sql);
    await assert.rejects(workflow.setEligibility("operator","acme",true,"Reviewed",NOW),/Only verified companies/);
    assert.deepEqual(state(f.sql),pending);
    assert.equal(f.batches(),0);
  }finally{f.sql.close();}
});

test("an unchanged target value and an unrelated old permit cannot authorize mirrors when the company update loses",async()=>{
  const f=setup(true);
  try{
    f.sql.exec("INSERT INTO mutation_authorization_guards(id,allowed) VALUES ('earlier-permit',1)");
    f.sql.exec("CREATE TEMP TRIGGER ignore_eligibility BEFORE UPDATE OF ranking_eligible ON companies BEGIN SELECT RAISE(IGNORE); END");
    const before=state(f.sql);
    await assert.rejects(new CompanyWorkflow(f.db).setEligibility("operator","acme",true,"Reviewed",NOW),/Eligibility authorization changed/);
    assert.deepEqual(state(f.sql),before,"only this mutation's actual winning update may produce its permit");
  }finally{f.sql.close();}
});

test("the original authenticated session revoked before the batch cannot borrow a new valid session",async()=>{
  const f=setup();
  try{
    const workflow=new CompanyWorkflow(mutationDatabase(f.db,f.identity));const before=state(f.sql);
    f.interleave(()=>{
      f.sql.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='rotated' WHERE id='original'").run(NOW);
      f.addSession("replacement");
    });
    await assert.rejects(workflow.setEligibility("operator","acme",true,"Reviewed",NOW),MutationPermissionError);
    assert.equal(f.sql.prepare("SELECT revoked_at FROM auth_sessions WHERE id='replacement'").get()?.revoked_at,null);
    assert.deepEqual(state(f.sql),before);
  }finally{f.sql.close();}
});

for(const authenticated of [false,true])for(const failure of ["participant","audit"] as const)
  test(`${failure} failure rolls back the winning company, permit, mirror and audit in a ${authenticated?"session-bound":"internal"} batch`,async()=>{
    const f=setup();
    try{
      if(failure==="participant")f.sql.exec("CREATE TEMP TRIGGER reject_mirror BEFORE UPDATE OF ranking_eligible ON participants BEGIN SELECT RAISE(ABORT,'injected mirror failure'); END");
      else f.sql.exec("CREATE TEMP TRIGGER reject_audit BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT,'injected audit failure'); END");
      const before=state(f.sql);
      const workflow=new CompanyWorkflow(authenticated?mutationDatabase(f.db,f.identity):f.db);
      await assert.rejects(workflow.setEligibility("operator","acme",true,"Reviewed",NOW),
        error=>error instanceof Error&&!(error instanceof MutationPermissionError)&&error.message.includes(`injected ${failure==="participant"?"mirror":"audit"} failure`));
      assert.deepEqual(state(f.sql),before);
    }finally{f.sql.close();}
  });
