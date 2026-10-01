import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderMail } from "../lib/email/templates.ts";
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
