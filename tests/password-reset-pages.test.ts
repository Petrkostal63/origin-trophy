import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { resetCompleteOutcome, resetRequestOutcome } from "../lib/client/password-reset.ts";
import { flows as t } from "../lib/i18n/flows-en.ts";

/**
 * The two password-reset pages (P0.4 slice 2) on the reviewed endpoints. What
 * is pinned: the answers are read exactly as the endpoints give them (the
 * request is neutral for every address; one refusal covers a used, expired or
 * superseded link; no mail at all is said plainly), the forms have the right
 * fields for password managers, the reset code arrives prefilled and stays
 * editable, and sign-in leads to the reset.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function load() {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/password-reset-forms.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.password-reset-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return await import(pathToFileURL(tmp).href); }
  finally { fs.unlinkSync(tmp); }
}
async function render(name:string,props:Record<string,unknown>={}) {
  const components=await load();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  return renderToStaticMarkup(React.createElement(components[name],props));
}
const esc=(value:string)=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
  .replace(/"/g,"&quot;").replace(/'/g,"&#x27;");
/** The attributes of the input with this name, whatever order React writes them in. */
function inputNamed(html:string,name:string):Record<string,string> {
  const tag=[...html.matchAll(/<input\b([^>]*)\/?>/g)].map(match=>match[1]).find(attrs=>attrs.includes(`name="${name}"`));
  assert.ok(tag,`an input named ${name}`);
  return Object.fromEntries([...tag.matchAll(/([A-Za-z-]+)="([^"]*)"/g)].map(match=>[match[1].toLowerCase(),match[2]]));
}

test("asking for a link: sent for every address, unavailable when no mail can go out",()=>{
  assert.equal(resetRequestOutcome({ok:true,status:202,data:{status:"reset_requested"}}),"sent");
  assert.equal(resetRequestOutcome({ok:false,status:503,error:"capability_unavailable"}),"unavailable");
  assert.equal(resetRequestOutcome({ok:false,status:429,error:"rate_limited"}),"rate_limited");
  assert.equal(resetRequestOutcome({ok:false,status:0,error:"network_error"}),"offline");
  assert.equal(resetRequestOutcome({ok:false,status:403,error:"csrf_failed"}),"failed");
});

test("choosing the password: one refusal for every dead link, never a guess which",()=>{
  assert.equal(resetCompleteOutcome({ok:true,status:200,data:{status:"reset"}}),"reset");
  assert.equal(resetCompleteOutcome({ok:false,status:400,error:"reset_failed"}),"invalid_link");
  assert.equal(resetCompleteOutcome({ok:false,status:429,error:"rate_limited"}),"rate_limited");
  assert.equal(resetCompleteOutcome({ok:false,status:0,error:"network_error"}),"offline");
  assert.equal(resetCompleteOutcome({ok:false,status:400,error:"invalid_request"}),"failed");
});

test("the request form asks only for the email, the way password managers expect",async()=>{
  const html=await render("ForgotPasswordForm");
  const email=inputNamed(html,"email");
  assert.equal(email.type,"email");
  assert.equal(email.autocomplete,"email");
  assert.doesNotMatch(html,/name="password"|name="token"/);
  assert.ok(html.includes(esc(t.forgotCta)));
});

test("the reset form arrives with the code from the link, editable, and a new-password field",async()=>{
  const html=await render("ResetPasswordForm",{initialToken:"abc_DEF.xyz"});
  const token=inputNamed(html,"token");
  assert.equal(token.value,"abc_DEF.xyz");
  assert.equal(token.readonly,undefined,"the code stays editable for a mangled link");
  const password=inputNamed(html,"password");
  assert.equal(password.type,"password");
  assert.equal(password.autocomplete,"new-password");
  assert.equal(password.minlength,"12");
  assert.ok(html.includes(esc(t.passwordHint)));
  assert.ok(html.includes(esc(t.resetCta)));
  assert.equal(inputNamed(await render("ResetPasswordForm",{initialToken:""}),"token").value,"");
});

test("the pages exist where the reset mail and sign-in point, and the reset page sends no Referer",()=>{
  const reset=fs.readFileSync(path.join(root,"app/reset-password/page.tsx"),"utf8");
  assert.match(reset,/referrer:"no-referrer"/);
  assert.match(reset,/<ResetPasswordForm initialToken=\{token\} auth=\{auth\} recovery=\{t\}\/>/);
  assert.match(fs.readFileSync(path.join(root,"app/forgot-password/page.tsx"),"utf8"),/<ForgotPasswordForm auth=\{auth\} recovery=\{t\}\/>/);
  assert.match(fs.readFileSync(path.join(root,"app/sign-in/page.tsx"),"utf8"),/<SiteLink href="\/forgot-password">\{t\.forgotPassword\}<\/SiteLink>/);
});

test("the copy never says whether an address has an account",()=>{
  for(const text of [t.forgotIntro,t.resetRequested])
    assert.match(text,/If (it|that address) belongs to an account/);
  assert.doesNotMatch(t.resetRequested,/no account|not registered|unknown address/i);
});
