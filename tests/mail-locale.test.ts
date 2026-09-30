import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { BusinessOnboardingService } from "../lib/business/onboarding.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import type { SecretProtector, SealedValue } from "../lib/auth/secret-protector.ts";

const PASSWORD="correct horse battery staple";
const EMAIL="founder@example.test";

const protector:SecretProtector={
  async seal(plaintext:string):Promise<SealedValue>{
    return {version:"test",keyId:"test",nonce:"nonce",ciphertext:btoa(plaintext)};
  },
  async open(value:SealedValue):Promise<string|null>{
    try{return atob(value.ciphertext);}catch{return null;}
  },
};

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
      bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; },
    };
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {
      const results=[];
      for(const statement of statements)results.push(await statement.all<T>());
      sql.exec("COMMIT");
      return results;
    } catch(error) {
      sql.exec("ROLLBACK");
      throw error;
    }
  }};
}

test("account locale is constrained to the supported catalogue and defaults safely",async()=>{
  const sql=migratedDatabase();
  try{
    const accounts=new AccountService(adapter(sql),MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD,locale:"ja"},1_000,"account-1");
    assert.equal(sql.prepare("SELECT preferred_locale AS locale FROM accounts WHERE id='account-1'").get()?.locale,"ja");

    await accounts.signUp({email:"second@example.test",password:PASSWORD},1_100,"account-2");
    assert.equal(sql.prepare("SELECT preferred_locale AS locale FROM accounts WHERE id='account-2'").get()?.locale,"en");

    assert.throws(()=>sql.prepare("UPDATE accounts SET preferred_locale='xx' WHERE id='account-1'").run(),
      /CHECK constraint/i);
  }finally{sql.close();}
});

test("email-verification outbox snapshots locale and a later preference change cannot mutate it",async()=>{
  const sql=migratedDatabase();
  try{
    const db=adapter(sql);
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD,locale:"de"},1_000,"account-1");

    const scheduled:unknown[]=[];
    await accounts.requestEmailVerification("account-1",2_000,{schedule:async intent=>{scheduled.push(intent);}});
    assert.equal(scheduled.length,1);
    await accounts.prepareEmailVerificationFulfilment(scheduled[0] as never,2_000,protector);

    assert.equal(sql.prepare("SELECT locale FROM auth_mail_outbox WHERE account_id='account-1'").get()?.locale,"de");

    assert.deepEqual(await accounts.updatePreferredLocale("account-1","fr"),
      {status:"updated",locale:"fr"});
    assert.equal(sql.prepare("SELECT preferred_locale AS locale FROM accounts WHERE id='account-1'").get()?.locale,"fr");
    assert.equal(sql.prepare("SELECT locale FROM auth_mail_outbox WHERE account_id='account-1'").get()?.locale,"de",
      "a queued retry must keep the exact locale it was created with");
  }finally{sql.close();}
});

test("work-email verification snapshots the account locale too",async()=>{
  const sql=migratedDatabase();
  try{
    const db=adapter(sql);
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD,locale:"ko"},1_000,"account-1");
    sql.prepare("UPDATE accounts SET email_verified_at=1100 WHERE id='account-1'").run();

    const onboarding=new BusinessOnboardingService(db);
    const saved=await onboarding.save("account-1",{
      legalName:"Acme Ltd",registrationNumber:"123",displayName:"Acme",domain:"acme.test",
      workEmail:"owner@acme.test",country:"CZ",sector:"Technology",website:"https://acme.test",
      summary:"",attested:true,
    },null,1_200);
    assert.equal(saved.status,"saved");

    const scheduled:unknown[]=[];
    const requested=await onboarding.requestWorkEmailVerification("account-1",1_300,
      {schedule:async intent=>{scheduled.push(intent);}});
    assert.equal(requested.status,"verification_sent");
    await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0] as never,1_300,protector);

    assert.equal(sql.prepare("SELECT locale FROM auth_mail_outbox WHERE purpose='work_email_verification'").get()?.locale,"ko");
  }finally{sql.close();}
});
