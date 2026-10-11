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
import { resetCopy, resetCatalogKeys } from "../lib/i18n/reset-copy.ts";
import { flows } from "../lib/i18n/flows-en.ts";

type Element={props:Record<string,unknown>};
type Reply={status:number;error?:string;data?:unknown}|Promise<Response>;
type Mode="request"|"complete";
const globals=globalThis as unknown as Record<string,unknown>;
const previous={harness:globals.__resetCopyHarness,fetch:globalThis.fetch};
let locale:Locale="en",index=0,refIndex=0,csrfCount=0;
let hooks:unknown[]=[],focused:number[]=[],replies:Reply[]=[];
let calls:string[]=[],posts:{path:string;payload:unknown;csrf:string|null}[]=[];
const temporary:string[]=[];
globals.__resetCopyHarness={
  state(value:unknown){const slot=index++;if(hooks.length<=slot)hooks.push(value);return [hooks[slot],(next:unknown)=>{hooks[slot]=next;}];},
  ref(){const slot=refIndex++;return {current:{focus:()=>focused.push(slot)}};},
  async language(){return {locale,dir:locale==="ar"?"rtl":"ltr",t:catalogs[locale]};},
};
after(()=>{for(const file of temporary)unlinkSync(file);globals.__resetCopyHarness=previous.harness;globalThis.fetch=previous.fetch;});
async function load(source:string,exports:string,extra="") {
  const built=await esbuild.build({stdin:{contents:`export {${exports}} from ${JSON.stringify("./"+source)};${extra}`,resolveDir:process.cwd()},
    bundle:true,write:false,format:"esm",platform:"node",target:"es2022",jsx:"automatic",tsconfig:"tsconfig.json",metafile:true,
    external:["react/jsx-runtime"],plugins:[{name:"reset-copy-boundaries",setup(build){
      build.onResolve({filter:/^(react|@\/lib\/i18n\/server)$/},args=>({path:args.path,namespace:"reset-copy-harness"}));
      build.onLoad({filter:/.*/,namespace:"reset-copy-harness"},args=>({loader:"js",contents:args.path==="react"
        ?"export const useState=v=>globalThis.__resetCopyHarness.state(v),useRef=()=>globalThis.__resetCopyHarness.ref();"
        :"export const getLanguage=()=>globalThis.__resetCopyHarness.language();"}));
    }}]});
  const file=path.resolve(`.reset-copy-test-${process.pid}-${temporary.length}.mjs`);writeFileSync(file,built.outputFiles[0].text);temporary.push(file);
  return {module:await import(pathToFileURL(file).href),inputs:Object.keys(built.metafile.inputs)};
}
const form=await load("components/password-reset-forms.tsx","ForgotPasswordForm,ResetPasswordForm",
  'export {forgetCsrfToken} from "./lib/client/api.ts";');
const forgotPage=await load("app/forgot-password/page.tsx","default as render");
const resetPage=await load("app/reset-password/page.tsx","default as render,metadata");
function reset(code:Locale="en",answers:Reply[]=[]) {
  locale=code;hooks=[];index=0;refIndex=0;focused=[];replies=[...answers];calls=[];posts=[];csrfCount=0;form.module.forgetCsrfToken();
  globalThis.fetch=async (input,options)=>{
    const url=String(input);calls.push(url);
    if(url==="/api/auth/csrf")return Response.json({token:`csrf-${++csrfCount}`});
    posts.push({path:url,payload:JSON.parse(String(options?.body)),csrf:new Headers(options?.headers).get("x-csrf-token")});
    const answer=replies.shift();assert.ok(answer,"a response is provided for every POST");
    if(answer instanceof Promise)return answer;
    if(answer.status===0)throw new Error("fixture network refusal");
    return Response.json(answer.error?{error:answer.error,detail:"provider-secret-fixture"}:answer.data??{status:"accepted"},{status:answer.status});
  };
}
function render(mode:Mode,initialToken="",localized=true):Element {
  index=0;refIndex=0;
  const props=localized?{copy:resetCopy(catalogs[locale])}:{};
  return mode==="request"?form.module.ForgotPasswordForm(props):form.module.ResetPasswordForm({...props,initialToken});
}
function html(tree:Element):string{return renderToStaticMarkup(tree as unknown as ReactElement);}
function find(node:unknown,predicate:(node:Element)=>boolean):Element|null {
  if(Array.isArray(node)){for(const child of node){const found=find(child,predicate);if(found)return found;}return null;}
  if(!node||typeof node!=="object")return null;const element=node as Element;
  return predicate(element)?element:find(element.props?.children,predicate);
}
function input(tree:Element,name:string,value:string){(find(tree,node=>node.props?.name===name)!.props.onChange as (event:{target:{value:string}})=>void)({target:{value}});}
async function submit(tree:Element){await (tree.props.onSubmit as (event:{preventDefault:()=>void})=>Promise<void>)({preventDefault(){}});}
function valid(mode:Mode,token=" reset-code-fixture ") {
  const tree=render(mode,token);input(tree,mode==="request"?"email":"password",mode==="request"?" user@example.test ":" new password unchanged ");return render(mode,token);
}
const esc=(value:string)=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;");
const endpoint=(mode:Mode)=>"/api/auth/password-reset/"+(mode==="request"?"request":"complete");
const alert=(tree:Element)=>html(find(tree,node=>node.props?.role==="alert")!);

test("English reset copy preserves every accepted flow value and Unicode punctuation; old form callers stay English",()=>{
  const copy=resetCopy(catalogs.en);
  for(const key of Object.keys(resetCatalogKeys) as (keyof typeof resetCatalogKeys)[])assert.equal(copy[key],flows[key],key);
  assert.equal(copy.submitting.codePointAt(copy.submitting.length-1),0x2026);
  reset("ja");assert.ok(html(render("request","",false)).includes(esc(flows.forgotCta)));
  reset("ar");assert.ok(html(render("complete","",false)).includes(esc(flows.passwordHint)));
});

test("all 20 locales supply complete meaningful reset guidance without broken Unicode or supported-language fallback",()=>{
  for(const [code] of locales){const copy=resetCopy(catalogs[code]);assert.equal(Object.keys(copy).length,23);
    for(const [key,value] of Object.entries(copy)){assert.ok(value.trim(),code+":"+key);assert.doesNotMatch(value,/\uFFFD/);}
    if(code!=="en")for(const key of ["forgotIntro","resetRequested","resetInvalid","resetDone"] as const)assert.notEqual(copy[key],resetCopy(catalogs.en)[key]);
  }
  assert.deepEqual(resetCopy(catalogs[chooseLocale("unknown")]),resetCopy(catalogs.en));
  assert.ok(!form.inputs.some(input=>/lib\/i18n\/(catalogs|en|cs|de)\.ts$/.test(input)),form.inputs.join(","));
});

test("actual reset routes render server-selected language, all labels and Arabic RTL without making requests",async()=>{
  for(const [code] of locales)for(const mode of ["request","complete"] as const){
    reset(code);const copy=resetCopy(catalogs[code]);
    const tree=mode==="request"?await forgotPage.module.render():await resetPage.module.render({searchParams:Promise.resolve({token:"public-test-code"})});
    const output=renderToStaticMarkup(tree);
    for(const value of [copy.account,copy[mode==="request"?"forgotTitle":"resetTitle"],copy[mode==="request"?"forgotIntro":"resetIntro"],
      copy[mode==="request"?"forgotCta":"resetCta"],copy[mode==="request"?"email":"newPassword"]])assert.ok(output.includes(esc(value)),code+":"+value);
    if(mode==="complete")for(const value of [copy.resetCodeLabel,copy.passwordHint])assert.ok(output.includes(esc(value)));
    assert.ok(output.includes(`lang="${code}"`));assert.ok(output.includes(`dir="${code==="ar"?"rtl":"ltr"}"`));
    if(code!=="en")assert.doesNotMatch(output,/lang="en"/);assert.deepEqual(calls,[]);
  }
});

test("the actual reset route rejects token arrays, retains no-referrer, and escapes the decoded URL token only into its input",async()=>{
  assert.deepEqual(resetPage.module.metadata,{referrer:"no-referrer"});
  const unsafe='code\"><script>fixture</script>&';
  const token=new URL("https://example.invalid/reset-password?token="+encodeURIComponent(unsafe)).searchParams.get("token")!;
  for(const raw of [undefined,["first","second"],token]){
    reset("ar");const tree=await resetPage.module.render({searchParams:Promise.resolve({token:raw,locale:"en"})});
    const output=renderToStaticMarkup(tree),wanted=typeof raw==="string"?raw:"";
    assert.ok(output.includes('name="token"'));assert.ok(output.includes(`value="${esc(wanted)}"`));
    assert.doesNotMatch(output,/<script>|href="[^"]*token=|lang="en"/);assert.deepEqual(calls,[]);
    if(wanted)assert.equal(output.split(esc(wanted)).length-1,1,"the token appears only as its input value");
  }
});

test("request validation focuses the empty email, marks feedback accessibly, clears it on edit and spends no request",async()=>{
  for(const [code] of locales){reset(code);await submit(render("request"));const tree=render("request");
    assert.ok(alert(tree).includes(esc(resetCopy(catalogs[code]).emailRequired)));assert.deepEqual(focused,[0]);assert.deepEqual(calls,[]);
    const field=find(tree,node=>node.props?.name==="email")!;assert.equal(field.props["aria-invalid"],true);assert.equal(field.props["aria-describedby"],"forgot-error");
    input(tree,"email","  user@example.test  ");assert.equal(find(render("request"),node=>node.props?.role==="alert"),null);
  }
});

test("known and unknown addresses receive identical localized neutral success with one trimmed-email request and no authentication",async()=>{
  for(const [code] of locales){const outputs:string[]=[];
    for(const email of ["known@example.test","unknown@example.test"]){
      reset(code,[{status:202,data:{status:"reset_requested"}}]);const tree=render("request");input(tree,"email","  "+email+"  ");await submit(render("request"));
      const output=html(render("request"));outputs.push(output);const copy=resetCopy(catalogs[code]);
      assert.ok(output.includes(esc(copy.resetRequested)));assert.ok(output.includes(esc(copy.signInCta)));assert.ok(output.includes('href="/sign-in"'));
      assert.doesNotMatch(output,/name="email"|provider-secret-fixture/);
      assert.deepEqual(calls,["/api/auth/csrf",endpoint("request")]);assert.deepEqual(posts,[{path:endpoint("request"),payload:{email},csrf:"csrf-1"}]);
    }
    assert.equal(outputs[0],outputs[1]);
  }
});

test("request service outages, offline, rate limits and genuine refusals display local copy without leaking provider details or retrying",async()=>{
  for(const [code] of locales)for(const [status,error,key] of [[503,"capability_unavailable","mailDeferred"],[429,"rate_limited","rateLimited"],
    [0,"network_error","offline"],[403,"forbidden","genericFailure"]] as const){
    reset(code,[{status,error}]);await submit(valid("request"));const tree=render("request");
    assert.ok(alert(tree).includes(esc(resetCopy(catalogs[code])[key])));assert.doesNotMatch(alert(tree),/provider-secret-fixture|user@example.test/);
    assert.equal(posts.length,1);assert.deepEqual(calls,["/api/auth/csrf",endpoint("request")]);
  }
});

test("reset validation preserves focus, editable tokens, the 12-character floor, raw passwords and token-only trimming",async()=>{
  for(const [code] of locales){
    reset(code,[{status:200,data:{status:"reset"}}]);const copy=resetCopy(catalogs[code]);await submit(render("complete"));
    let tree=render("complete");assert.ok(alert(tree).includes(esc(copy.resetInvalid)));assert.deepEqual(focused,[0]);assert.deepEqual(calls,[]);
    assert.equal(find(tree,node=>node.props?.name==="token")?.props["aria-invalid"],true);assert.ok(alert(tree).includes('href="/forgot-password"'));
    input(tree,"token","  reset-code-fixture  ");tree=render("complete");assert.equal(find(tree,node=>node.props?.role==="alert"),null);
    input(tree,"password","12345678901");await submit(render("complete"));tree=render("complete");
    assert.ok(alert(tree).includes(esc(copy.passwordTooShort)));assert.deepEqual(focused,[0,1]);assert.deepEqual(calls,[]);
    const password=find(tree,node=>node.props?.name==="password")!;assert.equal(password.props.minLength,12);assert.equal(password.props.autoComplete,"new-password");
    assert.equal(password.props["aria-invalid"],true);assert.equal(password.props["aria-describedby"],"reset-error reset-hint");
    input(tree,"password"," 1234567890 ");await submit(render("complete"));
    assert.deepEqual(posts,[{path:endpoint("complete"),payload:{token:"reset-code-fixture",password:" 1234567890 "},csrf:"csrf-1"}]);
    const output=html(render("complete"));assert.ok(output.includes(esc(copy.resetDone)));assert.ok(output.includes('href="/sign-in"'));
    assert.doesNotMatch(output,/reset-code-fixture|1234567890|name="password"/);
  }
});

test("one localized refusal covers dead reset links; completion rate/offline/unknown errors and success keep existing status boundaries",async()=>{
  for(const [code] of locales)for(const [status,error,key,invalid] of [[400,"reset_failed","resetInvalid",true],[429,"rate_limited","rateLimited",false],
    [0,"network_error","offline",false],[400,"invalid_request","genericFailure",false],[503,"auth_unavailable","genericFailure",false]] as const){
    reset(code,[{status,error}]);await submit(valid("complete"));const tree=render("complete");const output=alert(tree);
    assert.ok(output.includes(esc(resetCopy(catalogs[code])[key])));assert.doesNotMatch(output,/provider-secret-fixture|reset-code-fixture|password unchanged/);
    assert.equal(output.includes('href="/forgot-password"'),invalid);assert.equal(posts.length,1);
    assert.deepEqual(calls,["/api/auth/csrf",endpoint("complete")]);
    input(tree,"token","new-code");assert.equal(find(render("complete"),node=>node.props?.role==="alert"),null);
  }
});

test("both forms localize pending work, disable inputs and prevent a second request until the current response arrives",async()=>{
  for(const mode of ["request","complete"] as const){
    let finish!:(reply:Response)=>void;const pending=new Promise<Response>(resolve=>{finish=resolve;});
    reset("ar",[pending]);const sending=submit(valid(mode));
    for(let spin=0;posts.length===0&&spin<10;spin++)await new Promise<void>(resolve=>setImmediate(resolve));
    const tree=render(mode);assert.ok(html(tree).includes(esc(resetCopy(catalogs.ar).submitting)));
    assert.equal(find(tree,node=>node.props?.type==="submit")?.props.disabled,true);
    for(const name of mode==="request"?["email"]:["token","password"])assert.equal(find(tree,node=>node.props?.name===name)?.props.disabled,true);
    await submit(tree);assert.equal(posts.length,1);finish(Response.json({status:"accepted"},{status:mode==="request"?202:200}));await sending;
    assert.ok(html(render(mode)).includes(esc(resetCopy(catalogs.ar)[mode==="request"?"resetRequested":"resetDone"])));
  }
});

test("the real CSRF client retries exactly once only for csrf_failed and keeps the reset payload fixed",async()=>{
  for(const mode of ["request","complete"] as const)for(const secondFails of [false,true]){
    reset("cs",[{status:403,error:"csrf_failed"},secondFails?{status:403,error:"csrf_failed"}:{status:mode==="request"?202:200}]);
    await submit(valid(mode));assert.deepEqual(calls,["/api/auth/csrf",endpoint(mode),"/api/auth/csrf",endpoint(mode)]);
    assert.equal(posts.length,2);assert.deepEqual(posts[0].payload,posts[1].payload);assert.deepEqual(posts.map(post=>post.csrf),["csrf-1","csrf-2"]);
    if(secondFails){assert.ok(alert(render(mode)).includes(esc(resetCopy(catalogs.cs).genericFailure)));assert.doesNotMatch(alert(render(mode)),/csrf_failed|provider-secret-fixture/);}
  }
});
