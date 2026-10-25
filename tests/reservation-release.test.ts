import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { reservationReleaseSql } from "../lib/people/reservation-release.ts";
import { readReleaseOptions } from "../scripts/release-name-reservation.ts";

const NOW=1_700_000_000_000;
const audit=(operationId:string)=>({operator:"Founder",reason:"Impersonation report",operationId});
const ID1="11111111-1111-4111-8111-111111111111", ID2="22222222-2222-4222-8222-222222222222";

function database() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync("drizzle/"+file,"utf8"));
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at,email_verified_at) VALUES(?,?,?,?,?,?)")
    .run("holder","password","jana@example.test","jana@example.test",NOW,NOW);
  sql.prepare(`INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,founding_ordinal,created_at)
    VALUES(?,?,?,?,?,?,?)`).run("r1","holder","Jana Nová","jananova",NOW,7,NOW);
  return sql;
}
function apply(sql:DatabaseSync,script:string) {
  sql.exec("BEGIN");
  try {sql.exec(script);sql.exec("COMMIT");} catch(error) {sql.exec("ROLLBACK");throw error;}
}

test("a release keeps the row and its ordinal and writes one audit event with the reason",()=>{
  const sql=database();
  apply(sql,reservationReleaseSql({displayName:"jana  nova",now:NOW+1,audit:audit(ID1)}));
  const row=sql.prepare("SELECT released_at,founding_ordinal FROM person_name_reservations WHERE id='r1'").get();
  assert.deepEqual({...row},{released_at:NOW+1,founding_ordinal:7});
  const event=sql.prepare("SELECT id,action,target_id,details_json FROM audit_events").get() as Record<string,string>;
  assert.equal(event.id,`name-release:${ID1}`);
  assert.equal(event.action,"person.name_released");
  assert.equal(event.target_id,"holder");
  const details=JSON.parse(event.details_json);
  assert.equal(details.reason,"Impersonation report");
  assert.equal(details.displayName,"Jana Nová");
  assert.equal(details.foundingOrdinal,7);
});

test("an unknown or already released name is refused and nothing is written",()=>{
  const sql=database();
  assert.throws(()=>apply(sql,reservationReleaseSql({displayName:"Someone Else",now:NOW+1,audit:audit(ID1)})));
  apply(sql,reservationReleaseSql({displayName:"Jana Nová",now:NOW+1,audit:audit(ID1)}));
  assert.throws(()=>apply(sql,reservationReleaseSql({displayName:"Jana Nová",now:NOW+2,audit:audit(ID2)})));
  assert.equal((sql.prepare("SELECT count(*) AS n FROM audit_events").get() as {n:number}).n,1);
});

test("a released name can be reserved again, but the ordinal is not reissued",()=>{
  const sql=database();
  apply(sql,reservationReleaseSql({displayName:"Jana Nová",now:NOW+1,audit:audit(ID1)}));
  sql.prepare(`INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,founding_ordinal,created_at)
    VALUES(?,?,?,?,?,?,?)`).run("r2","holder","Jana Nová","jananova",NOW,null,NOW);
  assert.throws(()=>sql.prepare("UPDATE person_name_reservations SET founding_ordinal=7 WHERE id='r2'").run());
});

test("the CLI requires a name, a reason and an operator",()=>{
  assert.throws(()=>readReleaseOptions(["--database","origin-trophy-preview","--operator","F","--reason","R"]));
  assert.throws(()=>readReleaseOptions(["--name","Jana","--database","origin-trophy-preview","--operator","F"]));
  const options=readReleaseOptions(["--name","Jana Nová","--database","origin-trophy-preview","--operator","F","--reason","R","--operation-id",ID1]);
  assert.equal(options.displayName,"Jana Nová");
});
