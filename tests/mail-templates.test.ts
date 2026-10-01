import { test } from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import {
  MAIL_TEMPLATE_CATALOG, type MailTemplateId,
} from "../lib/email/template-catalog.ts";
import {
  MAIL_TEMPLATE_VERSIONS, escapeHtml, renderMail, resolveMailLocale,
  resolveMailLocaleForTemplate, type MailTemplateData,
} from "../lib/email/templates.ts";

const NOW=Date.UTC(2026,8,24,8,0);
const LINK="https://origin-trophy.petrko63.workers.dev/verify-email?token=abc.def";
const HOSTILE="<script>alert(1)</script> & \"Co\" 'Ltd'";
const company={companyName:HOSTILE,link:LINK};
const payment={...company,amount:"€50.00"};
const ranking={...company,position:2};

const samples:{[K in MailTemplateId]:MailTemplateData[K]}={
  email_verification:{link:LINK,expiresAt:NOW+24*3_600_000},
  account_verified_welcome:{link:LINK},
  password_reset:{link:LINK,expiresAt:NOW+3_600_000},
  security_password_changed:{changedAt:NOW,resetLink:"https://origintrophy.com/forgot-password"},
  work_email_verification:{link:LINK,expiresAt:NOW+48*3_600_000},
  work_email_verified:company,
  application_received:company,
  application_changes_requested:{...company,notes:"Line one <b>bold</b>\nLine two & more"},
  application_approved:company,
  application_rejected:company,
  brand_asset_approved:company,
  brand_asset_rejected:{...company,notes:"Please replace <b>this</b> logo & try again."},
  payment_confirmed:payment,
  payment_failed:payment,
  payment_refunded:payment,
  support_topup_confirmed:payment,
  ranking_overtaken:ranking,
  ranking_entered_top_three:ranking,
  ranking_new_number_one:{...ranking,position:1},
  ranking_left_top_three:{...ranking,position:4},
  support_request_received:{reference:"OT-2026-0001",link:LINK},
  newsletter_confirmation:{link:LINK,expiresAt:NOW+24*3_600_000},
  newsletter_welcome:{preferencesLink:LINK},
};

const ids=Object.keys(MAIL_TEMPLATE_CATALOG) as MailTemplateId[];
const render=<K extends MailTemplateId>(id:K,locale:string)=>renderMail(id,locale,samples[id]);

test("every template renders in every reviewed locale under its version",()=>{
  assert.deepEqual([...ids].sort(),Object.keys(samples).sort());
  assert.deepEqual([...ids].sort(),Object.keys(MAIL_TEMPLATE_VERSIONS).sort());

  for(const id of ids)
    for(const locale of MAIL_TEMPLATE_CATALOG[id].reviewedLocales){
      const mail=render(id,locale);
      assert.equal(mail.templateId,id);
      assert.equal(mail.templateVersion,MAIL_TEMPLATE_VERSIONS[id]);
      assert.equal(mail.locale,locale);
      assert.ok(mail.subject.length>0&&mail.subject.length<=180,`${id}/${locale}/subject`);
      assert.ok(!mail.subject.includes("\n")&&!mail.subject.includes("\r"),`${id}/${locale}/header-newline`);
      const htmlOpen=locale==="ar"?'<html lang="ar" dir="rtl">':`<html lang="${locale}">`;
      assert.ok(mail.html.startsWith("<!doctype html>\n"+htmlOpen),`${id}/${locale}/html-lang`);
      assert.ok(mail.text.length<=40_000&&mail.html.length<=80_000,`${id}/${locale}/size`);
      assert.match(mail.text,/--\nOrigin Trophy\n/);
    }
});

test("all launch-critical templates are genuinely available in all 20 product locales",()=>{
  const allLocales=locales.map(([code])=>code).sort();
  for(const id of ids){
    const spec=MAIL_TEMPLATE_CATALOG[id];
    if(spec.localizationPriority!=="launch_critical")continue;
    assert.deepEqual([...spec.reviewedLocales].sort(),allLocales,id+"/coverage");

    for(const [locale] of locales){
      const mail=render(id,locale);
      assert.equal(mail.locale,locale,id+"/"+locale+"/resolved");
      assert.doesNotMatch(mail.subject,/\{(?:company|amount|date)\}/,id+"/"+locale+"/subject-placeholder");
      assert.doesNotMatch(mail.text,/\{(?:company|amount|date)\}/,id+"/"+locale+"/text-placeholder");
    }
  }
});

test("fallback-ok templates remain canonical English outside explicitly reviewed locales",()=>{
  for(const id of ids){
    const spec=MAIL_TEMPLATE_CATALOG[id];
    if(spec.localizationPriority!=="fallback_ok")continue;
    for(const requested of ["cs","de","ja","ar"]){
      assert.equal(resolveMailLocaleForTemplate(id,requested),"en",id+"/"+requested);
      const mail=render(id,requested);
      assert.equal(mail.locale,"en",id+"/"+requested);
      assert.match(mail.html,/^<!doctype html>\n<html lang="en">/,id+"/"+requested);
    }
  }
});

test("hostile supplied values are escaped and cannot become markup or headers",()=>{
  for(const id of ids){
    const mail=render(id,"en");
    assert.doesNotMatch(mail.html,/<script|<b>/,id);
    assert.ok(!mail.subject.includes("\n")&&!mail.subject.includes("\r"),id);
  }

  const changes=render("application_changes_requested","en");
  assert.ok(changes.html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Co&quot; &#39;Ltd&#39;"));
  assert.ok(changes.html.includes("Line one &lt;b&gt;bold&lt;/b&gt;<br>Line two &amp; more"));
  assert.ok(changes.text.includes("> Line one <b>bold</b>\n> Line two & more"));

  const brand=render("brand_asset_rejected","en");
  assert.ok(brand.html.includes("Please replace &lt;b&gt;this&lt;/b&gt; logo &amp; try again."));

  const flat=renderMail("application_received","en",{companyName:"Acme\r\nBcc: x@example.org",link:LINK});
  assert.equal(flat.subject,"We have your application: Acme Bcc: x@example.org");
});

test("only absolute http(s) links are rendered",()=>{
  for(const link of ["javascript:alert(1)","data:text/html,hi","/relative","mailto:a@example.org"])
    assert.throws(()=>renderMail("email_verification","en",{link,expiresAt:NOW+60_000}));
  assert.throws(()=>renderMail("newsletter_welcome","en",{preferencesLink:"javascript:alert(1)"}));
});

test("nothing is loaded from anywhere: no remote images, scripts, stylesheets or tracking",()=>{
  for(const id of ids)
    for(const requested of ["en","cs","ja","ar"]){
      const {html}=render(id,requested);
      assert.doesNotMatch(html,/<script|<link|<iframe|url\(/i,`${id}/${requested}`);
      // The one image is the mark, carried inside the message (cid:), never fetched.
      assert.deepEqual(html.match(/<img\b/g),["<img"],`${id}/${requested}/one image`);
      assert.deepEqual(html.match(/src="[^"]*"/g),['src="cid:ot-mark"'],`${id}/${requested}/inline only`);
    }
});

test("single-use expiry remains an absolute UTC moment, never a countdown",()=>{
  assert.match(render("email_verification","en").text,/expires on September 25, 2026 at 8:00\sAM UTC\./);
  assert.match(render("email_verification","cs").text,/vyprší 25\. září 2026 v 8:00 UTC\./);
  assert.match(render("password_reset","en").text,/expires on September 24, 2026 at 9:00\sAM UTC\./);
  assert.match(render("work_email_verification","cs").text,/vyprší 26\. září 2026 v 8:00 UTC\./);
  assert.match(render("newsletter_confirmation","en").text,/expires on September 25, 2026 at 8:00\sAM UTC\./);

  for(const [locale] of locales)
    assert.doesNotMatch(
      render("email_verification",locale).text,
      /\b(?:in|za)\s+\d+\s+(?:hours?|minutes?|hodin[ay]?|minut[ay]?)\b/i,
      "countdown/"+locale,
    );
});

test("mail locale parser follows the same 20 product locales",()=>{
  const cases:Record<string,string>={
    "cs-CZ":"cs","de-DE":"de","fr-FR":"fr","es-MX":"es","pt-BR":"pt",
    "it-IT":"it","pl-PL":"pl","uk-UA":"uk","ru-RU":"ru","ar-SA":"ar",
    "hi-IN":"hi","bn-BD":"bn","zh-CN":"zh","ja-JP":"ja","ko-KR":"ko",
    "id-ID":"id","tr-TR":"tr","vi-VN":"vi","nl-NL":"nl","en-GB":"en",
  };
  for(const [input,expected] of Object.entries(cases))
    assert.equal(resolveMailLocale(input),expected,input);
  for(const value of ["csb","xx","",null,undefined])
    assert.equal(resolveMailLocale(value),"en",String(value));

  assert.equal(resolveMailLocaleForTemplate("payment_confirmed","ja-JP"),"ja");
  assert.equal(resolveMailLocaleForTemplate("ranking_new_number_one","ja-JP"),"en");
});

test("Arabic launch-critical mail declares RTL while canonical fallback remains English LTR",()=>{
  const arabic=render("payment_confirmed","ar");
  assert.equal(arabic.locale,"ar");
  assert.match(arabic.html,/^<!doctype html>\n<html lang="ar" dir="rtl">/);

  const ranking=render("ranking_new_number_one","ar");
  assert.equal(ranking.locale,"en");
  assert.match(ranking.html,/^<!doctype html>\n<html lang="en">/);
});

test("reviewed Czech service mail stays calm and speaks as ty",()=>{
  for(const id of ids){
    if(!MAIL_TEMPLATE_CATALOG[id].reviewedLocales.includes("cs"))continue;
    const mail=render(id,"cs");
    assert.doesNotMatch(mail.subject+mail.text,/!/,id);
    assert.doesNotMatch(mail.subject+mail.text,
      /\b(Vy|Vás|Vám|Váš|Vaše|Vaši|vás|vám|váš|vaše|vaši)\b/,id);
  }
});

test("newsletter templates carry a marketing footer, service mail never does",()=>{
  const newsletter=render("newsletter_welcome","en");
  assert.match(newsletter.text,/manage your email preferences or unsubscribe/i);
  assert.doesNotMatch(newsletter.text,/service email about your Origin Trophy account/i);

  const reset=render("password_reset","en");
  assert.match(reset.text,/service email about your Origin Trophy account/i);
  assert.doesNotMatch(reset.text,/unsubscribe/i);
});

test("escapeHtml covers characters interpolated into mail markup",()=>{
  assert.equal(escapeHtml(HOSTILE),"&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Co&quot; &#39;Ltd&#39;");
});
