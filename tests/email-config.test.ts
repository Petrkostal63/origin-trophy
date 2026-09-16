import test from "node:test";
import assert from "node:assert/strict";
import { companyEmail, readMailConfig, contactDestination, mailAppUrl, MailConfigurationError } from "../lib/email/config.ts";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

test("checked-in configuration is safe and company destinations match Workspace decision",()=>{
  const config=readMailConfig(parseEnv(readFileSync(new URL("../.env.example",import.meta.url),"utf8")));
  assert.equal(config.MAIL_ENABLED,"false");
  assert.equal(config.MARKETING_ENABLED,"false");
  assert.equal(config.MAIL_FROM,"notifications@mail.origintrophy.com");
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
test("email URLs use a trusted base and cannot be redirected by caller input",()=>{
  assert.equal(mailAppUrl({},"/join"),"https://origintrophy.com/join");
  assert.equal(mailAppUrl({APP_BASE_URL:"http://localhost:5173"},"/join"),"http://localhost:5173/join");
  for(const path of ["https://evil.test","//evil.test","/\\evil.test","/\n/evil.test"]){
    assert.throws(()=>mailAppUrl({},path),MailConfigurationError);
  }
});
