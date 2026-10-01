import test from "node:test";
import assert from "node:assert/strict";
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

test("every catalogue entry has a real renderable versioned template",()=>{
  const ids=Object.keys(MAIL_TEMPLATE_CATALOG) as MailTemplateId[];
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
    assert.ok(rendered.html.includes("<html lang=\"en\">"),id+"/html-lang");
    assert.ok(rendered.html.includes("ORIGIN TROPHY"),id+"/brand");
  }
});

test("reviewed translation coverage is template-specific and fails safely to English",()=>{
  assert.equal(resolveMailLocaleForTemplate("email_verification","cs-CZ"),"cs");
  assert.equal(resolveMailLocaleForTemplate("application_approved","cs"),"cs");

  // These canonical templates exist, but Czech wording has not been reviewed yet.
  assert.equal(resolveMailLocaleForTemplate("payment_confirmed","cs-CZ"),"en");
  assert.equal(resolveMailLocaleForTemplate("ranking_new_number_one","cs"),"en");

  // Unsupported site languages also fall back to canonical English.
  assert.equal(resolveMailLocaleForTemplate("email_verification","ja"),"en");
  assert.equal(resolveMailLocaleForTemplate("payment_refunded","ar"),"en");

  const paymentCs=renderMail("payment_confirmed","cs-CZ",FIXTURES.payment_confirmed);
  assert.equal(paymentCs.locale,"en");
  assert.match(paymentCs.html,/<html lang="en">/);
});

test("launch-critical mail is identified separately from engagement mail",()=>{
  for(const id of [
    "email_verification","account_verified_welcome","password_reset",
    "work_email_verification","application_changes_requested","application_approved",
    "application_rejected","payment_confirmed","payment_failed","payment_refunded",
  ] as MailTemplateId[])
    assert.equal(MAIL_TEMPLATE_CATALOG[id].localizationPriority,"launch_critical",id);

  for(const id of [
    "ranking_overtaken","ranking_entered_top_three","ranking_new_number_one",
    "ranking_left_top_three","newsletter_confirmation","newsletter_welcome",
  ] as MailTemplateId[])
    assert.equal(MAIL_TEMPLATE_CATALOG[id].localizationPriority,"fallback_ok",id);
});

test("marketing templates are structurally separate from mandatory service mail",()=>{
  for(const id of Object.keys(MAIL_TEMPLATE_CATALOG) as MailTemplateId[]){
    const spec=MAIL_TEMPLATE_CATALOG[id];
    if(id.startsWith("newsletter_"))assert.equal(spec.delivery,"marketing",id);
    else assert.equal(spec.delivery,"transactional",id);
  }

  const welcome=renderMail("newsletter_welcome","en",FIXTURES.newsletter_welcome);
  assert.match(welcome.text,/manage your email preferences or unsubscribe/i);
  assert.doesNotMatch(welcome.text,/service email about your Origin Trophy account/i);

  const security=renderMail("password_reset","en",FIXTURES.password_reset);
  assert.match(security.text,/service email about your Origin Trophy account/i);
  assert.doesNotMatch(security.text,/unsubscribe/i);
});
