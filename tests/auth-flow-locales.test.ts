import { test, after } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import esbuild from "esbuild";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { locales, chooseLocale, type Locale } from "../lib/i18n/locales.ts";
import { authCopy, authCatalogKeys } from "../lib/i18n/auth-copy.ts";
import { flows } from "../lib/i18n/flows-en.ts";
import { credentialProblem, authErrorMessage, feedbackAfterEditing } from "../lib/client/credentials.ts";

type Reply={ok:boolean;status:number;error?:string;data?:unknown};
type Element={props:Record<string,unknown>};
const accepted:Reply={ok:true,status:200,data:{status:"authenticated"}};
let locale:Locale="en",viewer=false,index=0,forgotten=0;
let hooks:unknown[]=[],replies:(Reply|Promise<Reply>)[]=[],posts:{path:string;payload:unknown}[]=[],navigations:string[]=[];
const globals=globalThis as unknown as Record<string,unknown>;
const previous={harness:globals.__authCopyHarness,window:globals.window};
globals.__authCopyHarness={
  state(value:unknown){const slot=index++;if(hooks.length<=slot)hooks.push(value);return [hooks[slot],(next:unknown)=>{hooks[slot]=next;}];},
  async post(path:string,payload:unknown){posts.push({path,payload});return replies.shift()??accepted;},
  forget(){forgotten++;},
  async viewer(){return viewer?{accountId:"verified-session"}:null;},
  async language(){return {locale,dir:locale==="ar"?"rtl":"ltr",t:catalogs[locale]};},
};
const temp:string[]=[];
after(()=>{for(const file of temp)unlinkSync(file);globals.__authCopyHarness=previous.harness;globals.window=previous.window;});
async function load(source:string,exported="default") {
  const built=await esbuild.build({stdin:{contents:`export {${exported} as render} from ${JSON.stringify("./"+source)};`,resolveDir:process.cwd()},
    bundle:true,write:false,format:"esm",platform:"node",target:"es2022",jsx:"automatic",tsconfig:"tsconfig.json",metafile:true,
    external:["react/jsx-runtime"],plugins:[{name:"auth-copy-boundaries",setup(build){
      build.onResolve({filter:/^(react|@\/lib\/(client\/api|auth\/viewer|i18n\/server)|next\/navigation|cloudflare:workers)$/},args=>({path:args.path,namespace:"auth-copy-harness"}));
      build.onLoad({filter:/.*/,namespace:"auth-copy-harness"},args=>({loader:"js",contents:
        args.path==="cloudflare:workers"?"export const env={};"
        :args.path==="react"?"export const useState=v=>globalThis.__authCopyHarness.state(v),useRef=v=>({current:v}),useEffect=()=>{};"
        :args.path.includes("client/api")?"export const apiPost=(p,v)=>globalThis.__authCopyHarness.post(p,v);export const forgetCsrfToken=()=>globalThis.__authCopyHarness.forget();"
        :args.path.includes("auth/viewer")?"export const readViewer=()=>globalThis.__authCopyHarness.viewer();"
        :args.path.includes("i18n/server")?"export const getLanguage=()=>globalThis.__authCopyHarness.language();"
        :'export function redirect(path){throw new Error("NEXT_REDIRECT:"+path);}' }));
    }}]});
  const file=path.resolve(`.auth-copy-test-${process.pid}-${temp.length}.mjs`);writeFileSync(file,built.outputFiles[0].text);temp.push(file);
  return {render:(await import(pathToFileURL(file).href)).render as (props?:unknown)=>Element|Promise<ReactElement>,inputs:Object.keys(built.metafile.inputs)};
}
const form=await load("components/auth-form.tsx","AuthForm");
const signInPage=await load("app/sign-in/page.tsx"),signUpPage=await load("app/sign-up/page.tsx");
function reset(code:Locale="en",results:(Reply|Promise<Reply>)[]=[]) {
  locale=code;viewer=false;index=0;hooks=[];replies=[...results];posts=[];forgotten=0;navigations=[];
  globals.window={location:{assign:(target:string)=>navigations.push(target)}};
}
function render(mode:"sign-in"|"sign-up"):Element {index=0;return form.render({mode,locale,copy:authCopy(catalogs[locale])}) as Element;}
function html(tree:Element):string {return renderToStaticMarkup(tree as unknown as ReactElement);}
function find(node:unknown,predicate:(node:Element)=>boolean):Element|null {
  if(Array.isArray(node)){for(const child of node){const found=find(child,predicate);if(found)return found;}return null;}
  if(!node||typeof node!=="object")return null;const element=node as Element;
  return predicate(element)?element:find(element.props?.children,predicate);
}
function input(tree:Element,name:string,value:string) {
  const field=find(tree,node=>node.props?.name===name)!;
  (field.props.onChange as (event:{target:{value:string}})=>void)({target:{value}});
}
async function submit(tree:Element){await (tree.props.onSubmit as (event:{preventDefault:()=>void})=>Promise<void>)({preventDefault(){}});}
function credentials(mode:"sign-in"|"sign-up") {
  const tree=render(mode);input(tree,"email","admin-origin");input(tree,"password","correct horse battery staple");return render(mode);
}
const escape=(value:string)=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;");

test("accepted English auth strings remain exact, including Unicode punctuation",()=>{
  const copy=authCopy(catalogs.en);
  for(const key of Object.keys(authCatalogKeys) as (keyof typeof authCatalogKeys)[])
    if(key in flows)assert.equal(copy[key],flows[key as keyof typeof flows],key);
  assert.equal(copy.submitting,"Working…");assert.equal(copy.submitting.codePointAt(copy.submitting.length-1),0x2026);
});

test("all supported locales provide complete copy without broken Unicode; unknown visitor language resolves to English",()=>{
  for(const [code] of locales) {
    const copy=authCopy(catalogs[code]);assert.equal(Object.keys(copy).length,36);
    for(const [key,value] of Object.entries(copy)){assert.ok(value.trim(),code+":"+key);assert.doesNotMatch(value,/\uFFFD/);}
    if(code!=="en")for(const key of ["signInTitle","signUpNeutral","credentialsRejected","secondFactorHint"] as const)
      assert.notEqual(copy[key],authCopy(catalogs.en)[key]);
  }
  assert.deepEqual(authCopy(catalogs[chooseLocale("unsupported")]),authCopy(catalogs.en));
});

test("optional localized credential/error copy changes presentation only and preserves English default behavior",()=>{
  for(const [code] of locales) {
    const copy=authCopy(catalogs[code]);
    assert.deepEqual(credentialProblem("sign-up"," ","longpassword",copy),{field:"email",message:copy.emailRequired});
    assert.deepEqual(credentialProblem("sign-up","user@example.test","",copy),{field:"password",message:copy.passwordRequired});
    assert.equal(credentialProblem("sign-up","user@example.test","short",copy)?.message,copy.passwordTooShort);
    assert.equal(credentialProblem("sign-in","admin-origin","short",copy),null);
    for(const [error,status,key] of [["network_error",0,"offline"],["rate_limited",429,"rateLimited"],["invalid_credentials",401,"invalidCredentials"],
      ["invalid_request",400,"credentialsRejected"],["delivery_unavailable",503,"signUpUnavailable"],["verification_mail_deferred",503,"verificationMailDeferred"],["auth_unavailable",503,"serviceUnavailable"],["unknown",503,"genericFailure"]] as const)
      assert.equal(authErrorMessage(error,status,copy),copy[key]);
    const marked={problem:{field:"password" as const,message:copy.passwordTooShort},message:copy.passwordTooShort};
    assert.deepEqual(feedbackAfterEditing(marked,"password"),{problem:null,message:null});
  }
  assert.equal(authErrorMessage("auth_unavailable",503),flows.genericFailure);
  assert.equal(authErrorMessage("delivery_unavailable",503),flows.signUpUnavailable);
  assert.equal(authErrorMessage("verification_mail_deferred",503),flows.verificationMailDeferred);
  assert.equal(credentialProblem("sign-up","","validpassword")?.message,flows.emailRequired);
});

test("actual sign-in/sign-up SSR receives complete server copy in all 20 languages and Arabic RTL",async()=>{
  for(const [code] of locales)for(const [mode,page] of [["sign-in",signInPage],["sign-up",signUpPage]] as const) {
    reset(code);const copy=authCopy(catalogs[code]);
    const rendered=renderToStaticMarkup(await page.render() as ReactElement);
    for(const value of [copy[mode==="sign-in"?"signInTitle":"signUpTitle"],copy[mode==="sign-in"?"signInIntro":"signUpIntro"],copy.email,copy.password,
      copy[mode==="sign-in"?"signInCta":"signUpCta"]])assert.ok(rendered.includes(escape(value)),code+":"+value);
    if(mode==="sign-up")assert.ok(rendered.includes(escape(copy.passwordHint)));
    assert.ok(rendered.includes(`lang="${code}"`));assert.ok(rendered.includes(`dir="${code==="ar"?"rtl":"ltr"}"`));
    if(code!=="en")assert.doesNotMatch(rendered,/lang="en"/);
    assert.equal(posts.length,0);
  }
});

test("signed-in visitors still redirect to their account; client auth bundle contains no public catalogs",async()=>{
  reset();viewer=true;
  await assert.rejects(async()=>signInPage.render(),/NEXT_REDIRECT:\/account/);
  await assert.rejects(async()=>signUpPage.render(),/NEXT_REDIRECT:\/account/);
  assert.equal(posts.length,0);
  assert.ok(!form.inputs.some(input=>/lib\/i18n\/(catalogs|en|cs|de)\.ts$/.test(input)),form.inputs.join(","));
});

test("real form validation uses supplied local copy, clears matching feedback and never spends a request",async()=>{
  for(const [code] of locales) {
    reset(code);const copy=authCopy(catalogs[code]);await submit(render("sign-up"));
    let tree=render("sign-up");assert.ok(html(tree).includes(escape(copy.emailRequired)));assert.equal(posts.length,0);
    const email=find(tree,node=>node.props?.name==="email")!;assert.equal(email.props["aria-invalid"],true);
    input(tree,"email","user@example.test");tree=render("sign-up");assert.equal(find(tree,node=>node.props?.role==="alert"),null);
    input(tree,"password","short");await submit(render("sign-up"));tree=render("sign-up");
    assert.ok(html(tree).includes(escape(copy.passwordTooShort)));assert.equal(posts.length,0);
  }
});

test("real form displays localized neutral errors, mail-deferred and service-unavailable responses in every locale",async()=>{
  for(const [code] of locales)for(const [error,status,key] of [["invalid_credentials",401,"invalidCredentials"],["invalid_request",400,"credentialsRejected"],
    ["rate_limited",429,"rateLimited"],["network_error",0,"offline"],["delivery_unavailable",503,"signUpUnavailable"],["verification_mail_deferred",503,"verificationMailDeferred"],["auth_unavailable",503,"serviceUnavailable"]] as const) {
    reset(code,[{ok:false,status,error}]);await submit(credentials("sign-in"));
    const tree=render("sign-in");assert.ok(html(tree).includes(escape(authCopy(catalogs[code])[key])));
    assert.equal(posts.length,1);assert.equal(forgotten,0);assert.deepEqual(navigations,[]);
    assert.equal(find(tree,node=>node.props?.name==="totpCode"),null);
  }
});

test("neutral signup success uses identical localized copy for both accepted responses and never syncs a preference",async()=>{
  for(const [code] of locales) {
    const rendered:string[]=[];
    for(let acceptedResponse=0;acceptedResponse<2;acceptedResponse++) {
      reset(code,[{ok:true,status:202,data:{status:"accepted"}}]);await submit(credentials("sign-up"));
      const copy=authCopy(catalogs[code]),tree=render("sign-up");rendered.push(html(tree));
      assert.ok(html(tree).includes(escape(copy.signUpAccepted)));assert.ok(html(tree).includes(escape(copy.signUpNeutral)));
      assert.deepEqual(posts,[{path:"/api/auth/sign-up",payload:{email:"admin-origin",password:"correct horse battery staple"}}]);
      assert.equal(forgotten,1);assert.deepEqual(navigations,[]);
    }
    assert.equal(rendered[0],rendered[1]);
  }
});

test("server-requested MFA guidance is localized and preserves code sanitation, endpoint sequence and session reset",async()=>{
  for(const [code] of locales) {
    reset(code,[{ok:false,status:401,error:"second_factor_required"},accepted,{ok:true,status:200,data:{}}]);
    await submit(credentials("sign-in"));const tree=render("sign-in"),copy=authCopy(catalogs[code]);
    for(const value of [copy.secondFactor,copy.secondFactorHint,copy.secondFactorWanted])assert.ok(html(tree).includes(escape(value)));
    input(tree,"totpCode","a1_2-3456 ");await submit(render("sign-in"));
    assert.deepEqual(posts.map(post=>post.path),["/api/auth/sign-in","/api/auth/sign-in","/api/account/locale"]);
    assert.deepEqual(posts[1].payload,{email:"admin-origin",password:"correct horse battery staple",totpCode:"123456"});
    assert.deepEqual(posts[2].payload,{locale:code});assert.equal(forgotten,1);assert.deepEqual(navigations,["/account"]);
  }
});

test("locale-save failure, retry and account continuation use local copy without English attributes or a second sign-in",async()=>{
  for(const [code] of locales) {
    reset(code,[accepted,{ok:false,status:503,error:"locale_unavailable"},{ok:true,status:200,data:{}}]);
    await submit(credentials("sign-in"));const tree=render("sign-in"),copy=authCopy(catalogs[code]);
    for(const value of [copy.localeSaveFailed,copy.continueAccount,copy.retryLocaleSave])assert.ok(html(tree).includes(escape(value)));
    assert.doesNotMatch(html(tree),/lang="en"/);assert.ok(html(tree).includes('href="/account"'));
    await submit(tree);assert.deepEqual(posts.map(post=>post.path),["/api/auth/sign-in","/api/account/locale","/api/account/locale"]);
    assert.deepEqual(posts.slice(1).map(post=>post.payload),[{locale:code},{locale:code}]);assert.deepEqual(navigations,["/account"]);
    reset(code,[accepted,{ok:false,status:403,error:"read_only_role"}]);await submit(credentials("sign-in"));
    assert.deepEqual(navigations,["/account"]);assert.equal(posts.length,2);
  }
});

test("working copy and disabled controls stay localized while the same request is pending",async()=>{
  let finish!:(reply:Reply)=>void;const pending=new Promise<Reply>(resolve=>{finish=resolve;});
  reset("ar",[pending]);const sending=submit(credentials("sign-up"));
  await Promise.resolve();const working=render("sign-up"),copy=authCopy(catalogs.ar);
  assert.ok(html(working).includes(escape(copy.submitting)));
  assert.equal(find(working,node=>node.props?.type==="submit")?.props.disabled,true);
  await submit(working);assert.equal(posts.length,1);finish({ok:false,status:503,error:"auth_unavailable"});await sending;
  assert.ok(html(render("sign-up")).includes(escape(copy.serviceUnavailable)));
});
