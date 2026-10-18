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
  assert.deepEqual(cleanLink("linkedin","https://www.linkedin.com/company/kovarna","kovarna.cz"),{network:"linkedin",url:"https://www.linkedin.com/company/kovarna"});
  assert.equal(cleanLink("instagram","instagram.com/kovarna","kovarna.cz")?.url,"https://instagram.com/kovarna","a bare host gets https");
  for(const [network,url] of [["linkedin","https://linkedin.com.evil.example/x"],["linkedin","http://linkedin.com/company/x"],
    ["facebook","https://facebook.com/"],["x","javascript:alert(1)"],["website","https://user:pass@kovarna.cz"],
    ["youtube","https://youtube.com:8443/@x"],["myspace","https://myspace.com/x"],["website","https://10.0.0.1/"]] as const)
    assert.equal(cleanLink(network,url,"kovarna.cz"),null,`${network} ${url}`);
  assert.equal(cleanLink("website","https://kovarna.cz","kovarna.cz")?.url,"https://kovarna.cz/");
  assert.deepEqual(readLinks("not json","kovarna.cz"),[]);
  // The website must be the company's own domain; no punycode; no redirectors (review of #152).
  assert.equal(cleanLink("website","https://accounts-google.com.login.example/x","kovarna.cz"),null);
  assert.equal(cleanLink("website","https://shop.kovarna.cz/","kovarna.cz")?.url,"https://shop.kovarna.cz/");
  assert.equal(cleanLink("instagram","https://instagram.com/xn--pple-43d","kovarna.cz")?.network,"instagram","a path may look like anything");
  assert.equal(cleanLink("website","https://xn--kovrna-wta.cz/","xn--kovrna-wta.cz"),null,"punycode hosts are refused");
  assert.equal(cleanLink("facebook","https://l.facebook.com/l.php?u=https%3A%2F%2Fevil.example","kovarna.cz"),null);
  assert.equal(cleanLink("youtube","https://www.youtube.com/redirect?q=https://evil.example","kovarna.cz"),null);
});

test("validation: lengths, link count, invisible characters stripped",()=>{
  assert.equal(validateProfile({whyHere:"x".repeat(141)},"kovarna.cz").status,"rejected");
  assert.equal(validateProfile({about:"x".repeat(1501)},"kovarna.cz").status,"rejected");
  const many=Array.from({length:MAX_LINKS+1},(_,i)=>({network:"website",url:`https://a${i}.cz`}));
  assert.deepEqual(validateProfile({links:many},"kovarna.cz"),{status:"rejected",reason:"too_many_links"});
  assert.deepEqual(validateProfile({links:[{network:"linkedin",url:"https://evil.example/x"}]},"kovarna.cz"),{status:"rejected",reason:"invalid_link"});
  const ok=validateProfile({whyHere:"  Kovárna ‮od 1994﻿  ",about:"A\r\n\r\n\r\nB",links:[{network:"website",url:""},{network:"website",url:"https://kovarna.cz"}]},"kovarna.cz");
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

test("a reviewer hides a profile and brings it back; the company cannot unhide it; strangers cannot hide",async()=>{
  const sql=migratedDatabase();seed(sql);
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at) VALUES ('rev','password','r@ot.test','r@ot.test',?,?,?)").run(NOW,NOW,NOW);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('rev','reviewer',?)").run(NOW);
  const service=new CompanyProfileService(adapter(sql));
  await service.save("owner","co",{whyHere:"Nejlepší kvalita na světě!"},NOW);
  assert.deepEqual(await service.setHidden("stranger","co",true,"spam text",NOW),{status:"rejected",reason:"forbidden"});
  assert.deepEqual(await service.setHidden("rev","co",true,"x",NOW),{status:"rejected",reason:"reason_required"});
  assert.deepEqual(await service.setHidden("rev","co",true,"Quality claim on a sponsored board",NOW+1),{status:"done"});
  const hidden=await service.publicProfile("co");
  assert.equal(hidden.hidden,true);assert.equal(hidden.whyHere,"");assert.deepEqual(hidden.links,[]);
  await service.save("owner","co",{whyHere:"Changed"},NOW+2);
  assert.equal((await service.publicProfile("co")).whyHere,"","the company's save does not unhide it");
  assert.deepEqual(await service.setHidden("rev","co",false,"",NOW+3),{status:"done"});
  assert.equal((await service.publicProfile("co")).whyHere,"Changed");
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action IN ('company.profile_hidden','company.profile_restored')").get() as {n:number}).n,2);
});

test("a viewer-role member cannot save",async()=>{
  const sql=migratedDatabase();seed(sql);
  sql.prepare("UPDATE memberships SET role='viewer'").run();
  assert.deepEqual(await new CompanyProfileService(adapter(sql)).save("owner","co",{whyHere:"No"},NOW),{status:"rejected",reason:"forbidden"});
});

test("the public basis: a person's review, the register, or only the domain - unknown is the weakest",async()=>{
  const sql=migratedDatabase();seed(sql);
  const service=new CompanyProfileService(adapter(sql));
  assert.equal((await service.publicProfile("co")).basis,"domain","no recorded approval is never shown as more");
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,revision,updated_at)
    VALUES ('app','co','owner','accepted',?,'v1',2,?)`).run(NOW,NOW);
  const accept=(id:string,actor:string|null,details:object,at:number)=>sql.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
    VALUES (?,?,'application.transition','app',?,?)`).run(id,actor,JSON.stringify({from:"submitted",to:"accepted",...details}),at);
  accept("e1",null,{auto:true},NOW);
  assert.equal((await service.publicProfile("co")).basis,"domain");
  accept("e2",null,{auto:true,basis:"register"},NOW+1);
  assert.equal((await service.publicProfile("co")).basis,"register");
  accept("e3",null,{auto:true,basis:"anything-else"},NOW+2);
  assert.equal((await service.publicProfile("co")).basis,"domain","an unrecognised basis is the weakest");
  accept("e4","stranger",{notes:"Checked by hand"},NOW+3);
  assert.equal((await service.publicProfile("co")).basis,"review","the latest approval decides");
  accept("e5",null,{auto:true,basis:"domain"},NOW+4);
  assert.equal((await service.publicProfile("co")).basis,"domain","also when a later automatic approval follows a person's");
});

test("each basis has its own words, and only a person's review is a plain verified company",async()=>{
  const {profileCopy}=await import("../lib/i18n/profile-copy.ts");
  for(const locale of ["cs","en"] as const) {
    const copy=profileCopy(locale);
    assert.ok(copy.domainVerified&&copy.domainVerifiedNote&&copy.registerVerified&&copy.registerVerifiedNote,locale);
    assert.notEqual(copy.domainVerified,copy.registerVerified);
  }
  assert.match(profileCopy("cs").registerVerified,/ARES/,"ARES, not the commercial register: it lists sole traders too");
  const page=readFileSync("app/companies/[slug]/page.tsx","utf8");
  assert.ok(page.includes("pcopy.domainVerifiedNote")&&page.includes("pcopy.registerVerifiedNote"));
});
