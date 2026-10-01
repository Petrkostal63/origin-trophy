import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import {
  MAIL_TEMPLATE_CATALOG, type MailTemplateId,
} from "../lib/email/template-catalog.ts";
import {
  MAIL_TEMPLATE_VERSIONS, renderMail, resolveMailLocaleForTemplate,
  type MailTemplateData,
} from "../lib/email/templates.ts";

const LINK="https://origintrophy.com/account";
const EXPIRES=Date.UTC(2026,9,1,12,0);
const company={companyName:"Acme Works",link:LINK};
const payment={...company,amount:"€50.00"};
const ranking={...company,position:2};

const FIXTURES:MailTemplateData={
  email_verification:{link:LINK,expiresAt:EXPIRES},
  account_verified_welcome:{link:LINK},
  password_reset:{link:LINK,expiresAt:EXPIRES},
  security_password_changed:{changedAt:EXPIRES,resetLink:LINK},
  work_email_verification:{link:LINK,expiresAt:EXPIRES},
  work_email_verified:company,
  application_received:company,
  application_changes_requested:{...company,notes:"Please correct the registered name."},
  application_approved:company,
  application_rejected:company,
  brand_asset_approved:company,
  brand_asset_rejected:{...company,notes:"Please upload a clearer logo."},
  payment_confirmed:payment,
  payment_failed:payment,
  payment_refunded:payment,
  support_topup_confirmed:payment,
  ranking_overtaken:ranking,
  ranking_entered_top_three:ranking,
  ranking_new_number_one:{...ranking,position:1},
  ranking_left_top_three:{...ranking,position:4},
  support_request_received:{reference:"OT-2026-0001",link:LINK},
  newsletter_confirmation:{link:LINK,expiresAt:EXPIRES},
  newsletter_welcome:{preferencesLink:LINK},
};

const ids=Object.keys(MAIL_TEMPLATE_CATALOG) as MailTemplateId[];

test("every catalogue entry has a real renderable versioned template",()=>{
  assert.equal(ids.length,23);
  assert.deepEqual(Object.keys(FIXTURES).sort(),[...ids].sort());
  assert.deepEqual(Object.keys(MAIL_TEMPLATE_VERSIONS).sort(),[...ids].sort());

  for(const id of ids){
    const rendered=renderMail(id,"en",FIXTURES[id] as never);
    assert.equal(rendered.templateId,id);
    assert.equal(rendered.templateVersion,MAIL_TEMPLATE_CATALOG[id].version);
    assert.equal(rendered.locale,"en");
    assert.ok(rendered.subject.trim().length>0,id+"/subject");
    assert.ok(rendered.text.includes("Origin Trophy"),id+"/text");
    assert.ok(rendered.html.includes('<html lang="en">'),id+"/html-lang");
    assert.ok(rendered.html.includes("ORIGIN TROPHY"),id+"/brand");
  }
});

test("launch-critical coverage equals the full 20-locale product set",()=>{
  const expected=locales.map(([code])=>code).sort();
  let count=0;
  for(const id of ids){
    const spec=MAIL_TEMPLATE_CATALOG[id];
    if(spec.localizationPriority!=="launch_critical")continue;
    count++;
    assert.deepEqual([...spec.reviewedLocales].sort(),expected,id);
    for(const [locale] of locales)
      assert.equal(resolveMailLocaleForTemplate(id,locale),locale,id+"/"+locale);
  }
  assert.equal(count,16);
});

test("engagement and marketing templates support Czech with whole English fallback elsewhere",()=>{
  const fallback=ids.filter(id=>MAIL_TEMPLATE_CATALOG[id].localizationPriority==="fallback_ok");
  assert.equal(fallback.length,7);

  for(const id of fallback){
    assert.deepEqual(MAIL_TEMPLATE_CATALOG[id].reviewedLocales,["en","cs"],id);
    assert.equal(resolveMailLocaleForTemplate(id,"cs-CZ"),"cs",id);
    for(const requested of locales.map(([code])=>code).filter(code=>code!=="en"&&code!=="cs")){
      assert.equal(resolveMailLocaleForTemplate(id,requested),"en",id+"/"+requested);
      assert.deepEqual(renderMail(id,requested,FIXTURES[id] as never),renderMail(id,"en",FIXTURES[id] as never),id+"/"+requested);
    }
  }
});

test("launch-critical mail is action/security/money mail rather than ranking engagement mail",()=>{
  for(const id of [
    "email_verification","account_verified_welcome","password_reset","security_password_changed",
    "work_email_verification","work_email_verified",
    "application_received","application_changes_requested","application_approved","application_rejected",
    "brand_asset_approved","brand_asset_rejected",
    "payment_confirmed","payment_failed","payment_refunded","support_topup_confirmed",
  ] as MailTemplateId[])
    assert.equal(MAIL_TEMPLATE_CATALOG[id].localizationPriority,"launch_critical",id);

  for(const id of [
    "ranking_overtaken","ranking_entered_top_three","ranking_new_number_one",
    "ranking_left_top_three","support_request_received",
    "newsletter_confirmation","newsletter_welcome",
  ] as MailTemplateId[])
    assert.equal(MAIL_TEMPLATE_CATALOG[id].localizationPriority,"fallback_ok",id);
});

test("marketing templates remain structurally separate from mandatory service mail",()=>{
  for(const id of ids){
    const spec=MAIL_TEMPLATE_CATALOG[id];
    if(id.startsWith("newsletter_"))assert.equal(spec.delivery,"marketing",id);
    else assert.equal(spec.delivery,"transactional",id);
  }

  const welcome=renderMail("newsletter_welcome","en",FIXTURES.newsletter_welcome);
  assert.match(welcome.text,/manage your email preferences or unsubscribe/i);
  assert.doesNotMatch(welcome.text,/service email about your Origin Trophy account/i);

  const security=renderMail("password_reset","de",FIXTURES.password_reset);
  assert.equal(security.locale,"de");
  assert.doesNotMatch(security.text,/unsubscribe/i);
});
