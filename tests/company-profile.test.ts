import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { CompanyProfileService, cleanLink, readLinks, validateProfile, MAX_LINKS } from "../lib/business/profile.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

const NOW=1_800_000_000_000;
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
      async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};}};
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

/** An owner with a verified claim on a company, and a stranger. */
function seed(sql:DatabaseSync,verification="verified") {
  for(const [id,email] of [["owner","jan@kovarna.cz"],["stranger","x@other.cz"]])
    sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at) VALUES (?,?,?,?,?,?,?)")
      .run(id,"password",email,email,NOW,NOW,NOW);
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,website,verification,created_at)
    VALUES ('co','kovarna','Kovárna Novák','Kovárna Novák s.r.o.','26168685','kovarna.cz','CZ','Manufacturing','','https://kovarna.cz',?,?)`).run(verification,NOW);
  sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('co','owner','owner',?)").run(NOW);
  sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
    VALUES ('co','owner','kovarna.cz','jan@kovarna.cz',?,?)`).run(NOW,NOW);
}

test("links: https on the network's own host, never a look-alike",()=>{
  assert.deepEqual(cleanLink("linkedin","https://www.linkedin.com/company/kovarna"),{network:"linkedin",url:"https://www.linkedin.com/company/kovarna"});
  assert.equal(cleanLink("instagram","instagram.com/kovarna")?.url,"https://instagram.com/kovarna","a bare host gets https");
  for(const [network,url] of [["linkedin","https://linkedin.com.evil.example/x"],["linkedin","http://linkedin.com/company/x"],
    ["facebook","https://facebook.com/"],["x","javascript:alert(1)"],["website","https://user:pass@kovarna.cz"],
    ["youtube","https://youtube.com:8443/@x"],["myspace","https://myspace.com/x"],["website","https://10.0.0.1/"]] as const)
    assert.equal(cleanLink(network,url),null,`${network} ${url}`);
  assert.equal(cleanLink("website","https://kovarna.cz")?.url,"https://kovarna.cz/");
  assert.deepEqual(readLinks("not json"),[]);
});

test("validation: lengths, link count, invisible characters stripped",()=>{
  assert.equal(validateProfile({whyHere:"x".repeat(141)}).status,"rejected");
  assert.equal(validateProfile({about:"x".repeat(1501)}).status,"rejected");
  const many=Array.from({length:MAX_LINKS+1},(_,i)=>({network:"website",url:`https://a${i}.cz`}));
  assert.deepEqual(validateProfile({links:many}),{status:"rejected",reason:"too_many_links"});
  assert.deepEqual(validateProfile({links:[{network:"linkedin",url:"https://evil.example/x"}]}),{status:"rejected",reason:"invalid_link"});
  const ok=validateProfile({whyHere:"  Kovárna ‮od 1994  ",about:"A\r\n\r\n\r\nB",links:[{network:"website",url:""},{network:"website",url:"https://kovarna.cz"}]});
  assert.ok(ok.status==="ok");
  assert.equal(ok.profile.whyHere,"Kovárna od 1994");
  assert.equal(ok.profile.about,"A\n\nB");
  assert.equal(ok.profile.links.length,1,"empty rows are dropped");
});

test("a representative of a verified company saves; a stranger and an unverified company cannot",async()=>{
  const sql=migratedDatabase();seed(sql);const service=new CompanyProfileService(adapter(sql));
  const saved=await service.save("owner","co",{whyHere:"Rodinná kovárna od 1994.",about:"Kujeme.",links:[{network:"instagram",url:"https://instagram.com/kovarna"}]},NOW);
  assert.equal(saved.status,"saved");
  assert.deepEqual(await service.save("stranger","co",{whyHere:"Hacked"},NOW),{status:"rejected",reason:"forbidden"});
  const shown=await service.publicProfile("co");
  assert.equal(shown.whyHere,"Rodinná kovárna od 1994.");
  assert.equal(shown.links[0].network,"instagram");
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='company.profile_updated'").get() as {n:number}).n,1);
  const pending=migratedDatabase();seed(pending,"pending");
  assert.deepEqual(await new CompanyProfileService(adapter(pending)).save("owner","co",{whyHere:"Early"},NOW),{status:"rejected",reason:"not_verified"});
});

test("the write re-checks authority itself: a revoked membership writes nothing",async()=>{
  const sql=migratedDatabase();seed(sql);
  const db=adapter(sql);
  // Membership removed between the service's own check and the write.
  const racing:Database={prepare(query){
    if(query.includes("INSERT INTO company_profiles"))sql.prepare("DELETE FROM memberships").run();
    return db.prepare(query);
  },batch:db.batch};
  const result=await new CompanyProfileService(racing).save("owner","co",{whyHere:"Late"},NOW);
  assert.equal(result.status,"rejected");
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM company_profiles").get() as {n:number}).n,0);
});

test("the public profile carries the live entry number and date",async()=>{
  const sql=migratedDatabase();seed(sql);
  // The order behind the entry is not what this test is about.
  sql.exec("PRAGMA foreign_keys=OFF");
  sql.prepare(`INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten)
    VALUES ('co','preseason','live',7,?,'o1',1)`).run(NOW);
  const shown=await new CompanyProfileService(adapter(sql)).publicProfile("co");
  assert.deepEqual(shown.entry,{ordinal:7,confirmedAt:NOW,foundingTen:true});
});
