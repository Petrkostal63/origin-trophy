import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAIL_TEMPLATE_VERSIONS, escapeHtml, renderMail, resolveMailLocale,
  type MailTemplateData, type MailTemplateId,
} from "../lib/email/templates.ts";
import { locales } from "../lib/i18n/locales.ts";

const NOW=Date.UTC(2026,8,24,8,0);
const LINK="https://origin-trophy.petrko63.workers.dev/verify-email?token=abc.def";
const HOSTILE="<script>alert(1)</script> & \"Co\" 'Ltd'";

const samples:{[K in MailTemplateId]:MailTemplateData[K]}={
  email_verification:{link:LINK,expiresAt:NOW+24*3_600_000},
  password_reset:{link:LINK,expiresAt:NOW+3_600_000},
  work_email_verification:{link:LINK,expiresAt:NOW+48*3_600_000},
  security_password_changed:{changedAt:NOW,resetLink:"https://origintrophy.com/forgot-password"},
  account_welcome:{link:"https://origintrophy.com/account"},
  application_received:{companyName:HOSTILE,link:LINK},
  application_changes_requested:{companyName:HOSTILE,notes:"Line one <b>bold</b>\nLine two & more",link:LINK},
  application_approved:{companyName:HOSTILE,link:LINK},
  application_rejected:{companyName:HOSTILE,link:LINK},
};

const ids=Object.keys(MAIL_TEMPLATE_VERSIONS) as MailTemplateId[];
const render=<K extends MailTemplateId>(id:K,locale:string)=>renderMail(id,locale,samples[id]);

test("every transactional template renders in all 20 supported locales",()=>{
  assert.equal(locales.length,20);
  assert.deepEqual(ids.sort(),Object.keys(samples).sort());
  for(const id of ids)
    for(const [locale] of locales) {
      const mail=render(id,locale);
      assert.equal(mail.templateId,id);
      assert.equal(mail.templateVersion,MAIL_TEMPLATE_VERSIONS[id]);
      assert.equal(mail.locale,locale);
      assert.ok(mail.subject.length>0&&mail.subject.length<=180,`${id}/${locale} subject`);
      assert.doesNotMatch(mail.subject,/[\r\n]/);
      assert.match(mail.html,new RegExp(`^<!doctype html>\\n<html lang="${locale}" dir="${locale==="ar"?"rtl":"ltr"}">`));
      assert.ok(mail.text.length<=40_000&&mail.html.length<=80_000,`${id}/${locale} size`);
      assert.match(mail.text,/--\nOrigin Trophy\n/);
    }
});

test("every supplied value is escaped and links are written out in both parts",()=>{
  for(const id of ids)
    for(const [locale] of locales) {
      const mail=render(id,locale);
      assert.doesNotMatch(mail.html,/<script|<b>/,`${id}/${locale}`);
      const href=id==="security_password_changed"?"https://origintrophy.com/forgot-password":
        id==="account_welcome"?"https://origintrophy.com/account":LINK;
      assert.ok(mail.text.includes(href),`${id}/${locale} text link`);
      assert.equal(mail.html.split(`href="${escapeHtml(href)}"`).length-1,2,
        `${id}/${locale}: button and written-out link`);
    }

  const changes=render("application_changes_requested","en");
  assert.ok(changes.html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Co&quot; &#39;Ltd&#39;"));
  assert.ok(changes.html.includes("Line one &lt;b&gt;bold&lt;/b&gt;<br>Line two &amp; more"));
  assert.ok(changes.text.includes("> Line one <b>bold</b>\n> Line two & more"));

  const flat=renderMail("application_received","en",
    {companyName:"Acme\r\nBcc: x@example.org",link:LINK});
  assert.doesNotMatch(flat.subject,/[\r\n]/);
  assert.ok(flat.subject.includes("Acme Bcc: x@example.org"));
});

test("only absolute http(s) links are rendered",()=>{
  for(const link of ["javascript:alert(1)","data:text/html,hi","/relative","mailto:a@example.org"])
    assert.throws(()=>renderMail("email_verification","en",{link,expiresAt:NOW+60_000}));
});

test("nothing external is loaded by any locale or template",()=>{
  for(const id of ids)
    for(const [locale] of locales) {
      const {html}=render(id,locale);
      assert.doesNotMatch(html,/<img|<script|<link|<iframe|src=|url\(/i,`${id}/${locale}`);
    }
});

test("link expiry is an absolute localized moment, never a countdown",()=>{
  assert.match(render("email_verification","en").text,/September 25, 2026.*8:00.*UTC/);
  assert.match(render("email_verification","cs").text,/25\. září 2026.*8:00.*UTC/);
  assert.match(render("password_reset","ja").text,/2026.*9.*24.*9:00.*UTC/);
  assert.match(render("work_email_verification","ar").text,/2026.*UTC/);
  for(const id of ["email_verification","password_reset","work_email_verification"] as const)
    for(const [locale] of locales)
      assert.doesNotMatch(render(id,locale).text,/\b(?:in|za) \d+ (?:hours?|minutes?|hodin[ay]?|minut[ay]?)\b/i,
        `${id}/${locale}`);
});

test("mail copy stays calm and service-oriented",()=>{
  for(const id of ids)
    for(const [locale] of locales) {
      const {subject,text}=render(id,locale);
      assert.doesNotMatch(subject+text,/!/,`${id}/${locale}`);
    }
});

test("all supported locale tags resolve, regional tags use their base language, unknown tags fall back to English",()=>{
  for(const [locale] of locales) {
    assert.equal(resolveMailLocale(locale),locale);
    assert.equal(resolveMailLocale(locale.toUpperCase()),locale);
  }
  assert.equal(resolveMailLocale("cs-CZ"),"cs");
  assert.equal(resolveMailLocale("pt-BR"),"pt");
  assert.equal(resolveMailLocale("zh-CN"),"zh");
  assert.equal(resolveMailLocale("en-GB"),"en");
  for(const value of ["csb","xx","",null,undefined])
    assert.equal(resolveMailLocale(value),"en",String(value));
});
