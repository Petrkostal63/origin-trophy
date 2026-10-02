import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {locales} from "../lib/i18n/locales.ts";
import {renderMail,escapeHtml,type MailTemplateData} from "../lib/email/templates.ts";
import {SERVICE_MAIL_FOOTER} from "../lib/email/mail-locales.ts";
import {REMAINING_MAIL_PURPOSES} from "../lib/email/remaining-locales.ts";

type Purpose=typeof REMAINING_MAIL_PURPOSES[number];
const link="https://example.invalid/preview-only";
const at=Date.UTC(2026,9,1,12);
const company={companyName:"Ukázková firma — pouze náhled",link};
const samples:Pick<MailTemplateData,Purpose>={
  ranking_overtaken:{...company,position:2},ranking_entered_top_three:{...company,position:2},
  ranking_new_number_one:{...company,position:1},ranking_left_top_three:{...company,position:4},
  support_request_received:{reference:"PREVIEW-ONLY",link},
  newsletter_confirmation:{link,expiresAt:at},newsletter_welcome:{preferencesLink:link},
};
const render=(id:Purpose,locale:string)=>renderMail(id,locale,samples[id] as never);
const nonEnglish=locales.filter(([locale])=>locale!=="en"&&locale!=="cs");

test("all seven purposes render complete authored messages and matching footers in all 20 locales",()=>{
  for(const id of REMAINING_MAIL_PURPOSES)
    for(const [locale] of locales){
      const mail=render(id,locale),english=render(id,"en");
      assert.equal(mail.locale,locale,id+"/"+locale);
      assert.equal(mail.templateVersion,id+".v4");
      assert.ok(mail.subject.length>0&&mail.subject.length<=180);
      assert.doesNotMatch(mail.subject+mail.text,/\{(?:company|position|reference|date)\}/);
      assert.ok(mail.html.includes('<html lang="'+locale+'"'));
      assert.deepEqual([...mail.html.matchAll(/href="([^"]*)"/g)].map(m=>m[1]),[link,link]);
      if(locale!=="en"&&locale!=="cs"){
        assert.notEqual(mail.subject,english.subject,id+"/"+locale+"/subject");
        for(const block of english.text.split("\n\n"))
          // The Dutch imperative "Open" legitimately matches the English CTA.
          assert.ok((locale==="nl"&&id==="support_request_received"&&block==="Open Origin Trophy:\n"+link)
            ||!mail.text.includes(block.trim()),id+"/"+locale+"/whole authored block stayed English");
        assert.doesNotMatch(mail.html,/>Sponsored ranking<|>Your message<|>Updates</);
      }
      if(!id.startsWith("newsletter_")){
        assert.ok(mail.text.endsWith(SERVICE_MAIL_FOOTER[locale]+"\n"),id+"/"+locale+"/service footer");
        assert.ok(mail.html.includes(escapeHtml(SERVICE_MAIL_FOOTER[locale])));
      }else{
        const footer=mail.text.split("--\nOrigin Trophy\n")[1];
        assert.ok(footer?.trim(),id+"/"+locale+"/marketing footer");
        assert.ok(mail.html.includes(escapeHtml(footer.trim())));
        assert.ok(!mail.text.includes(SERVICE_MAIL_FOOTER[locale]));
      }
    }
});

test("English/Czech subject, body, actions, after text and footer remain exactly the accepted copy",()=>{
  const actual=REMAINING_MAIL_PURPOSES.flatMap(id=>["en","cs"].map(locale=>{
    const mail=render(id,locale);
    return [id,locale,mail.subject,mail.text,mail.html];
  }));
  assert.equal(createHash("sha256").update(JSON.stringify(actual)).digest("hex"),
    "ce20d395780b7c7ecd74bd2a5647dd98e968c99c05d21255fcb36ad7d599379e");
});

test("all translated purposes preserve caller data and trusted links without markup/header injection",()=>{
  const destination="https://origintrophy.com/account?return=%22quoted%22&view=ranking#details";
  const name='ACME <b>name</b> & "Co"\r\nNext';
  const reference='REF <b>ticket</b>\r\nNext';
  for(const id of REMAINING_MAIL_PURPOSES)
    for(const [locale] of nonEnglish){
      const data={...samples[id],companyName:name,reference,link:destination,preferencesLink:destination};
      const mail=renderMail(id,locale,data as never);
      assert.doesNotMatch(mail.subject,/[\r\n]/);
      assert.doesNotMatch(mail.html,/<b>|<script|<form|<iframe|checkout\.stripe/i);
      assert.deepEqual([...mail.html.matchAll(/href="([^"]*)"/g)].map(m=>m[1]),
        [escapeHtml(destination),escapeHtml(destination)]);
      if(id.startsWith("ranking_")){
        assert.ok(mail.text.includes('ACME <b>name</b> & "Co" Next'));
        assert.ok(mail.html.includes(escapeHtml('ACME <b>name</b> & "Co" Next')));
      }
      if(id==="support_request_received")assert.ok(mail.text.includes("REF <b>ticket</b> Next"));
      assert.deepEqual(mail.html.match(/src="[^"]*"/g),['src="cid:ot-mark"']);
    }
});

test("translated newsletter confirmation uses the same single-use UTC expiry and deterministic bytes",()=>{
  for(const [locale] of locales){
    const mail=render("newsletter_confirmation",locale);
    const absolute=new Intl.DateTimeFormat(locale,{dateStyle:"long",timeStyle:"short",timeZone:"UTC"}).format(at)+" UTC";
    assert.ok(mail.text.includes(absolute),locale+"/UTC expiry");
    assert.ok(mail.html.includes(escapeHtml(absolute)));
    const repeat=render("newsletter_confirmation",locale);
    assert.ok(repeat.text===mail.text&&repeat.html===mail.html&&repeat.subject===mail.subject,locale+"/deterministic");
    const welcome=render("newsletter_welcome",locale);
    assert.equal(mail.text.split("--\nOrigin Trophy\n")[1],welcome.text.split("--\nOrigin Trophy\n")[1],locale+"/same marketing footer");
  }
});

test("all seven Arabic messages use real RTL layout; unknown locales remain whole English",()=>{
  for(const id of REMAINING_MAIL_PURPOSES){
    const arabic=render(id,"ar-SA");
    assert.equal(arabic.locale,"ar");
    assert.match(arabic.html,/^<!doctype html>\n<html lang="ar" dir="rtl">/);
    assert.match(arabic.html,/dir="rtl"/);
    assert.doesNotMatch(arabic.html,/<html lang="en">/);
    const unknown=render(id,"xx-XX"),english=render(id,"en");
    assert.equal(unknown.locale,"en");
    assert.ok(unknown.subject===english.subject&&unknown.text===english.text&&unknown.html===english.html);
  }
});

test("ranking quality disclaimers, unsubscribe options and no-confirmation consent survive every translation",()=>{
  const markers:Record<string,readonly [string,string,string]>={
    de:["kein Qualitätsurteil","abmelden","Ohne Bestätigung"],
    fr:["non un jugement de qualité","désabonner","sans confirmation"],
    es:["no una valoración de calidad","cancelar la suscripción","sin tu confirmación"],
    pt:["não uma avaliação de qualidade","cancelar a inscrição","sem sua confirmação"],
    it:["non un giudizio di qualità","annullare l’iscrizione","senza conferma"],
    pl:["a nie ocenę jakości","zrezygnować z subskrypcji","Bez potwierdzenia"],
    uk:["а не оцінку якості","відписатися","Без підтвердження"],
    ru:["а не оценку качества","отписаться","Без подтверждения"],
    ar:["وليس حكمًا على الجودة","إلغاء الاشتراك","دون تأكيدك"],
    hi:["गुणवत्ता का आकलन नहीं","सदस्यता रद्द","पुष्टि के बिना"],
    bn:["মানের মূল্যায়নকে নয়","সদস্যতা বাতিল","নিশ্চিত না করলে"],
    zh:["而非质量评价","取消订阅","未经确认"],
    ja:["品質の評価ではありません","配信停止","確認なしに"],
    ko:["품질에 대한 평가가 아닙니다","구독을 취소","확인 없이는"],
    id:["bukan penilaian kualitas","berhenti berlangganan","tanpa konfirmasi"],
    tr:["kalite değerlendirmesi değildir","abonelikten çıkabilirsiniz","Onay olmadan"],
    vi:["không phải đánh giá chất lượng","hủy đăng ký","chưa có xác nhận"],
    nl:["geen oordeel over kwaliteit","afmelden","Zonder bevestiging"],
  };
  assert.equal(Object.keys(markers).length,18);
  for(const [locale] of nonEnglish){
    const [quality,unsubscribe,consent]=markers[locale];
    assert.ok(render("ranking_entered_top_three",locale).text.includes(quality),locale+"/not quality");
    for(const id of ["newsletter_confirmation","newsletter_welcome"] as const)
      assert.ok(render(id,locale).text.split("--\nOrigin Trophy\n")[1].includes(unsubscribe),locale+"/unsubscribe");
    assert.ok(render("newsletter_confirmation",locale).text.includes(consent),locale+"/no implicit consent");
  }
});
