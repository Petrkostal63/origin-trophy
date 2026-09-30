import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAIL_TEMPLATE_VERSIONS, escapeHtml, renderMail, resolveMailLocale, type MailTemplateData, type MailTemplateId,
} from "../lib/email/templates.ts";
import { locales } from "../lib/i18n/locales.ts";

/**
 * The transactional templates (P0.4). What is pinned: every template renders in
 * both languages, as HTML and as plain text, under its version; every value a
 * user or reviewer supplied is escaped; links are only ever absolute http(s);
 * nothing external is loaded; and the copy stays calm - no exclamation marks,
 * Czech in "ty".
 */
const NOW=Date.UTC(2026,8,24,8,0);
const LINK="https://origin-trophy.petrko63.workers.dev/verify-email?token=abc.def";
const HOSTILE="<script>alert(1)</script> & \"Co\" 'Ltd'";

const samples:{[K in MailTemplateId]:MailTemplateData[K]}={
  email_verification:{link:LINK,expiresAt:NOW+24*3_600_000},
  password_reset:{link:LINK,expiresAt:NOW+3_600_000},
  work_email_verification:{link:LINK,expiresAt:NOW+48*3_600_000},
  security_password_changed:{changedAt:NOW,resetLink:"https://origintrophy.com/forgot-password"},
  application_received:{companyName:HOSTILE,link:LINK},
  application_changes_requested:{companyName:HOSTILE,notes:"Line one <b>bold</b>\nLine two & more",link:LINK},
  application_approved:{companyName:HOSTILE,link:LINK},
  application_rejected:{companyName:HOSTILE,link:LINK},
  account_welcome:{link:"https://origintrophy.com/account"},
};
const ids=Object.keys(MAIL_TEMPLATE_VERSIONS) as MailTemplateId[];
const render=<K extends MailTemplateId>(id:K,locale:string)=>renderMail(id,locale,samples[id]);

test("every template renders in all 20 supported locales, as HTML and text, under its version",()=>{
  assert.deepEqual(ids.sort(),Object.keys(samples).sort());
  assert.equal(locales.length,20);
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
      const footer=mail.text.trimEnd().split("\n").at(-1)!;
      assert.ok(mail.html.includes(escapeHtml(footer)),`${id}/${locale}: same localized footer in HTML and text`);
    }
});

test("every supplied value is escaped, and links are written out in both parts",()=>{
  for(const id of ids)
    for(const [locale] of locales) {
      const mail=render(id,locale);
      assert.doesNotMatch(mail.html,/<script|<b>/,`${id}/${locale}`);
      const href=id==="security_password_changed"?"https://origintrophy.com/forgot-password":id==="account_welcome"?"https://origintrophy.com/account":LINK;
      assert.ok(mail.text.includes(href),`${id}/${locale} text link`);
      assert.equal(mail.html.split(`href="${escapeHtml(href)}"`).length-1,2,`${id}/${locale}: button and written-out link`);
    }
  const changes=render("application_changes_requested","en");
  assert.ok(changes.html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Co&quot; &#39;Ltd&#39;"));
  assert.ok(changes.html.includes("Line one &lt;b&gt;bold&lt;/b&gt;<br>Line two &amp; more"));
  assert.ok(changes.text.includes("> Line one <b>bold</b>\n> Line two & more"),"plain text quotes the notes as written");
  // A name with line breaks cannot break the subject header.
  const flat=renderMail("application_received","en",{companyName:"Acme\r\nBcc: x@example.org",link:LINK});
  assert.equal(flat.subject,"We have your application: Acme Bcc: x@example.org");
});

test("only absolute http(s) links are rendered",()=>{
  for(const link of ["javascript:alert(1)","data:text/html,hi","/relative","mailto:a@example.org"])
    assert.throws(()=>renderMail("email_verification","en",{link,expiresAt:NOW+60_000}));
});

test("nothing is loaded from anywhere: no images, scripts, stylesheets or tracking",()=>{
  for(const id of ids)
    for(const [locale] of locales) {
      const {html}=render(id,locale);
      assert.doesNotMatch(html,/<img|<script|<link|<iframe|src=|url\(/i,`${id}/${locale}`);
    }
});

test("a link's expiry is a fixed moment in the reader's language, never a countdown",()=>{
  // \s, because some ICU versions put a narrow no-break space before AM/PM.
  assert.match(render("email_verification","en").text,/expires on September 25, 2026 at 8:00\sAM UTC\./);
  assert.match(render("email_verification","cs").text,/vyprší 25\. září 2026 v 8:00 UTC\./);
  assert.match(render("password_reset","en").text,/expires on September 24, 2026 at 9:00\sAM UTC\./);
  assert.match(render("work_email_verification","cs").text,/vyprší 26\. září 2026 v 8:00 UTC\./);
  assert.match(render("security_password_changed","en").text,/September 24, 2026.* UTC\./);
  for(const id of ["email_verification","password_reset","work_email_verification"] as const)
    for(const [locale] of locales)
      assert.doesNotMatch(render(id,locale).text,/\b(in|za) \d+ (hours?|minutes?|hodin[ay]?|minut[ay]?)\b/,`${id}/${locale}`);
});

test("the copy stays calm: no exclamation marks, and Czech speaks as ty",()=>{
  for(const id of ids) {
    for(const [locale] of locales) {
      const {subject,text}=render(id,locale);
      assert.doesNotMatch(subject+text,/!/,`${id}/${locale}`);
    }
    const {subject,text}=render(id,"cs");
    assert.doesNotMatch(subject+text,/\b(Vy|Vás|Vám|Váš|Vaše|Vaši|vás|vám|váš|vaše|vaši)\b/,`${id} speaks as ty`);
  }
});

test("mail locale resolution follows the same 20-language negotiation as the site",()=>{
  for(const [locale] of locales)assert.equal(resolveMailLocale(locale),locale,locale);
  assert.equal(resolveMailLocale("cs-CZ"),"cs");
  assert.equal(resolveMailLocale("de-DE"),"de");
  assert.equal(resolveMailLocale("ja-JP"),"ja");
  assert.equal(resolveMailLocale("ar-SA"),"ar");
  for(const value of ["csb","",null,undefined])assert.equal(resolveMailLocale(value),"en",String(value));
});

test("welcome mail exists in every locale and leads to the account",()=>{
  for(const [locale] of locales) {
    const mail=render("account_welcome",locale);
    assert.ok(mail.subject.length>0,locale);
    assert.ok(mail.text.includes("https://origintrophy.com/account"),locale);
    assert.equal(mail.locale,locale);
  }
});
