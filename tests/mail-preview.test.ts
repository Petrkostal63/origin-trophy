import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderMail, resolveMailLocaleForTemplate, type RenderedMail } from "../lib/email/templates.ts";
import { MAIL_TEMPLATE_CATALOG, type MailTemplateId } from "../lib/email/template-catalog.ts";
import { locales } from "../lib/i18n/locales.ts";
import { createHash } from "node:crypto";
import { previewMailHtml } from "../lib/email/preview.ts";
import { MAIL_MARK } from "../lib/email/mark.ts";

test("preview resolves only the bundled mark; provider HTML stays CID and unchanged",()=>{
  const mail=renderMail("password_reset","cs",{link:"https://example.invalid/preview-only",expiresAt:Date.UTC(2026,9,1)});
  const original=mail.html;
  const html=previewMailHtml(original);
  assert.ok(html.includes(`src="data:image/png;base64,${MAIL_MARK.base64}"`));
  assert.doesNotMatch(html,/src="cid:/);
  assert.ok(original.includes('src="cid:ot-mark"'));
  assert.equal(mail.html,original);
  assert.equal(previewMailHtml("<p>No image</p>"),"<p>No image</p>");
});
test("preview refuses arbitrary CIDs instead of resolving external assets",()=>{
  assert.throws(()=>previewMailHtml('<img src="cid:untrusted">'),/Unsupported preview image/);
  assert.throws(()=>previewMailHtml("<img src='cid:untrusted'>"),/Unsupported preview image/);
});
test("founder viewer and standalone HTML export use the self-contained preview, retaining sandbox",()=>{
  const script=readFileSync("scripts/preview-email-templates.ts","utf8");
  assert.ok(script.includes("previewHtml:previewMailHtml(mail.html)"));
  assert.ok(script.includes("srcdoc=current.previewHtml"));
  assert.ok(script.includes("new Blob([current.previewHtml]"));
  assert.ok(script.includes('sandbox="" referrerpolicy="no-referrer"'));
  assert.doesNotMatch(script,/deliverTransactional|deliverPreparedTransactional|createAuthMailSender|fetch\(/);
});

test("the checked-in 460-sample payload follows current versions/locales and keeps the approved painted PNG",()=>{
  const html=readFileSync("public/email-preview/index.html","utf8");
  const json=html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(json,"viewer payload");
  const data=JSON.parse(json) as {catalog:typeof MAIL_TEMPLATE_CATALOG;
    messages:Record<MailTemplateId,Record<string,RenderedMail&{previewHtml:string}>>};
  assert.deepEqual(data.catalog,MAIL_TEMPLATE_CATALOG);
  assert.equal(Object.keys(data.messages).length,23);
  const marks=new Set<string>();
  let count=0;
  for(const id of Object.keys(MAIL_TEMPLATE_CATALOG) as MailTemplateId[]){
    assert.equal(Object.keys(data.messages[id]).length,20,id);
    for(const [requested] of locales){
      const mail=data.messages[id][requested];
      assert.equal(mail.templateId,id);
      assert.equal(mail.templateVersion,MAIL_TEMPLATE_CATALOG[id].version,id+"/"+requested);
      assert.equal(mail.locale,resolveMailLocaleForTemplate(id,requested),id+"/"+requested);
      assert.ok(mail.html.includes('src="cid:ot-mark"'),id+"/provider mark");
      const embedded=mail.previewHtml.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)?.[0];
      assert.ok(embedded,id+"/"+requested+"/preview mark");
      marks.add(embedded);
      assert.equal(mail.previewHtml,mail.html.replace('src="cid:ot-mark"','src="'+embedded+'"'));
      const hrefs=[...mail.previewHtml.matchAll(/href="([^"]*)"/g)].map(match=>match[1]);
      assert.deepEqual(hrefs,["https://example.invalid/preview-only","https://example.invalid/preview-only"]);
      count++;
    }
  }
  assert.equal(count,460);
  assert.equal(marks.size,1);
  assert.equal(createHash("sha256").update(Buffer.from([...marks][0].split(",")[1],"base64")).digest("hex"),
    "2eeb900a5b9e8a5c30474e8ade31f84d17a3bbf5bd1e0b5f3bd8492edb45ff9e");
  assert.ok(html.includes('sandbox="" referrerpolicy="no-referrer"'));
});

test("Czech preview notes are Czech-only samples while English notes and whole English fallback remain explicit",()=>{
  const html=readFileSync("public/email-preview/index.html","utf8");
  const data=JSON.parse(html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)![1]) as {
    messages:Record<MailTemplateId,Record<string,RenderedMail>>};
  for(const id of ["application_changes_requested","brand_asset_rejected"] as const){
    const cs=data.messages[id].cs,en=data.messages[id].en;
    assert.match(cs.text,id==="application_changes_requested"?/> Uprav prosím zapsaný název firmy\./:/> Nahraj prosím ostřejší logo\./);
    assert.doesNotMatch(cs.text,/Please correct|Please upload/);
    assert.match(en.text,id==="application_changes_requested"?/> Please correct the registered name\./:/> Please upload a clearer logo\./);
  }
  for(const id of Object.keys(MAIL_TEMPLATE_CATALOG) as MailTemplateId[]){
    assert.equal(data.messages[id].cs.locale,"cs",id);
    if(MAIL_TEMPLATE_CATALOG[id].localizationPriority!=="fallback_ok")continue;
    for(const [locale] of locales)
      if(locale!=="en"&&locale!=="cs")assert.deepEqual(data.messages[id][locale],data.messages[id].en,id+"/"+locale);
  }
});
