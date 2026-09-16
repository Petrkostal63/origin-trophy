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

function insertParticipant(sql:DatabaseSync,options:{id:string;type?:"business"|"person";rankingEligible?:0|1}) {
  sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
    verification_state,moderation_state,ranking_eligible,created_at,updated_at) VALUES (?,?,?,?,?,?,'active','published','verified','clear',?,1,1)`)
    .run(options.id,options.type??"business",options.id,options.id,"CZ","Technology",options.rankingEligible??0);
}

function seedPricing(sql:DatabaseSync,campaignId="preseason") {
  sql.prepare("INSERT OR IGNORE INTO pricing_versions VALUES ('pricing',?,'{}',1,1)").run(campaignId);
}

function seedOrder(sql:DatabaseSync,id:string,fields:{participantId?:string;companyId?:string|null;campaignId?:string;
  mode?:string;kind?:string;amountMinor?:number;supportMinor?:number;currency?:string}={}) {
  sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,
    currency,pricing_version_id,pricing_tier_id,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,'pricing','founding-ten',1,1000)`)
    .run(id,fields.participantId??"business",fields.companyId??null,fields.campaignId??"preseason",fields.mode??"test",
      fields.kind??"entry",fields.amountMinor??2500,fields.supportMinor??2500,fields.currency??"EUR");
}

function seedPaymentEvent(sql:DatabaseSync,orderId:string,sequence:number,
  kind:"confirmed"|"refunded"|"disputed"|"reinstated",confirmedMinor:number,reversedMinor:number) {
  sql.prepare(`INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,
    occurred_at,recorded_at,payload_hash) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(`${orderId}:${sequence}`,`provider:${orderId}:${sequence}`,orderId,sequence,kind,confirmedMinor,reversedMinor,
      10*sequence,10*sequence,`hash:${orderId}:${sequence}`);
}

// Baseline for rank-credit tests: an order-backed, fully confirmed support
// record behind a ranking-eligible participant. Ordinary support must be backed
// by canonical payment evidence, so the baseline supplies that evidence and only
// the deviation under test differs from it.
async function confirmedSupport(sql:DatabaseSync,repo:PlatformFoundationRepository,gross=2500) {
  seedPricing(sql);
  seedOrder(sql,"order",{amountMinor:gross,supportMinor:gross});
  seedPaymentEvent(sql,"order",1,"confirmed",gross,0);
  await repo.createSupport({id:"support",universeId:"business-preseason-test",recipientParticipantId:"business",
    source:"third_party",orderId:"order",grossMinor:gross,currency:"EUR",createdAt:2});
  sql.prepare("UPDATE support_records SET state='confirmed' WHERE id='support'").run();
}

function rankCredit(amountMinor:number,idempotencyKey:string,direction:"credit"|"debit"="credit") {
  return {id:`ledger:${idempotencyKey}`,idempotencyKey,supportId:"support",participantId:"business",
    category:"eligible_rank_credit" as const,direction,amountMinor,currency:"EUR",effectiveAt:3,createdAt:3};
}

function netRankCredit(sql:DatabaseSync) {
  return sql.prepare(`SELECT COALESCE(SUM(CASE direction WHEN 'credit' THEN amount_minor ELSE -amount_minor END),0) AS net
    FROM commercial_ledger_entries WHERE support_id='support' AND category='eligible_rank_credit'`).get()?.net;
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
    seedPricing(sql);seedOrder(sql,"order");seedPaymentEvent(sql,"order",1,"confirmed",2500,0);
    await repo.createSupport({id:"business-support",universeId:"business-preseason-test",recipientParticipantId:"business",source:"third_party",orderId:"order",grossMinor:2500,currency:"EUR",createdAt:2});
    await assert.rejects(repo.createSupport({id:"leak",universeId:"people-test",recipientParticipantId:"business",source:"third_party",orderId:"order",grossMinor:2500,currency:"EUR",createdAt:2}),/does not belong/);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM support_records").get()?.n,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM participant_events WHERE kind='support_created'").get()?.n,1);
  } finally {sql.close();}
});

test("ledger is integer-only, replay-safe and rank credit requires confirmed matching support",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:1});
    seedPricing(sql);seedOrder(sql,"order");seedPaymentEvent(sql,"order",1,"confirmed",2500,0);
    await repo.createSupport({id:"support",universeId:"business-preseason-test",recipientParticipantId:"business",source:"third_party",orderId:"order",grossMinor:2500,currency:"EUR",createdAt:2});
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

// Review finding 1: dedupe by idempotency key is not an accounting bound. Two
// differently keyed credits are both legitimate inserts, so the ceiling has to
// come from the support behind them.
test("rank credit cannot exceed confirmed support across different idempotency keys",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:1});
    await confirmedSupport(sql,repo,2500);
    await repo.appendLedger(rankCredit(2500,"credit-1"));
    assert.equal(netRankCredit(sql),2500);
    await assert.rejects(repo.appendLedger(rankCredit(2500,"credit-2")),/exceed confirmed eligible support/);
    await assert.rejects(repo.appendLedger(rankCredit(1,"credit-3")),/exceed confirmed eligible support/);
    assert.equal(netRankCredit(sql),2500);
    // A true replay of an applied credit stays idempotent rather than erroring.
    await repo.appendLedger(rankCredit(2500,"credit-1"));
    assert.equal(netRankCredit(sql),2500);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM commercial_ledger_entries WHERE category='eligible_rank_credit'").get()?.n,1);
  } finally {sql.close();}
});

// Review finding 2: reversals debit the same category, so the bound is on the
// net, and removal must stay possible once support is no longer confirmed.
test("rank credit nets correctly under reversal and never falls below zero",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:1});
    await confirmedSupport(sql,repo,2500);
    await repo.appendLedger(rankCredit(2500,"credit-1"));
    sql.prepare("UPDATE support_records SET state='partially_reversed' WHERE id='support'").run();
    await repo.appendLedger(rankCredit(1000,"debit-1","debit"));
    assert.equal(netRankCredit(sql),1500);
    await assert.rejects(repo.appendLedger(rankCredit(2000,"debit-2","debit")),/below zero/);
    assert.equal(netRankCredit(sql),1500);
    // Support is no longer confirmed, so no further credit may be added.
    await assert.rejects(repo.appendLedger(rankCredit(100,"credit-2")),/confirmed support/);
    await repo.appendLedger(rankCredit(1500,"debit-3","debit"));
    assert.equal(netRankCredit(sql),0);
  } finally {sql.close();}
});

// Review finding 3: an ineligible participant must not gain effective rank
// credit, but credit already granted must still be removable afterwards.
test("an ineligible participant cannot receive effective rank credit",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:0});
    await confirmedSupport(sql,repo,2500);
    await assert.rejects(repo.appendLedger(rankCredit(2500,"credit-1")),/ranking-eligible/);
    assert.equal(netRankCredit(sql),0);
    sql.prepare("UPDATE participants SET ranking_eligible=1 WHERE id='business'").run();
    await repo.appendLedger(rankCredit(2500,"credit-1"));
    assert.equal(netRankCredit(sql),2500);
    sql.prepare("UPDATE participants SET ranking_eligible=0 WHERE id='business'").run();
    await repo.appendLedger(rankCredit(2500,"debit-1","debit"));
    assert.equal(netRankCredit(sql),0);
  } finally {sql.close();}
});

// Review finding 4: an order is the immutable payment evidence behind support,
// so support may not claim an amount, currency, scope or recipient the order
// does not actually show.
test("support linked to an order must match that order's payment evidence",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:1});
    insertParticipant(sql,{id:"other",rankingEligible:1});
    sql.prepare("INSERT INTO pricing_versions VALUES ('pricing','preseason','{}',1,1)").run();
    const support=(id:string,orderId:string,grossMinor=2500)=>repo.createSupport({id,universeId:"business-preseason-test",
      recipientParticipantId:"business",source:"third_party",orderId,grossMinor,currency:"EUR",createdAt:2});

    await assert.rejects(support("missing","absent"),/order evidence not found/);
    seedOrder(sql,"wrong-participant",{participantId:"other"});
    await assert.rejects(support("s1","wrong-participant"),/credits a different participant/);
    seedOrder(sql,"wrong-amount",{supportMinor:2000});
    await assert.rejects(support("s2","wrong-amount"),/does not match order support evidence/);
    seedOrder(sql,"wrong-mode",{mode:"live"});
    await assert.rejects(support("s3","wrong-mode"),/scope does not match/);
    seedOrder(sql,"wrong-campaign",{campaignId:"other-campaign"});
    await assert.rejects(support("s4","wrong-campaign"),/scope does not match/);
    seedOrder(sql,"advertising",{kind:"advertising"});
    await assert.rejects(support("s5","advertising"),/entry or topup/);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM support_records").get()?.n,0);

    seedOrder(sql,"valid");
    await support("s6","valid");
    assert.equal(sql.prepare("SELECT order_id AS orderId FROM support_records WHERE id='s6'").get()?.orderId,"valid");
  } finally {sql.close();}
});

// Review round 3: the no-order ceiling fallback existed for operator_migration
// but createSupport still accepted order-less self/third_party records, so an
// ordinary support row could have minted rank credit from caller-supplied gross
// alone. Both layers are now closed: createSupport refuses to write such a row,
// and the ledger guard refuses to honour one even if it reaches the table by
// another path.
test("ordinary support cannot exist or mint rank credit without payment evidence",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:1});
    for(const source of ["third_party","self"] as const) {
      await assert.rejects(repo.createSupport({id:`no-order-${source}`,universeId:"business-preseason-test",
        recipientParticipantId:"business",source,grossMinor:2500,currency:"EUR",createdAt:2}),
        /requires payment order evidence/);
    }
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM support_records").get()?.n,0);

    // Second layer: plant the rows directly, bypassing createSupport entirely,
    // and prove the ledger still refuses to credit them.
    for(const source of ["third_party","self"] as const) {
      sql.prepare(`INSERT INTO support_records(id,universe_id,recipient_participant_id,source,gross_minor,currency,
        state,created_at,updated_at) VALUES (?,'business-preseason-test','business',?,2500,'EUR','confirmed',2,2)`)
        .run(`planted-${source}`,source);
      await assert.rejects(repo.appendLedger({id:`l-${source}`,idempotencyKey:`k-${source}`,supportId:`planted-${source}`,
        participantId:"business",category:"eligible_rank_credit",direction:"credit",amountMinor:2500,currency:"EUR",
        effectiveAt:3,createdAt:3}),/exceed confirmed eligible support/);
    }
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM commercial_ledger_entries").get()?.n,0);
  } finally {sql.close();}
});

// The controlled exception, stated explicitly so a later change cannot widen it
// silently: operator_migration may carry no order and its own gross is then the
// ceiling, but it is still bounded by that gross.
test("operator_migration support without an order is bounded by its own gross",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:1});
    await repo.createSupport({id:"support",universeId:"business-preseason-test",recipientParticipantId:"business",
      source:"operator_migration",grossMinor:2500,currency:"EUR",createdAt:2});
    sql.prepare("UPDATE support_records SET state='confirmed' WHERE id='support'").run();
    await repo.appendLedger(rankCredit(2500,"credit-1"));
    assert.equal(netRankCredit(sql),2500);
    await assert.rejects(repo.appendLedger(rankCredit(1,"credit-2")),/exceed confirmed eligible support/);
    assert.equal(netRankCredit(sql),2500);
  } finally {sql.close();}
});

// Review round 2: gross_minor is immutable historical gross and must NOT be the
// post-refund ceiling. The ceiling follows current confirmed, non-reversed
// payment evidence, so credit removed after a partial refund cannot simply be
// credited back to the original gross without a real reinstatement.
test("a partial refund lowers the rank-credit ceiling without touching gross",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:1});
    sql.prepare("INSERT INTO pricing_versions VALUES ('pricing','preseason','{}',1,1)").run();
    seedOrder(sql,"order");
    seedPaymentEvent(sql,"order",1,"confirmed",2500,0);
    await repo.createSupport({id:"support",universeId:"business-preseason-test",recipientParticipantId:"business",
      source:"third_party",orderId:"order",grossMinor:2500,currency:"EUR",createdAt:2});
    // Support stays 'confirmed' throughout so that the only thing that can move
    // the ceiling is the payment evidence, not the support state machine.
    sql.prepare("UPDATE support_records SET state='confirmed' WHERE id='support'").run();
    await repo.appendLedger(rankCredit(2500,"credit-1"));
    assert.equal(netRankCredit(sql),2500);

    seedPaymentEvent(sql,"order",2,"refunded",2500,1000);
    assert.equal(sql.prepare("SELECT gross_minor AS gross FROM support_records WHERE id='support'").get()?.gross,2500,
      "historical gross support must survive the refund unchanged");
    // The operator removes the now-ineligible credit. A debit must stay possible
    // even though net is temporarily above the lowered ceiling.
    await repo.appendLedger(rankCredit(1000,"debit-1","debit"));
    assert.equal(netRankCredit(sql),1500);
    // The reviewer's core regression: the removed credit cannot come back.
    await assert.rejects(repo.appendLedger(rankCredit(1000,"credit-2")),/exceed confirmed eligible support/);
    await assert.rejects(repo.appendLedger(rankCredit(1,"credit-3")),/exceed confirmed eligible support/);
    assert.equal(netRankCredit(sql),1500);

    // A provider-confirmed reinstatement raises the ceiling again.
    seedPaymentEvent(sql,"order",3,"reinstated",2500,0);
    await repo.appendLedger(rankCredit(1000,"credit-4"));
    assert.equal(netRankCredit(sql),2500);
    await assert.rejects(repo.appendLedger(rankCredit(1,"credit-5")),/exceed confirmed eligible support/);
  } finally {sql.close();}
});

// A stale provider redelivery carries a lower sequence and must not be able to
// raise the ceiling back after a refund.
test("a stale lower-sequence payment event cannot restore the rank-credit ceiling",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"business",rankingEligible:1});
    sql.prepare("INSERT INTO pricing_versions VALUES ('pricing','preseason','{}',1,1)").run();
    seedOrder(sql,"order");
    seedPaymentEvent(sql,"order",1,"confirmed",2500,0);
    await repo.createSupport({id:"support",universeId:"business-preseason-test",recipientParticipantId:"business",
      source:"third_party",orderId:"order",grossMinor:2500,currency:"EUR",createdAt:2});
    sql.prepare("UPDATE support_records SET state='confirmed' WHERE id='support'").run();
    seedPaymentEvent(sql,"order",2,"refunded",2500,2000);
    // Ceiling is now 500. An out-of-order event carrying a lower sequence lands
    // in the table last, so the ceiling must follow the highest sequence rather
    // than the most recently written row.
    seedPaymentEvent(sql,"order",0,"confirmed",2500,0);
    await repo.appendLedger(rankCredit(500,"credit-1"));
    await assert.rejects(repo.appendLedger(rankCredit(1,"credit-2")),/exceed confirmed eligible support/);
    assert.equal(netRankCredit(sql),500);
  } finally {sql.close();}
});

// Review finding 5: orders settle against the canonical participant, so a
// future Person order needs no parallel payment model and no company row.
test("a person participant can hold a payment order and support with no company",async()=>{
  const sql=migratedDatabase(),repo=new PlatformFoundationRepository(adapter(sql));
  try {
    insertParticipant(sql,{id:"person",type:"person",rankingEligible:1});
    sql.prepare("INSERT INTO pricing_versions VALUES ('pricing','future-people','{}',1,1)").run();
    sql.prepare(`INSERT INTO ranking_universes(id,key,participant_type,campaign_id,mode,currency,state,tie_break_rule,created_at)
      VALUES ('people-test','people-test-eur','person','future-people','test','EUR','hidden','earliest_attainment',1)`).run();
    seedOrder(sql,"person-order",{participantId:"person",companyId:null,campaignId:"future-people"});
    assert.equal(sql.prepare("SELECT company_id AS companyId FROM payment_orders WHERE id='person-order'").get()?.companyId,null);
    await repo.createSupport({id:"person-support",universeId:"people-test",recipientParticipantId:"person",
      source:"third_party",orderId:"person-order",grossMinor:2500,currency:"EUR",createdAt:2});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM support_records WHERE id='person-support'").get()?.n,1);
    // The Business universe still refuses that person, so the shared payment
    // model does not let the two ranking universes leak into each other.
    seedOrder(sql,"leak-order",{participantId:"person"});
    await assert.rejects(repo.createSupport({id:"leak",universeId:"business-preseason-test",recipientParticipantId:"person",
      source:"third_party",orderId:"leak-order",grossMinor:2500,currency:"EUR",createdAt:2}),/does not belong/);
  } finally {sql.close();}
});

// Integration audit: migration 0005 rebuilds payment_orders and derives
// participant_id through business_participants. Until now every migration test
// ran against an empty database, so the backfill itself - the only part that can
// lose or misattribute a real order - was never exercised with data in the table.
test("migration 0005 backfills participant_id for orders that predate it",()=>{
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  try {
    const migrations=readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
    for(const file of migrations.slice(0,3))sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
    sql.prepare("INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,verification,ranking_eligible,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run("legacy","legacy","Legacy","Legacy Ltd","L-1","legacy.test","CZ","Technology","verified",1,7);
    // 0003 creates the canonical participant for that company, 0004 is unrelated.
    sql.exec(readFileSync(`drizzle/${migrations[3]}`,"utf8"));
    sql.exec(readFileSync(`drizzle/${migrations[4]}`,"utf8"));
    // An order written against the pre-0005 shape: company-keyed, no participant.
    sql.prepare("INSERT INTO pricing_versions VALUES ('pricing','preseason','{}',1,1)").run();
    sql.prepare(`INSERT INTO payment_orders(id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
      pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at)
      VALUES ('legacy-order','legacy','preseason','test','entry',2500,2500,'EUR','pricing','founding-ten','cs_test_legacy',1,1000)`).run();

    sql.exec(readFileSync(`drizzle/${migrations[5]}`,"utf8"));

    const order=sql.prepare(`SELECT participant_id AS participantId,company_id AS companyId,amount_minor AS amountMinor,
      support_minor AS supportMinor,currency,provider_checkout_id AS checkoutId FROM payment_orders WHERE id='legacy-order'`).get();
    assert.equal(order?.participantId,"legacy","order must be reattached to its canonical participant");
    assert.equal(order?.companyId,"legacy","Business reporting detail must survive the rebuild");
    assert.equal(order?.amountMinor,2500);
    assert.equal(order?.supportMinor,2500);
    assert.equal(order?.currency,"EUR");
    assert.equal(order?.checkoutId,"cs_test_legacy","provider identity must survive the rebuild");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM payment_orders").get()?.n,1,"no order may be dropped by the rebuild");
    // The rebuilt table must still enforce its money and scope constraints.
    assert.throws(()=>sql.prepare("UPDATE payment_orders SET support_minor=9999 WHERE id='legacy-order'").run());
    assert.throws(()=>sql.prepare("UPDATE payment_orders SET mode='sideways' WHERE id='legacy-order'").run());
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
