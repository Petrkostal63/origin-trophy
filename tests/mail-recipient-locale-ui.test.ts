import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

type Element={props?:Record<string,unknown>};
type Reply={ok:boolean;status:number;data?:unknown;error?:string};
const hooks:unknown[]=[];
let index=0,replies:Reply[]=[],posts:{path:string;payload:unknown}[]=[],navigated:string[]=[],forgotten=0;
const globals=globalThis as unknown as Record<string,unknown>;
const previous={window:globals.window,document:globals.document,location:globals.location,harness:globals.__mailLocaleHarness};
globals.__mailLocaleHarness={
  state(value:unknown) {const slot=index++;if(hooks.length<=slot)hooks.push(value);return [hooks[slot],(next:unknown)=>{hooks[slot]=next;}];},
  async post(path:string,payload:unknown) {posts.push({path,payload});return replies.shift()??{ok:true,status:200,data:{}};},
  forget() {forgotten++;},
};
const temp:string[]=[];
after(()=>{for(const file of temp)unlinkSync(file);globals.window=previous.window;globals.document=previous.document;globals.location=previous.location;globals.__mailLocaleHarness=previous.harness;});
async function load(component:string) {
  const built=await esbuild.build({entryPoints:[path.resolve("components/"+component+".tsx")],bundle:true,write:false,
    platform:"node",format:"esm",jsx:"automatic",tsconfig:"tsconfig.json",external:["react/jsx-runtime"],plugins:[{
      name:"interactive-locale-harness",setup(build) {
        build.onResolve({filter:/^react$/},()=>({path:"react",namespace:"locale-harness"}));
        build.onResolve({filter:/^@\/lib\/client\/api$/},()=>({path:"api",namespace:"locale-harness"}));
        build.onResolve({filter:/^@\/components\/(ui\/select|site-link)$/},()=>({path:"controls",namespace:"locale-harness"}));
        build.onResolve({filter:/^lucide-react$/},()=>({path:"icons",namespace:"locale-harness"}));
        build.onLoad({filter:/.*/,namespace:"locale-harness"},args=>({contents:args.path==="react"
          ?"export const useState=v=>globalThis.__mailLocaleHarness.state(v); export const useRef=v=>({current:v});"
          :args.path==="api"?"export const apiPost=(p,v)=>globalThis.__mailLocaleHarness.post(p,v); export const forgetCsrfToken=()=>globalThis.__mailLocaleHarness.forget();"
          :"export const Select=()=>null,SelectContent=()=>null,SelectItem=()=>null,SelectTrigger=()=>null,SelectValue=()=>null,SiteLink=()=>null,Globe2=()=>null;",loader:"js"}));
      },
    }]});
  const file=path.resolve(`.mail-locale-ui-${process.pid}-${component}.mjs`);writeFileSync(file,built.outputFiles[0].text);temp.push(file);
  return import(pathToFileURL(file).href);
}
const {AuthForm}=await load("auth-form");
const {LanguagePicker}=await load("language-picker");
function reset(results:Reply[]) {
  hooks.length=0;index=0;posts=[];replies=[...results];navigated=[];forgotten=0;
  globals.window={location:{assign:(target:string)=>navigated.push(target)}};
  globals.document={cookie:""};globals.location={protocol:"https:",reload:()=>navigated.push("reload")};
}
function render(component:(props:unknown)=>Element,props:unknown) {index=0;return component(props);}
function find(element:unknown,predicate:(value:Element)=>boolean):Element|null {
  if(Array.isArray(element)) {for(const child of element){const found=find(child,predicate);if(found)return found;}return null;}
  if(!element||typeof element!=="object")return null;
  const node=element as Element;
  return predicate(node)?node:find(node.props?.children,predicate);
}
function input(tree:Element,name:string,value:string) {
  const element=find(tree,node=>node.props?.name===name)!;
  (element.props!.onChange as (event:{target:{value:string}})=>void)({target:{value}});
}
const accepted={ok:true,status:200,data:{status:"authenticated"}};
async function signIn(results:Reply[]) {
  reset(results);let tree=render(AuthForm,{mode:"sign-in",locale:"ja"});
  input(tree,"email","member@example.test");input(tree,"password","correct horse battery staple");
  tree=render(AuthForm,{mode:"sign-in",locale:"ja"});
  await (tree.props!.onSubmit as (event:{preventDefault:()=>void})=>Promise<void>)({preventDefault(){}});
  return render(AuthForm,{mode:"sign-in",locale:"ja"});
}

test("the real sign-in form syncs selected locale under the new session before navigation",async()=>{
  await signIn([accepted,{ok:true,status:200,data:{status:"updated",locale:"ja"}}]);
  assert.deepEqual(posts.map(post=>post.path),["/api/auth/sign-in","/api/account/locale"]);
  assert.deepEqual(posts[1].payload,{locale:"ja"});assert.equal(forgotten,1);assert.deepEqual(navigated,["/account"]);
  const page=readFileSync("app/sign-in/page.tsx","utf8");
  assert.match(page,/const \{locale,f:t\}=await getLanguage\(\)/);
  assert.match(page,/<AuthForm mode="sign-in" locale=\{locale\} messages=\{t\}\/>/);
});

test("failed sign-in never syncs; a locale-save failure stays honest and retries without another sign-in",async()=>{
  await signIn([{ok:false,status:401,error:"invalid_credentials"}]);assert.equal(posts.length,1);assert.deepEqual(navigated,[]);
  let tree=await signIn([accepted,{ok:false,status:503,error:"locale_unavailable"},{ok:true,status:200,data:{}}]);
  assert.deepEqual(navigated,[]);assert.ok(find(tree,node=>node.props?.role==="alert"));
  await (tree.props!.onSubmit as (event:{preventDefault:()=>void})=>Promise<void>)({preventDefault(){}});
  tree=render(AuthForm,{mode:"sign-in",locale:"ja"});
  assert.deepEqual(posts.map(post=>post.path),["/api/auth/sign-in","/api/account/locale","/api/account/locale"]);
  assert.deepEqual(navigated,["/account"]);assert.equal(find(tree,node=>node.props?.role==="alert"),null);
});

test("shared guest login succeeds without persisting preferences; anonymous/guest pickers only change their cookie",async()=>{
  await signIn([accepted,{ok:false,status:403,error:"read_only_role"}]);assert.deepEqual(navigated,["/account"]);
  reset([]);
  const tree=render(LanguagePicker,{locale:"en",label:"Language",persist:false});
  const select=find(tree,node=>typeof node.props?.onValueChange==="function")!;
  await (select.props!.onValueChange as (value:string)=>Promise<void>)("ja");
  assert.equal(posts.length,0);assert.match((globals.document as {cookie:string}).cookie,/ot-language=ja/);
  assert.deepEqual(navigated,["reload"]);
});

test("authenticated picker commits the preference before the cookie, and never hides persistence failure",async()=>{
  reset([{ok:false,status:503,error:"locale_unavailable"},{ok:true,status:200,data:{}}]);
  let tree=render(LanguagePicker,{locale:"en",label:"Language",persist:true});
  await (find(tree,node=>typeof node.props?.onValueChange==="function")!.props!.onValueChange as (value:string)=>Promise<void>)("ja");
  tree=render(LanguagePicker,{locale:"en",label:"Language",persist:true});
  assert.ok(find(tree,node=>node.props?.role==="alert"));assert.equal((globals.document as {cookie:string}).cookie,"");assert.deepEqual(navigated,[]);
  await (find(tree,node=>typeof node.props?.onValueChange==="function")!.props!.onValueChange as (value:string)=>Promise<void>)("ja");
  assert.deepEqual(posts.map(post=>post.payload),[{locale:"ja"},{locale:"ja"}]);assert.match((globals.document as {cookie:string}).cookie,/ot-language=ja/);
  assert.deepEqual(navigated,["reload"]);
});
