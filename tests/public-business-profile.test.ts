import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { PublicBusinessProfileService } from "../lib/business/public-profile.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

function migratedDatabase(){
  const sql=new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}

function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {
      bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
      async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};},
    };
  }
  return {prepare,async batch<T>(statements:Statement[]){
    const results=[];for(const statement of statements)results.push(await statement.all<T>());
    return results;
  }};
}

function insertBusiness(sql:DatabaseSync,id:string,overrides:{
  companyVerification?:string; rankingEligible?:number;
  lifecycle?:string; publication?:string; verification?:string; moderation?:string;
  website?:string|null; summary?:string;
}={}){
  sql.prepare(`INSERT INTO companies(
    id,slug,name,legal_name,registration_number,domain,country,sector,summary,website,
    verification,ranking_eligible,created_at
  ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id,id,`${id} public`,`${id} legal`,`REG-${id}`,`${id}.test`,
    "CZ","Technology",overrides.summary??"Real approved profile.",
    overrides.website===undefined?`https://${id}.test`:overrides.website,
    overrides.companyVerification??"verified",overrides.rankingEligible??0,1,
  );
  sql.prepare(`INSERT INTO participants(
    id,type,slug,display_name,country,category,lifecycle_state,publication_state,
    verification_state,moderation_state,ranking_eligible,created_at,updated_at
  ) VALUES (?,'business',?,?,?,?,?,?,?,?,?,?,?)`).run(
    id,id,`${id} public`,"CZ","Technology",
    overrides.lifecycle??"active",overrides.publication??"published",
    overrides.verification??"verified",overrides.moderation??"clear",
    overrides.rankingEligible??0,1,1,
  );
  sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)")
    .run(id,id);
}

test("an approved published Business profile exists without ranking eligibility or payment",async()=>{
  const sql=migratedDatabase();
  try{
    insertBusiness(sql,"approved",{rankingEligible:0});
    const profile=await new PublicBusinessProfileService(adapter(sql)).read("approved");
    assert.ok(profile);
    assert.equal(profile.id,"approved");
    assert.equal(profile.website,"https://approved.test");
    assert.equal(profile.summary,"Real approved profile.");
    assert.equal(
      (sql.prepare("SELECT COUNT(*) AS n FROM payment_orders").get() as {n:number}).n,0,
      "public identity must not require a fabricated payment",
    );
  }finally{sql.close();}
});

test("pending, private, blocked, suspended or rejected Business identities stay private",async()=>{
  const cases=[
    ["company-pending",{companyVerification:"pending"}],
    ["private",{publication:"private"}],
    ["review",{publication:"review"}],
    ["participant-pending",{verification:"pending"}],
    ["blocked",{moderation:"blocked"}],
    ["moderation-review",{moderation:"review"}],
    ["suspended",{lifecycle:"suspended"}],
  ] as const;

  for(const [id,overrides] of cases){
    const sql=migratedDatabase();
    try{
      insertBusiness(sql,id,overrides);
      assert.equal(await new PublicBusinessProfileService(adapter(sql)).read(id),null,id);
    }finally{sql.close();}
  }
});

test("public profile returns only the company selected by its own public slug",async()=>{
  const sql=migratedDatabase();
  try{
    insertBusiness(sql,"alpha",{website:"https://alpha.example.test",summary:"Alpha"});
    insertBusiness(sql,"beta",{website:"https://beta.example.test",summary:"Beta"});
    const service=new PublicBusinessProfileService(adapter(sql));

    const alpha=await service.read("alpha");
    assert.equal(alpha?.summary,"Alpha");
    assert.equal(alpha?.website,"https://alpha.example.test");
    assert.ok(!JSON.stringify(alpha).includes("beta.example.test"));

    assert.equal(await service.read("does-not-exist"),null);
  }finally{sql.close();}
});

test("ranking eligibility is not a public-profile publication gate",async()=>{
  const sql=migratedDatabase();
  try{
    insertBusiness(sql,"unranked",{rankingEligible:0});
    insertBusiness(sql,"rank-eligible",{rankingEligible:1});
    const service=new PublicBusinessProfileService(adapter(sql));
    assert.ok(await service.read("unranked"));
    assert.ok(await service.read("rank-eligible"));
  }finally{sql.close();}
});
