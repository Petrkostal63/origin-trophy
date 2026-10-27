import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { personBoard } from "../lib/people/board.ts";

/** The People board: net eligible rank credit, only behind every gate; refunds take credit away. */
function setup() {
  const sql=new DatabaseSync(":memory:");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; }};
  }
  const db:Database={prepare,async batch<T>(s:Statement[]){const out=[];for(const x of s)out.push(await x.all<T>());return out;}};
  let n=0;
  const person=(id:string,{state="approved",released=false,eligible=1}={})=>{
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at) VALUES (?,'password',?,?,1,1)`).run(id,id,`${id}@p.test`);
    sql.prepare(`INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,created_at,released_at) VALUES (?,?,?,?,1,1,?)`)
      .run(`r-${id}`,id,`Name ${id}`,`name${id}`,released?5:null);
    sql.prepare(`INSERT INTO person_profiles(account_id,reservation_id,display_name,country,category,adult_attested_at,self_attested_at,state,
      reviewed_by,approved_day,created_at,updated_at) VALUES (?,?,?,'CZ','music',1,1,?,?,?,1,1)`)
      .run(id,`r-${id}`,`Name ${id}`,state,state==="approved"?"rev":null,state==="approved"?"2027-01-01":null);
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,
      moderation_state,ranking_eligible,created_at,updated_at) VALUES (?,'person',?,?,'CZ','music','active','published','verified','clear',?,1,1)`).run(`pp-${id}`,`pp-${id}`,id,eligible);
    sql.prepare("INSERT INTO person_participants(participant_id,owner_account_id) VALUES (?,?)").run(`pp-${id}`,id);
  };
  const credit=(id:string,amount:number,at:number,direction="credit",{universe="person-people-launch-live",currency="EUR",state="confirmed"}={})=>{
    const s=`s${++n}`;
    sql.prepare(`INSERT INTO support_records(id,universe_id,recipient_participant_id,source,gross_minor,currency,state,created_at,updated_at)
      VALUES (?,?,?,'self',?,?,?,?,?)`).run(s,universe,`pp-${id}`,Math.max(amount,1),currency,state,at,at);
    sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
      pricing_version_id,pricing_tier_id,created_at,expires_at) VALUES (?,?,NULL,'people-launch','live','topup',?,?,?,'people-eur-v1','people-standard',?,?)`)
      .run(`o${n}`,`pp-${id}`,Math.max(amount,1),Math.max(amount,1),currency,at,at+1);
    sql.prepare(`INSERT INTO commercial_ledger_entries(id,idempotency_key,support_id,order_id,participant_id,category,direction,amount_minor,currency,effective_at,created_at,metadata_json)
      VALUES (?,?,?,?,?,'eligible_rank_credit',?,?,?,?,?,'{}')`).run(`l${n}`,`k${n}`,s,`o${n}`,`pp-${id}`,direction,amount,currency,at,at);
  };
  return {sql,db,person,credit};
}

test("ranked by net eligible credit, ties to the earlier, refunds remove credit", async () => {
  const {db,person,credit}=setup();
  person("a");person("b");person("c");
  credit("a",1000,10);credit("b",1000,5);credit("c",3000,1);credit("c",2500,20,"debit");
  assert.deepEqual((await personBoard(db,"live")).map(r=>[r.rank,r.displayName]),[[1,"Name b"],[2,"Name a"],[3,"Name c"]]);
});

test("nobody is listed without approval, an active reservation and eligibility", async () => {
  const {db,person,credit}=setup();
  person("pending",{state:"pending"});person("released",{released:true});person("ineligible",{eligible:0});person("ok");
  for(const id of ["pending","released","ineligible","ok"])credit(id,1000,1);
  assert.deepEqual((await personBoard(db,"live")).map(r=>r.displayName),["Name ok"]);
  assert.deepEqual(await personBoard(db,"test"),[],"a live board never shows test credit");
});

test("review of #183 board: one universe and currency, published only; disputed support and a second participant per account do not count", async () => {
  const {sql,db,person,credit}=setup();
  sql.prepare(`INSERT INTO ranking_universes(id,key,participant_type,campaign_id,mode,currency,state,tie_break_rule,created_at)
    VALUES ('people-usd','people-live-usd','person','people-launch','live','USD','published','earliest_attainment',1),
           ('people-draft','people-draft-eur','person','people-rehearsal','live','EUR','draft','earliest_attainment',1)`).run();
  person("a");person("b");person("c");
  credit("a",1000,1);credit("a",900,2,"credit",{universe:"people-usd",currency:"USD"});
  credit("b",1500,1);credit("b",5000,1,"credit",{state:"disputed"});
  credit("c",50000,1,"credit",{universe:"people-draft"});
  assert.deepEqual((await personBoard(db,"live")).map(r=>[r.displayName,r.rank]),[["Name b",1],["Name a",2]]);
  sql.prepare("INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at) VALUES ('pp-b2','person','pp-b2','b','CZ','music','active','published','verified','clear',1,1,1)").run();
  assert.throws(()=>sql.prepare("INSERT INTO person_participants(participant_id,owner_account_id) VALUES ('pp-b2','b')").run(),/UNIQUE/);
  assert.ok(!("participantId" in (await personBoard(db,"live"))[0]),"no internal id leaves the server");
});

test("founder decision 2026-10-27: support paid under a released name never ranks under the next name", async () => {
  const {sql,db,person,credit}=setup();
  person("a");person("b");
  credit("a",5000,10);credit("b",1000,10);
  sql.prepare("UPDATE person_name_reservations SET released_at=20 WHERE account_id='a'").run();
  sql.prepare("INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,created_at) VALUES ('r-a2','a','Second a','seconda',30,30)").run();
  sql.prepare("UPDATE person_profiles SET reservation_id='r-a2',display_name='Second a' WHERE account_id='a'").run();
  assert.deepEqual((await personBoard(db,"live")).map(r=>r.displayName),["Name b"],"the old 5000 stays with the old name");
  credit("a",500,40);
  assert.deepEqual((await personBoard(db,"live")).map(r=>[r.displayName,r.rank]),[["Name b",1],["Second a",2]]);
});

test("a person's own standing: rank and what passes the one above, from the same ranking", async () => {
  const { personStanding }=await import("../lib/people/board.ts");
  const {db,person,credit}=setup();
  person("a");person("b");
  credit("a",3000,1);credit("b",1000,1);
  assert.deepEqual(await personStanding(db,"b","live"),{rank:2,passMinor:3000},"2001 cents rounded up to whole tens of euros");
  assert.deepEqual(await personStanding(db,"a","live"),{rank:1,passMinor:null});
  assert.equal(await personStanding(db,"nobody","live"),null);
  assert.ok(!("netMinor" in (await personBoard(db,"live"))[0]),"the public board carries no amounts");
});

test("review of #190: a tie or near tie still asks for the EUR 10 minimum", async () => {
  const { personStanding }=await import("../lib/people/board.ts");
  const {db,person,credit}=setup();
  person("a");person("b");
  credit("a",1000,1);credit("b",1000,2);
  assert.deepEqual(await personStanding(db,"b","live"),{rank:2,passMinor:1000});
});
