import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { PersonProfileService, PUBLIC_NAMES_PER_DAY } from "../lib/people/profile.ts";

/** P0.3P: a person's entry is moderated before any name is public; decisions are audited and capped per day. */
function setup() {
  const sql=new DatabaseSync(":memory:");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; }};
  }
  const db:Database={prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const out=[];for(const s of statements)out.push(await s.all<T>());sql.exec("COMMIT");return out;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
  let n=0;
  const person=(id:string,reserve=true)=>{
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at) VALUES (?,'password',?,?,1,1)`).run(id,id,`${id}@p.test`);
    if(reserve)sql.prepare(`INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,created_at)
      VALUES (?,?,?,?,1,1)`).run(`r-${id}`,id,`Name ${id} ${++n}`,`name${id}${n}`);
  };
  const reviewer=(id:string)=>{person(id,false);sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES (?,'reviewer',1)").run(id);};
  return {sql,service:new PersonProfileService(db),person,reviewer};
}
const NOW=Date.UTC(2027,0,18,10);
const ok={country:"CZ",category:"music",adult:true,self:true};

test("submitting needs a reservation and both attestations, and starts pending", async () => {
  const {service,person}=setup();
  person("p");person("none",false);
  assert.deepEqual(await service.submit("none",ok,NOW),{status:"refused",reason:"no_reservation"});
  assert.equal((await service.submit("p",{...ok,adult:false},NOW)).status,"refused");
  assert.equal((await service.submit("p",{...ok,self:"yes"},NOW)).status,"refused");
  assert.equal((await service.submit("p",{...ok,country:"cz"},NOW)).status,"refused");
  const result=await service.submit("p",ok,NOW);
  assert.equal(result.status,"submitted");
  assert.equal(result.status==="submitted"&&result.profile.state,"pending");
});

test("only a reviewer decides, never on their own profile, on the revision they saw, with an audit row", async () => {
  const {sql,service,person,reviewer}=setup();
  person("p");person("q");reviewer("rev");
  await service.submit("p",ok,NOW);
  assert.deepEqual(await service.decide("q",{accountId:"p",revision:1,decision:"approve",reason:""},NOW),{status:"refused",reason:"forbidden"});
  assert.deepEqual(await service.decide("rev",{accountId:"p",revision:1,decision:"reject",reason:"short"},NOW),{status:"refused",reason:"reason_required"});
  await service.submit("p",{...ok,category:"art"},NOW+1);
  assert.deepEqual(await service.decide("rev",{accountId:"p",revision:1,decision:"approve",reason:""},NOW),{status:"refused",reason:"revision_conflict"});
  assert.deepEqual(await service.decide("rev",{accountId:"p",revision:2,decision:"verify",reason:"well-known name, needs proof"},NOW),{status:"decided",state:"verification_required"});
  assert.deepEqual(await service.decide("rev",{accountId:"p",revision:2,decision:"approve",reason:""},NOW+5),{status:"decided",state:"approved"});
  assert.deepEqual(await service.submit("p",ok,NOW+6),{status:"refused",reason:"approved_locked"});
  const audit=sql.prepare("SELECT action FROM audit_events WHERE target_id='p' ORDER BY rowid").all().map(r=>r.action);
  assert.deepEqual(audit,["person_profile.submitted","person_profile.resubmitted","person_profile.reviewed","person_profile.reviewed"]);
  assert.equal((await service.queue("rev")).length,0);
});

test("approvals stop at the daily cap and resume the next day", async () => {
  const {service,person,reviewer}=setup();
  reviewer("rev");
  for(let i=0;i<=PUBLIC_NAMES_PER_DAY;i++){person(`p${i}`);await service.submit(`p${i}`,ok,NOW);}
  for(let i=0;i<PUBLIC_NAMES_PER_DAY;i++)
    assert.equal((await service.decide("rev",{accountId:`p${i}`,revision:1,decision:"approve",reason:""},NOW)).status,"decided");
  const last=`p${PUBLIC_NAMES_PER_DAY}`;
  assert.deepEqual(await service.decide("rev",{accountId:last,revision:1,decision:"approve",reason:""},NOW),{status:"refused",reason:"daily_cap"});
  assert.equal((await service.decide("rev",{accountId:last,revision:1,decision:"approve",reason:""},NOW+86_400_000)).status,"decided");
});

test("review of #183: a released name cannot be approved, and an approved entry is withdrawn with it", async () => {
  const {sql,service,person,reviewer}=setup();
  person("p");person("q");reviewer("rev");
  await service.submit("p",ok,NOW);await service.submit("q",ok,NOW);
  await service.decide("rev",{accountId:"q",revision:1,decision:"approve",reason:""},NOW);
  sql.prepare("UPDATE person_name_reservations SET released_at=? WHERE account_id='p'").run(NOW+1);
  assert.deepEqual(await service.decide("rev",{accountId:"p",revision:1,decision:"approve",reason:""},NOW+2),{status:"refused",reason:"name_released"});
  const { reservationReleaseSql }=await import("../lib/people/reservation-release.ts");
  const key=(sql.prepare("SELECT display_name AS d FROM person_name_reservations WHERE account_id='q'").get() as {d:string}).d;
  sql.exec(reservationReleaseSql({displayName:key,now:NOW+3,audit:{operator:"op@x.test",reason:"impersonation report",operationId:"8b0e6a52-3c1f-4d2e-9a7b-1f2e3d4c5b6a"}}));
  assert.equal((await service.read("q"))?.state,"rejected");
});

test("review of #183: an approval landing before a resubmit leaves no false audit row and no false success", async () => {
  const {sql,service,person,reviewer}=setup();
  person("p");reviewer("rev");
  await service.submit("p",ok,NOW);
  // The approval lands after submit() read the row (simulated by approving, then forcing the read to see pending).
  await service.decide("rev",{accountId:"p",revision:1,decision:"approve",reason:""},NOW);
  const read=service.read.bind(service);let first=true;
  service.read=async id=>{const r=await read(id);if(first&&r){first=false;return {...r,state:"pending"};}return r;};
  assert.deepEqual(await service.submit("p",{...ok,category:"art"},NOW+1),{status:"refused",reason:"approved_locked"});
  assert.equal(sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='person_profile.resubmitted'").get()?.n,0);
});

test("review of #183: disabled reviewers, own profiles and closed entries are refused; the queue hides the reviewer's own", async () => {
  const {sql,service,person,reviewer}=setup();
  person("p");reviewer("rev");reviewer("off");
  sql.prepare("INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,created_at) VALUES ('r-rev','rev','Rev Name','revname',1,1)").run();
  await service.submit("p",ok,NOW);await service.submit("rev",ok,NOW);
  sql.prepare("UPDATE accounts SET disabled_at=1 WHERE id='off'").run();
  assert.deepEqual(await service.decide("off",{accountId:"p",revision:1,decision:"approve",reason:""},NOW),{status:"refused",reason:"forbidden"});
  assert.deepEqual(await service.decide("rev",{accountId:"rev",revision:1,decision:"approve",reason:""},NOW),{status:"refused",reason:"forbidden"});
  assert.deepEqual((await service.queue("rev")).map(p=>p.accountId),["p"]);
  await service.decide("rev",{accountId:"p",revision:1,decision:"reject",reason:"not a real name, please change"},NOW);
  assert.deepEqual(await service.decide("rev",{accountId:"p",revision:1,decision:"approve",reason:""},NOW),{status:"refused",reason:"not_reviewable"});
  assert.equal(sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='person_profile.reviewed'").get()?.n,1);
});
