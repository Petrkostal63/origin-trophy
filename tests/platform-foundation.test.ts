import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { PlatformFoundationRepository } from "../lib/platform/foundation.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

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
    try {const results=[];for(const statement of statements)results.push(await statement.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}

test("participant universes isolate Business and People support",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    sql.prepare("INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run("business","business","business","Business","CZ","Technology","active","published","verified","clear",1,1,1);
    sql.prepare("INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run("person","person","person","Person","CZ","Creator","active","published","verified","clear",1,1,1);
    sql.prepare("INSERT INTO ranking_universes(id,key,participant_type,campaign_id,mode,currency,state,tie_break_rule,created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .run("people-test","people-test-eur","person","future-people","test","EUR","hidden","earliest_attainment",1);
    await repo.createSupport({id:"business-support",universeId:"business-preseason-test",recipientParticipantId:"business",source:"third_party",grossMinor:2500,currency:"EUR",createdAt:2});
    await assert.rejects(repo.createSupport({id:"leak",universeId:"people-test",recipientParticipantId:"business",source:"third_party",grossMinor:2500,currency:"EUR",createdAt:2}),/does not belong/);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM support_records").get()?.n,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM participant_events WHERE kind='support_created'").get()?.n,1);
  } finally {sql.close();}
});

test("ledger is integer-only, replay-safe and rank credit requires confirmed matching support",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    sql.prepare("INSERT INTO participants(id,type,slug,display_name,country,category,created_at,updated_at) VALUES ('business','business','business','Business','CZ','Technology',1,1)").run();
    await repo.createSupport({id:"support",universeId:"business-preseason-test",recipientParticipantId:"business",source:"third_party",grossMinor:2500,currency:"EUR",createdAt:2});
    const entry={id:"ledger",idempotencyKey:"provider:event:gross",supportId:"support",participantId:"business",category:"gross_support" as const,direction:"credit" as const,amountMinor:2500,currency:"EUR",effectiveAt:3,createdAt:3};
    await repo.appendLedger(entry);await repo.appendLedger({...entry,id:"replay"});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM commercial_ledger_entries").get()?.n,1);
    await assert.rejects(repo.appendLedger({...entry,id:"conflict",amountMinor:2000}),/Conflicting ledger replay/);
    await assert.rejects(repo.appendLedger({...entry,id:"bad",idempotencyKey:"fraction",amountMinor:1.5}));
    await assert.rejects(repo.appendLedger({...entry,id:"rank",idempotencyKey:"rank",category:"eligible_rank_credit"}),/confirmed support/);
    sql.prepare("UPDATE support_records SET state='confirmed' WHERE id='support'").run();
    await repo.appendLedger({...entry,id:"rank",idempotencyKey:"rank",category:"eligible_rank_credit"});
    await assert.rejects(repo.appendLedger({...entry,id:"reward",idempotencyKey:"reward",category:"reward_liability"}),/No active reward policy/);
  } finally {sql.close();}
});

test("audit writer is reusable, idempotent and rejects conflicting reuse",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    const event={id:"audit",action:"participant.created",targetId:"participant",details:{type:"business"},createdAt:1};
    await repo.audit(event);await repo.audit(event);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE id='audit'").get()?.n,1);
    await assert.rejects(repo.audit({...event,details:{type:"person"}}),/Conflicting audit replay/);
  } finally {sql.close();}
});

test("migration backfills pre-existing companies into canonical Business participants",()=>{
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  try {
    const migrations=readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
    for(const file of migrations.slice(0,3))sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
    sql.prepare("INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,verification,ranking_eligible,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run("legacy","legacy","Legacy","Legacy Ltd","L-1","legacy.test","CZ","Technology","verified",1,7);
    sql.exec(readFileSync(`drizzle/${migrations[3]}`,"utf8"));
    const participant=sql.prepare("SELECT type,publication_state AS publicationState,ranking_eligible AS rankingEligible FROM participants WHERE id='legacy'").get();
    assert.equal(participant?.type,"business");
    assert.equal(participant?.publicationState,"published");
    assert.equal(participant?.rankingEligible,1);
    assert.equal(sql.prepare("SELECT company_id AS companyId FROM business_participants WHERE participant_id='legacy'").get()?.companyId,"legacy");
  } finally {sql.close();}
});
