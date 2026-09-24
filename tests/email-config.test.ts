import test from "node:test";
import assert from "node:assert/strict";
import { companyEmail, readMailConfig, contactDestination, mailAppUrl, MailConfigurationError, PRODUCTION_MAIL_HOSTS } from "../lib/email/config.ts";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

test("checked-in configuration is safe and company destinations match Workspace decision",()=>{
  const config=readMailConfig(parseEnv(readFileSync(new URL("../.env.example",import.meta.url),"utf8")));
  assert.equal(config.MAIL_ENABLED,"false");
  assert.equal(config.MARKETING_ENABLED,"false");
  assert.equal(config.MAIL_FROM,"notifications@mail.origintrophy.com");
  // The one Workspace user that exists (Admin console, 2026-09-24). An earlier
  // plan named petr@, which was never created; the code follows the real box.
  assert.equal(companyEmail.primary,"office@origintrophy.com");
  for(const purpose of ["hello","support","billing","legal"] as const){
    assert.equal(contactDestination({},purpose),null);
    assert.equal(contactDestination({COMPANY_EMAIL_READY:"true"},purpose),`mailto:${purpose}@origintrophy.com`);
  }
});
test("invalid flags, cross-purpose senders, unsafe origins and unconfirmed mail fail closed",()=>{
  for(const bad of [
    {MAIL_ENABLED:"yes"}, {MAIL_ENABLED:"true"}, {MAIL_FROM:"office@origintrophy.com"},
    {MAIL_FROM:"newsletter@news.origintrophy.com"}, {MAIL_FROM_NAME:"Origin\r\nBcc: secret"},
    {MAIL_REPLY_TO:"attacker@example.com"}, {MARKETING_ENABLED:"true"},
    {MARKETING_FROM:"notifications@mail.origintrophy.com"},
    {APP_BASE_URL:"https://origintrophy.com.evil.test",APP_ENV:"production"},
    {APP_BASE_URL:"https://origintrophy.com:8443",APP_ENV:"production"},
    {APP_BASE_URL:"https://user:password@origintrophy.com"},
    {APP_BASE_URL:"https://origintrophy.com/path"},
    {APP_BASE_URL:"http://origintrophy.com"},
    {MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",APP_ENV:"production",RESEND_API_KEY:"secret"},
  ]) assert.throws(()=>readMailConfig(bad),error=>error instanceof MailConfigurationError&&!error.message.includes("secret"));
});
test("production mail links may point only at the public domain or the founder preview",()=>{
  assert.deepEqual([...PRODUCTION_MAIL_HOSTS],["origintrophy.com","www.origintrophy.com","origin-trophy.petrko63.workers.dev"]);
  for(const origin of ["https://origintrophy.com","https://www.origintrophy.com","https://origin-trophy.petrko63.workers.dev"])
    assert.equal(mailAppUrl({APP_ENV:"production",APP_BASE_URL:origin},"/verify-email"),`${origin}/verify-email`);
  for(const origin of ["https://origin-trophy.someone-else.workers.dev","https://other.petrko63.workers.dev",
    "https://origin-trophy.petrko63.workers.dev:8443","http://origin-trophy.petrko63.workers.dev",
    "https://petrko63.workers.dev","https://origin-trophy.petrko63.workers.dev.evil.test"])
    assert.throws(()=>readMailConfig({APP_ENV:"production",APP_BASE_URL:origin}),MailConfigurationError,origin);
});
test("email URLs use a trusted base and cannot be redirected by caller input",()=>{
  assert.equal(mailAppUrl({},"/join"),"https://origintrophy.com/join");
  assert.equal(mailAppUrl({APP_BASE_URL:"http://localhost:5173"},"/join"),"http://localhost:5173/join");
  for(const path of ["https://evil.test","//evil.test","/\\evil.test","/\n/evil.test"]){
    assert.throws(()=>mailAppUrl({},path),MailConfigurationError);
  }
});
