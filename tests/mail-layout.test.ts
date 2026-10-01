import { test } from "node:test";
import assert from "node:assert/strict";
import { renderLetter, type Letter } from "../lib/email/layout.ts";
import { renderMail } from "../lib/email/templates.ts";

const LINK="https://origin-trophy.example/verify-email?token=abc.def";
const letter:Letter={
  lang:"cs",dir:"ltr",subject:"Potvrď svou e-mailovou adresu",heading:"Potvrď svou e-mailovou adresu",
  paragraphs:["Otevři odkaz a potvrď, že tahle adresa patří tobě.","Druhý odstavec."],
  action:{label:"Potvrdit e-mail",href:LINK},
  after:["Pokud účet nepatří tobě, tenhle e-mail ignoruj."],
  footer:"Tohle je servisní e-mail k tvému účtu v Origin Trophy.",
};

test("every mail is a letter from the house: wordmark, sheet, serif heading, gold action, signature",()=>{
  const html=renderLetter(letter);
  assert.ok(html.startsWith('<!doctype html>\n<html lang="cs"><head>'));
  assert.ok(html.includes('translate="no">ORIGIN TROPHY</td>'),"the wordmark above the sheet");
  assert.match(html,/class="ot-sheet" bgcolor="#f7f3ea"[^>]*border-top:3px solid #d2b976/,"paper sealed with a gold edge");
  assert.match(html,/<h1 class="ot-heading" style="[^"]*font-family:Georgia[^"]*">Potvrď svou e-mailovou adresu<\/h1>/);
  // The action twice: the button, and the same link written out beneath it.
  assert.equal(html.split(`href="${LINK}"`).length-1,2);
  assert.match(html,/<td bgcolor="#d2b976"[^>]*><a href="[^"]+"[^>]*>Potvrdit e-mail<\/a>/);
  assert.ok(html.includes('translate="no">Origin Trophy</td>'),"the signature");
  assert.ok(html.includes(">Tohle je servisní e-mail k tvému účtu v Origin Trophy.</td>"),"the footer");
  // The inbox preview is the first sentence, and the only hidden text.
  assert.equal(html.split("display:none").length-1,1);
  assert.match(html,/display:none[^>]*>Otevři odkaz a potvrď, že tahle adresa patří tobě\.<\/div>/);
});

test("the letter loads nothing from anywhere and works without a stylesheet",()=>{
  const html=renderLetter({...letter,quote:"Line one\nLine two"});
  assert.doesNotMatch(html,/<img|<script|<link|<iframe|<object|<svg|src=|url\(|@import|@font-face/i);
  // The one style block only tightens the sheet on narrow screens; everything
  // that makes the look is inline, for clients that drop <style>.
  const styles=html.match(/<style>[\s\S]*?<\/style>/g)??[];
  assert.equal(styles.length,1);
  assert.match(styles[0],/^<style>\n@media only screen and \(max-width:620px\)\{[^{}]*(\{[^{}]*\}[^{}]*)*\}\n<\/style>$/);
  assert.match(html,/<table role="presentation"[^>]*style="background-color:#0b0b0d;"/,"the night is inline too");
});

test("everything supplied is escaped, and only http(s) links are set",()=>{
  const hostile="<script>alert(1)</script> & \"Co\" 'Ltd'";
  const html=renderLetter({...letter,subject:hostile,heading:hostile,paragraphs:[hostile],quote:`${hostile}\n<b>x</b>`,
    action:{label:hostile,href:LINK},after:[hostile],footer:hostile});
  assert.doesNotMatch(html,/<script|<b>/);
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Co&quot; &#39;Ltd&#39;<br>&lt;b&gt;x&lt;/b&gt;"));
  for(const href of ["javascript:alert(1)","data:text/html,hi","/relative","mailto:a@example.org"])
    assert.throws(()=>renderLetter({...letter,action:{label:"x",href}}),href);
});

test("a right-to-left letter mirrors: direction on the page and sheet, the quote's rule on the right",()=>{
  const html=renderLetter({...letter,lang:"ar",dir:"rtl",quote:"ملاحظة"});
  assert.ok(html.startsWith('<!doctype html>\n<html lang="ar" dir="rtl">'));
  assert.match(html,/class="ot-sheet"[^>]*dir="rtl"/);
  assert.match(html,/border-right:2px solid #d2b976/);
  assert.doesNotMatch(html,/border-left:2px/);
  const ltr=renderLetter({...letter,quote:"note"});
  assert.match(ltr,/border-left:2px solid #d2b976/);
});

test("the letter depends only on its words, so a retried send repeats its bytes",()=>{
  assert.equal(renderLetter(letter),renderLetter({...letter,paragraphs:[...letter.paragraphs],after:[...letter.after]}));
  const at=Date.UTC(2026,9,1,12);
  const first=renderMail("email_verification","cs",{link:LINK,expiresAt:at});
  const again=renderMail("email_verification","cs",{link:LINK,expiresAt:at});
  assert.equal(first.html,again.html);
  assert.ok(first.html.includes("ot-sheet"),"templates are set in the letter");
});

test("an empty quote and a letter without an action leave no empty boxes",()=>{
  const html=renderLetter({...letter,quote:"",action:undefined});
  assert.doesNotMatch(html,/background-color:#efe8d8/);
  assert.doesNotMatch(html,/<a href=/);
  assert.ok(html.includes("Pokud účet nepatří tobě, tenhle e-mail ignoruj."));
});
