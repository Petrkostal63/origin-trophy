import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { NameReservationService, cleanDisplayName, nameKey, isBlockedName, FOUNDING_MEMBER_LIMIT } from "../lib/people/name-reservation.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

const NOW=1_700_000_000_000;

function setup(accounts:number) {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync("drizzle/"+file,"utf8"));
  const insert=sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at,email_verified_at) VALUES(?,?,?,?,?,?)");
  for(let i=1;i<=accounts;i++)insert.run(`a${i}`,"password",`p${i}@people.test`,`p${i}@people.test`,NOW,NOW);
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind:(...v:unknown[])=>prepare(query,v as SQLInputValue[]),
      async first<T>() {return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>() {return {results:sql.prepare(query).all(...values) as T[]};}};
  }
  // D1 runs a batch as one transaction.
  const db:Database={prepare:q=>prepare(q),async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const out=[];for(const s of statements)out.push(await s.all<T>());sql.exec("COMMIT");return out;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
  return {sql,service:new NameReservationService(db)};
}

test("names are cleaned for display and folded for comparison",()=>{
  assert.equal(cleanDisplayName("  Jána   Nová "),"Jána Nová");
  assert.equal(nameKey("Jána Nová"),nameKey("jana-nova"));
  assert.equal(cleanDisplayName("a"),null);
  assert.equal(cleanDisplayName("x".repeat(41)),null);
  assert.equal(cleanDisplayName("<script>"),null);
  assert.equal(cleanDisplayName("12345"),null,"a name needs a letter");
  assert.equal(cleanDisplayName("山田 太郎"),"山田 太郎","any script is a name");
  for(const name of ["Admin","Origin Trophy","origintrophy-cz","Podpora","Official Jana"])assert.ok(isBlockedName(nameKey(name)),name);
  assert.ok(!isBlockedName(nameKey("Jana Nová")));
});

test("an adult reserves one name; the same name folded, a second name, a minor or a blocked name are refused",async()=>{
  const {sql,service}=setup(3);
  const first=await service.reserve("a1",{displayName:"Jána Nová",adult:true},NOW,"r1");
  assert.equal(first.status,"reserved");
  assert.deepEqual(first.status==="reserved"&&{...first.reservation},{displayName:"Jána Nová",foundingOrdinal:1,createdAt:NOW});
  assert.deepEqual(await service.reserve("a2",{displayName:"jana nova",adult:true},NOW,"r2"),{status:"refused",reason:"name_taken"});
  assert.deepEqual(await service.reserve("a1",{displayName:"Druhé Jméno",adult:true},NOW,"r3"),{status:"refused",reason:"already_reserved"});
  assert.deepEqual(await service.reserve("a2",{displayName:"Petr",adult:false},NOW,"r4"),{status:"refused",reason:"adult_required"});
  assert.deepEqual(await service.reserve("a2",{displayName:"Admin Petr",adult:true},NOW,"r5"),{status:"refused",reason:"name_blocked"});
  assert.deepEqual(await service.reserve("a2",{displayName:"<b>",adult:true},NOW,"r6"),{status:"refused",reason:"invalid_name"});
  assert.equal(await service.count(),1);
  const audit=sql.prepare("SELECT action,target_id FROM audit_events WHERE id LIKE 'name-reservation:%'").all();
  assert.deepEqual(audit.map(r=>({...r})),[{action:"person.name_reserved",target_id:"a1"}]);
});

test("only the first 100 reservations get a Founding Member number, in order",async()=>{
  const {service}=setup(FOUNDING_MEMBER_LIMIT+2);
  for(let i=1;i<=FOUNDING_MEMBER_LIMIT+2;i++) {
    const result=await service.reserve(`a${i}`,{displayName:`Clen ${i}`,adult:true},NOW+i,`r${i}`);
    assert.equal(result.status,"reserved");
    if(result.status==="reserved")assert.equal(result.reservation.foundingOrdinal,i<=FOUNDING_MEMBER_LIMIT?i:null,`reservation ${i}`);
  }
  assert.equal(await service.count(),FOUNDING_MEMBER_LIMIT+2);
});
