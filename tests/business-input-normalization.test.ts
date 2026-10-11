import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { BusinessOnboardingService, businessDraftFieldSchemas } from "../lib/business/onboarding.ts";
import {
  confirmedClaimEdited, normalizeDomainInput, normalizeWebsiteInput, normalizeWorkEmailInput,
} from "../lib/business/input-normalization.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The tidying of the company domain and website fields, and the rule that a
 * confirmed claim which has been edited is not submittable until it is
 * confirmed again.
 *
 * Pure functions first (they run in the browser as well), then the SAME
 * behaviour through the server's schemas and `BusinessOnboardingService.save`,
 * because the server is the authority and must give the same answer whether or
 * not the client tidied the value first.
 */

test("the domain field is reduced to a bare lowercase domain",()=>{
  for(const [typed,expected] of [
    ["example.com","example.com"],
    ["  Example.COM  ","example.com"],
    ["https://example.com","example.com"],
    ["HTTP://www.Example.com/","example.com"],
    ["https://www.example.com/about/us?x=1#top","example.com"],
    ["www.example.com","example.com"],
    ["//www.example.com/path","example.com"],
    ["example.com:8080/path","example.com"],
    ["example.com.","example.com"],
    ["https://user:secret@www.example.com/","example.com"],
    ["info@example.com","example.com"],
    ["sub.example.co.uk/shop","sub.example.co.uk"],
    ["https://example.com\\evil.test","example.com"],
  ]) assert.equal(normalizeDomainInput(typed),expected,typed);
  assert.equal(normalizeDomainInput(""),"");
  assert.equal(normalizeDomainInput("   "),"");
});

test("tidying the domain only strips: it never makes an invalid value valid",()=>{
  const strict=businessDraftFieldSchemas.domain;
  for(const bad of ["not a domain","localhost","exa mple.com","-bad-.com","a..b.com","https://","http://x"])
    assert.equal(strict.safeParse(bad).success,false,bad);
  for(const good of ["https://WWW.Example.com/about","example.com","www.example.com"]) {
    const parsed=strict.safeParse(good);
    assert.equal(parsed.success,true,good);
    assert.equal(parsed.success&&parsed.data,"example.com",good);
  }
});

test("the website field gets https:// when no scheme was typed",()=>{
  for(const [typed,expected] of [
    ["example.com","https://example.com"],
    ["www.example.com","https://www.example.com"],
    ["  www.example.com/about  ","https://www.example.com/about"],
    ["https://www.example.com","https://www.example.com"],
    ["http://example.com","http://example.com"],
    ["HTTPS://Example.com","HTTPS://Example.com"],
    ["//example.com","https://example.com"],
    ["example.com:8080/x","https://example.com:8080/x"],
    ["mailto:a@example.com","mailto:a@example.com"],
    ["","" ],
    ["   ",""],
  ]) assert.equal(normalizeWebsiteInput(typed),expected,JSON.stringify(typed));
});

test("the website schema stays strict after tidying",()=>{
  const strict=businessDraftFieldSchemas.website;
  for(const ok of ["example.com","www.example.com/about","https://www.example.com","http://example.com"])
    assert.equal(strict.safeParse(ok).success,true,ok);
  assert.equal(strict.parse("example.com/about"),"https://example.com/about");
  for(const bad of ["ftp://example.com","javascript:alert(1)","mailto:a@example.com","not a url","acme",
    "https://nodot","https://"+"a".repeat(200)+".com"])
    assert.equal(strict.safeParse(bad).success,false,bad);
});

test("the work email is trimmed and lowercased exactly as the server does",()=>{
  assert.equal(normalizeWorkEmailInput("  Petr@Example.COM "),"petr@example.com");
});

test("an edited confirmed detail is detected after normalising, and only when confirmed",()=>{
  const saved={domain:"example.com",workEmail:"petr@example.com"};
  const same={domain:"https://WWW.Example.com/",workEmail:" Petr@Example.com "};
  assert.equal(confirmedClaimEdited("verified",saved,same),false,"retyping the same details is not an edit");
  assert.equal(confirmedClaimEdited("verified",saved,{...same,domain:"other.com"}),true);
  assert.equal(confirmedClaimEdited("verified",saved,{...same,workEmail:"ann@example.com"}),true);
  assert.equal(confirmedClaimEdited("verified",saved,{domain:"",workEmail:""}),true,"clearing is an edit");
  for(const state of ["unverified","pending","manual_review"])
    assert.equal(confirmedClaimEdited(state,saved,{domain:"other.com",workEmail:"x@other.com"}),false,state);
  assert.equal(confirmedClaimEdited("verified",null,same),false);
});

/* ------------------------------------------------------------------ */
/* Through the server: the same answer whatever the client did         */
/* ------------------------------------------------------------------ */

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(name=>name.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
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
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}
async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  await new AccountService(db,MINIMUM_ITERATIONS).signUp(
    {email:"founder@personal.test",password:"correct horse battery staple"},1_000,"account-1");
  return {sql,onboarding:new BusinessOnboardingService(db)};
}
const claimRow=(sql:DatabaseSync)=>sql.prepare(
  `SELECT domain,work_email AS workEmail,work_email_state AS state,website,revision
   FROM business_application_drafts WHERE account_id='account-1'`).get() as
  {domain:string|null;workEmail:string|null;state:string;website:string|null;revision:number};

test("the server stores the tidied domain and website whatever the client sent",async()=>{
  const {sql,onboarding}=await setup();
  try {
    const saved=await onboarding.save("account-1",{
      domain:"https://WWW.Acme-Works.test/about?utm=1",website:"acme-works.test/team",
      workEmail:"Petr@Acme-Works.test"},null,2_000);
    assert.equal(saved.status,"saved");
    const row=claimRow(sql);
    assert.equal(row.domain,"acme-works.test");
    assert.equal(row.website,"https://acme-works.test/team");
    assert.equal(row.workEmail,"petr@acme-works.test");
  } finally {sql.close();}
});

test("retyping the same domain in a different shape does not reset a started claim",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",
      {domain:"acme-works.test",workEmail:"petr@acme-works.test"},null,2_000)).status,"saved");
    const generation=()=>(sql.prepare(
      "SELECT claim_generation_id AS id FROM business_application_drafts WHERE account_id='account-1'")
      .get() as {id:string}).id;
    const before=generation();

    // The same domain, typed as a pasted address: the claim identity is unchanged,
    // so the claim generation (and with it any proof) is left alone.
    const again=await onboarding.save("account-1",
      {domain:"https://www.acme-works.test/",workEmail:" Petr@Acme-Works.test",
        legalName:"Acme Works s.r.o."},1,2_200);
    assert.equal(again.status,"saved");
    assert.equal(generation(),before,"an unchanged claim keeps its generation");

    // A genuinely different claim rolls the generation and resets the proof.
    const moved=await onboarding.save("account-1",{domain:"",workEmail:""},2,2_300);
    assert.equal(moved.status,"saved");
    assert.notEqual(generation(),before);
    assert.equal(claimRow(sql).state,"unverified");
  } finally {sql.close();}
});

test("the server refuses what stays invalid after tidying, and names the field",async()=>{
  const {sql,onboarding}=await setup();
  try {
    for(const [field,value] of [["domain","https://"],["domain","not a domain"],
      ["website","ftp://acme-works.test"],["website","javascript:alert(1)"]] as const)
      assert.deepEqual(await onboarding.save("account-1",{[field]:value},null,2_000),
        {status:"rejected",reason:"invalid_field",field},`${field}: ${value}`);
  } finally {sql.close();}
});
