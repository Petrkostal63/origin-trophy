import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { renderLetter, type Letter } from "../lib/email/layout.ts";
import { MAIL_MARK } from "../lib/email/mark.ts";
import { deliverTransactional } from "../lib/email/delivery.ts";
import { renderMail } from "../lib/email/templates.ts";

const LINK="https://origin-trophy.example/verify-email?token=abc.def";
const letter:Letter={
  lang:"cs",dir:"ltr",subject:"Jsi to ty? Potvrď svůj e-mail",kicker:"Tvůj účet",heading:"Jsi to ty?",
  paragraphs:["Potvrď jedním klikem, že tahle adresa patří tobě.","Druhý odstavec."],
  action:{label:"Potvrdit e-mail",href:LINK},
  after:["Pokud účet v Origin Trophy není tvůj, e-mail klidně ignoruj."],
  footer:"Tohle je servisní e-mail k tvému účtu v Origin Trophy.",
};

test("every mail looks like the site: the mark, the wordmark, one card, a serif heading, the gold action",()=>{
  const html=renderLetter(letter);
  assert.ok(html.startsWith('<!doctype html>\n<html lang="cs"><head>'));
  assert.match(html,/<body style="margin:0;padding:0;background-color:#0a0a0c;">/,"the site's night");
  assert.match(html,/<img src="cid:ot-mark" width="64" height="64" alt=""/,"the mark, decorative beside the wordmark");
  assert.ok(html.includes('translate="no">ORIGIN TROPHY</td>'),"the wordmark under the mark");
  assert.match(html,/class="ot-card" bgcolor="#121216"[^>]*border:1px solid #2a2a2f;border-radius:12px;/,"one card");
  assert.match(html,/text-transform:uppercase;color:#d2b976;">Tvůj účet<\/p>/,"the gold kicker");
  assert.match(html,/<h1 class="ot-heading" style="[^"]*font-family:Georgia[^"]*letter-spacing:-\.03em[^"]*">Jsi to ty\?<\/h1>/);
  // The action twice: the button, and the same link written out beneath it.
  assert.equal(html.split(`href="${LINK}"`).length-1,2);
  assert.match(html,/<td bgcolor="#d2b976"[^>]*linear-gradient\(125deg,#e6d7ad,#c7a95f\)[^>]*><a href="[^"]+"[^>]*>Potvrdit e-mail<\/a>/);
  assert.ok(html.includes(">Tohle je servisní e-mail k tvému účtu v Origin Trophy.</td>"),"the footer");
  // The inbox preview is the first sentence, and the only hidden text.
  assert.equal(html.split("display:none").length-1,1);
  assert.match(html,/display:none[^>]*>Potvrď jedním klikem, že tahle adresa patří tobě\.<\/div>/);
  // Without a kicker there is no empty label.
  assert.doesNotMatch(renderLetter({...letter,kicker:undefined}),/text-transform:uppercase/);
});

test("the only image is the mark inside the message, and the look does not need the style block",()=>{
  const html=renderLetter({...letter,quote:"Line one\nLine two"});
  assert.doesNotMatch(html,/<script|<link|<iframe|<object|<svg|url\(|@import|@font-face/i);
  assert.deepEqual(html.match(/src="[^"]*"/g),['src="cid:ot-mark"']);
  // The one style block only tightens the card on narrow screens; everything
  // that makes the look is inline, for clients that drop <style>.
  const styles=html.match(/<style>[\s\S]*?<\/style>/g)??[];
  assert.equal(styles.length,1);
  assert.match(styles[0],/^<style>\n@media only screen and \(max-width:620px\)\{[^{}]*(\{[^{}]*\}[^{}]*)*\}\n<\/style>$/);
});

test("the mark is the approved orbit mark, small, at twice its display size",async()=>{
  const png=Buffer.from(MAIL_MARK.base64,"base64");
  assert.ok(png.length<8_000,`the mark weighs ${png.length} bytes`);
  const {width,height,hasAlpha}=await sharp(png).metadata();
  assert.deepEqual([width,height,hasAlpha],[MAIL_MARK.width*2,MAIL_MARK.height*2,true]);
  // Gold on a transparent ground: the night shows through around it.
  const {data,info}=await sharp(png).raw().toBuffer({resolveWithObject:true});
  let gold=0, clear=0;
  for(let offset=0;offset<data.length;offset+=info.channels) {
    if(data[offset+3]===0)clear++;
    else if(data[offset+3]>200&&data[offset]>data[offset+2]+40)gold++;
  }
  assert.ok(gold>300&&clear>info.width*info.height/2,`gold ${gold}, clear ${clear}`);
});

test("the delivery adapter carries the mark exactly when the mail shows it, the same bytes every time",async()=>{
  const env={APP_ENV:"production",APP_BASE_URL:"https://origintrophy.com",COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",
    MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-secret",MAIL_FROM:"notifications@mail.origintrophy.com",MAIL_REPLY_TO:"support@origintrophy.com"};
  const bodies:string[]=[];
  const transport=(async(_url:unknown,init?:RequestInit)=>{bodies.push(init?.body as string);return Response.json({id:"re_1"});}) as typeof fetch;
  const mail=renderMail("email_verification","cs",{link:LINK,expiresAt:Date.UTC(2026,9,1,12)});
  const message={to:"member@example.org",subject:mail.subject,text:mail.text,html:mail.html,idempotencyKey:"email_verification:req_1"};
  await deliverTransactional(env,message,transport);
  await deliverTransactional(env,message,transport);
  await deliverTransactional(env,{...message,html:"<p>Plain</p>"},transport);
  const [first,retry,plain]=bodies.map(body=>JSON.parse(body) as {attachments?:unknown});
  assert.deepEqual(first.attachments,[{filename:"origin-trophy.png",content:MAIL_MARK.base64,content_type:"image/png",content_id:"ot-mark"}]);
  assert.equal(bodies[1],bodies[0],"a retry repeats the request byte for byte");
  assert.equal(retry.attachments!==undefined,true);
  assert.equal(plain.attachments,undefined,"no mark, no attachment");
});

test("everything supplied is escaped, and only http(s) links are set",()=>{
  const hostile="<script>alert(1)</script> & \"Co\" 'Ltd'";
  const html=renderLetter({...letter,subject:hostile,kicker:hostile,heading:hostile,paragraphs:[hostile],quote:`${hostile}\n<b>x</b>`,
    action:{label:hostile,href:LINK},after:[hostile],footer:hostile});
  assert.doesNotMatch(html,/<script|<b>/);
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Co&quot; &#39;Ltd&#39;<br>&lt;b&gt;x&lt;/b&gt;"));
  for(const href of ["javascript:alert(1)","data:text/html,hi","/relative","mailto:a@example.org"])
    assert.throws(()=>renderLetter({...letter,action:{label:"x",href}}),href);
});

test("a right-to-left mail mirrors: direction on the page and card, the quote's rule on the right",()=>{
  const html=renderLetter({...letter,lang:"ar",dir:"rtl",kicker:undefined,quote:"ملاحظة"});
  assert.ok(html.startsWith('<!doctype html>\n<html lang="ar" dir="rtl">'));
  assert.match(html,/class="ot-card"[^>]*dir="rtl"/);
  assert.match(html,/border-right:2px solid #d2b976/);
  assert.doesNotMatch(html,/border-left:2px/);
  assert.match(renderLetter({...letter,quote:"note"}),/border-left:2px solid #d2b976/);
});

test("the kicker is written only where it has been: English and Czech, never borrowed",()=>{
  const at=Date.UTC(2026,9,1,12);
  assert.match(renderMail("email_verification","cs",{link:LINK,expiresAt:at}).html,/>Tvůj účet<\/p>/);
  assert.match(renderMail("payment_confirmed","en",{companyName:"Acme",link:LINK,amount:"€50.00"}).html,/>Payment<\/p>/);
  assert.match(renderMail("ranking_new_number_one","en",{companyName:"Acme",link:LINK,position:1}).html,/>Sponsored ranking<\/p>/);
  for(const locale of ["de","ja","ar"])
    assert.doesNotMatch(renderMail("payment_confirmed",locale,{companyName:"Acme",link:LINK,amount:"€50.00"}).html,
      /text-transform:uppercase/,locale);
});

test("a mail depends only on its words, so a retried send repeats its bytes",()=>{
  assert.equal(renderLetter(letter),renderLetter({...letter,paragraphs:[...letter.paragraphs],after:[...letter.after]}));
  const at=Date.UTC(2026,9,1,12);
  const first=renderMail("email_verification","cs",{link:LINK,expiresAt:at});
  assert.equal(first.html,renderMail("email_verification","cs",{link:LINK,expiresAt:at}).html);
  assert.ok(first.html.includes("ot-card"),"templates are set in the layout");
});

test("an empty quote and a mail without an action leave no empty boxes",()=>{
  const html=renderLetter({...letter,quote:"",action:undefined});
  assert.doesNotMatch(html,/background-color:#1b1b21/);
  assert.doesNotMatch(html,/<a href=/);
  assert.ok(html.includes("Pokud účet v Origin Trophy není tvůj, e-mail klidně ignoruj."));
});

test("the voice: no exclamation marks, and sponsored positions never read as a verdict",()=>{
  const at=Date.UTC(2026,9,1,12);
  const ranking={companyName:"Acme",link:LINK,position:2};
  for(const [id,data] of [["email_verification",{link:LINK,expiresAt:at}],["ranking_entered_top_three",ranking],
    ["ranking_new_number_one",{...ranking,position:1}],["payment_confirmed",{companyName:"Acme",link:LINK,amount:"€50.00"}]] as const)
    for(const locale of ["en","cs"]) {
      const mail=renderMail(id,locale,data as never);
      assert.doesNotMatch(mail.subject+mail.text,/!/,`${id}/${locale}`);
      assert.doesNotMatch(mail.text,/\b(?:won|winner|best|award|congratulations)\b/i,`${id}/${locale}`);
    }
  assert.match(renderMail("ranking_new_number_one","en",{...ranking,position:1}).text,/confirmed eligible promotional support/);
  assert.match(renderMail("ranking_entered_top_three","en",ranking).text,/not a judgement of quality/);
});
