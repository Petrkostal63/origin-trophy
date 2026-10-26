import { test, after } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import { viewOf, type BusinessDraft, type BusinessDraftView } from "../lib/business/onboarding.ts";
import { flows as en } from "../lib/i18n/flows-en.ts";
import { flowsFor } from "../lib/i18n/flows.ts";

/**
 * The Business application form, driven rather than rendered once: type into the
 * fields, leave them, press the buttons. Hooks are replaced by a small harness
 * (the same approach as `mail-recipient-locale-ui.test.ts`) so the component
 * runs as a plain function and its element tree can be read after each event.
 *
 * What is pinned here is the behaviour the founder asked for: pasted addresses
 * are tidied when the field is left, an already confirmed work email is not
 * asked for again, and editing a confirmed detail shuts submission until it is
 * confirmed again.
 */
type El={type?:unknown;props?:Record<string,unknown>};
type Reply={ok:boolean;status:number;data?:unknown;error?:string;field?:string};
const hooks:unknown[]=[];
let index=0,posts:{path:string;payload:Record<string,unknown>}[]=[],replies:Reply[]=[];
const globals=globalThis as unknown as Record<string,unknown>;
const previous=globals.__formHarness;
globals.__formHarness={
  state(value:unknown) {
    const slot=index++;
    if(hooks.length<=slot)hooks.push(value);
    const set=(next:unknown)=>{hooks[slot]=typeof next==="function"?(next as (v:unknown)=>unknown)(hooks[slot]):next;};
    return [hooks[slot],set];
  },
  async post(path:string,payload:Record<string,unknown>) {
    posts.push({path,payload});return replies.shift()??{ok:true,status:200,data:{}};
  },
  async get() {return {ok:false,status:0,error:"network_error"};},
};
const temp:string[]=[];
after(()=>{for(const file of temp)unlinkSync(file);globals.__formHarness=previous;});

async function load() {
  const built=await esbuild.build({entryPoints:[path.resolve("components/business-application-form.tsx")],
    bundle:true,write:false,platform:"node",format:"esm",jsx:"automatic",tsconfig:"tsconfig.json",
    external:["react/jsx-runtime"],plugins:[{name:"form-harness",setup(build) {
      build.onResolve({filter:/^react$/},()=>({path:"react",namespace:"form-harness"}));
      build.onResolve({filter:/^@\/lib\/client\/api$/},()=>({path:"api",namespace:"form-harness"}));
      build.onLoad({filter:/.*/,namespace:"form-harness"},args=>({loader:"js",contents:args.path==="react"
        ?"export const useState=v=>globalThis.__formHarness.state(v);"
        :"export const apiPost=(p,v)=>globalThis.__formHarness.post(p,v); export const apiGet=()=>globalThis.__formHarness.get();"}));
    }}]});
  const file=path.resolve(`.business-form-interactive-${process.pid}.mjs`);
  writeFileSync(file,built.outputFiles[0].text);temp.push(file);
  return import(pathToFileURL(file).href);
}
const {BusinessApplicationForm}=await load();

function reset(replyList:Reply[]=[]) {hooks.length=0;index=0;posts=[];replies=[...replyList];}
function render(props:unknown):El {index=0;return BusinessApplicationForm(props);}
function find(element:unknown,predicate:(node:El)=>boolean):El|null {
  if(Array.isArray(element)) {for(const child of element){const found=find(child,predicate);if(found)return found;}return null;}
  if(!element||typeof element!=="object")return null;
  const node=element as El;
  return predicate(node)?node:find(node.props?.children,predicate);
}
function text(element:unknown):string {
  if(Array.isArray(element))return element.map(text).join("");
  if(typeof element==="string"||typeof element==="number")return String(element);
  if(!element||typeof element!=="object")return "";
  return text((element as El).props?.children);
}
const named=(tree:El,name:string)=>find(tree,node=>node.props?.name===name)!;
const buttonWith=(tree:El,label:string)=>find(tree,node=>node.type==="button"&&text(node)===label)!;
const has=(tree:El,message:string)=>find(tree,node=>text(node).includes(message))!==null;
function type(tree:El,name:string,value:string) {
  (named(tree,name).props!.onChange as (event:{target:{value:string}})=>void)({target:{value}});
}
function leave(tree:El,name:string) {(named(tree,name).props!.onBlur as ()=>void)();}
function tick(tree:El,name:string,checked:boolean) {
  (named(tree,name).props!.onChange as (event:{target:{checked:boolean}})=>void)({target:{checked}});
}

const draftOf=(overrides:Partial<BusinessDraft>={}):BusinessDraftView=>viewOf({
  id:"draft-1",accountId:"account-1",legalName:"Acme s.r.o.",registrationNumber:"12345678",displayName:"Acme",
  domain:"acme.test",workEmail:"owner@acme.test",country:"CZ",sector:"Software",website:"https://acme.test",summary:"",
  attestedAt:1_700_000_000_000,attestationVersion:"v1",
  workEmailState:"verified",workEmailVerifiedAt:2,manualReviewReason:null,
  claimGenerationId:"generation-1",claimTokenId:null,submittedAt:null,companyId:null,
  revision:1,createdAt:1,updatedAt:1,...overrides,
});

test("an already confirmed work email is not asked for again",()=>{
  reset();
  const tree=render({initialDraft:draftOf()});
  assert.ok(has(tree,en.claimAlreadyVerified));
  assert.equal(buttonWith(tree,en.claimSend)??null,null,"no send-confirmation control once confirmed");
  assert.equal(has(tree,en.manualTitle),false,"nor the manual-review alternative");
  assert.equal(has(tree,en.claimVerified),true);
  // The confirmed details say so, and say what changing them costs.
  assert.equal(text(find(tree,node=>node.type==="label"&&text(node).includes(en.domain))).includes(en.claimVerifiedField),true);
  assert.equal(text(find(tree,node=>node.type==="label"&&text(node).includes(en.workEmail))).includes(en.claimVerifiedField),true);
});

test("an unconfirmed claim still offers to send the confirmation",()=>{
  reset();
  const tree=render({initialDraft:draftOf({workEmailState:"unverified",workEmailVerifiedAt:null})});
  assert.ok(buttonWith(tree,en.claimSend));
  assert.equal(buttonWith(tree,en.claimSend).props!.disabled,false);
  assert.equal(has(tree,en.claimAlreadyVerified),false);
});

test("editing a confirmed detail shuts submission until it is confirmed again",()=>{
  reset();
  const draft=draftOf();
  let tree=render({initialDraft:draft});
  tick(tree,"termsAccepted",true);
  tree=render({initialDraft:draft});
  assert.equal(buttonWith(tree,en.submitCta).props!.disabled,false,"ready, confirmed and terms accepted");
  assert.equal(has(tree,en.submitNeedsReverify),false);

  // Retyping the same domain in another shape is not an edit.
  type(tree,"domain","https://WWW.Acme.test/");
  tree=render({initialDraft:draft});
  assert.equal(buttonWith(tree,en.submitCta).props!.disabled,false);

  // A different domain is: submission is shut and the reason is beside it.
  type(tree,"domain","other.test");
  tree=render({initialDraft:draft});
  assert.equal(buttonWith(tree,en.submitCta).props!.disabled,true);
  assert.ok(has(tree,en.submitNeedsReverify));
  assert.ok(has(tree,en.claimEditedReverify));
  // The confirmation goes to the SAVED address, so sending is shut until saved.
  assert.equal(buttonWith(tree,en.claimSend).props!.disabled,true);
  assert.ok(has(tree,en.claimEditedSaveFirst));

  // Putting it back re-opens submission.
  type(tree,"domain","acme.test");
  tree=render({initialDraft:draft});
  assert.equal(buttonWith(tree,en.submitCta).props!.disabled,false);
  assert.equal(has(tree,en.submitNeedsReverify),false);

  // The same for the work email.
  type(tree,"workEmail","someone.else@acme.test");
  tree=render({initialDraft:draft});
  assert.equal(buttonWith(tree,en.submitCta).props!.disabled,true);
});

test("pasted addresses are tidied when the field is left, and sent tidied",async()=>{
  const saved={ok:true,status:200,data:{draft:draftOf({workEmailState:"unverified",workEmailVerifiedAt:null})}} as Reply;
  reset([saved,saved,saved]);
  // Leaving a field also saves it; let that save finish before the next step.
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  const draft=draftOf({workEmailState:"unverified",workEmailVerifiedAt:null,domain:null,workEmail:null,website:null,
    attestedAt:null,attestationVersion:null});
  let tree=render({initialDraft:draft});
  type(tree,"domain","  https://WWW.Acme.test/about?x=1 ");
  tree=render({initialDraft:draft});
  leave(tree,"domain");
  await settle();
  tree=render({initialDraft:draft});
  assert.equal(named(tree,"domain").props!.value,"acme.test");

  type(tree,"website","acme.test/team");
  tree=render({initialDraft:draft});
  leave(tree,"website");
  await settle();
  tree=render({initialDraft:draft});
  assert.equal(named(tree,"website").props!.value,"https://acme.test/team");

  // What is sent is tidied even if the field was never left.
  type(tree,"domain","https://www.Acme.test/");
  type(tree,"website","www.acme.test");
  tree=render({initialDraft:draft});
  const form=find(tree,node=>node.type==="form"&&typeof node.props?.onSubmit==="function")!;
  await (form.props!.onSubmit as (event:{preventDefault:()=>void})=>Promise<void>)({preventDefault(){}});
  // Leaving a field saves on its own now; the explicit save is the last post.
  const sent=posts.findLast(post=>post.path==="/api/business/application");
  assert.ok(sent);
  const fields=sent.payload.fields as Record<string,unknown>;
  assert.equal(fields.domain,"acme.test");
  assert.equal(fields.website,"https://www.acme.test");
});

test("the domain and website fields show format placeholders and guidance",()=>{
  reset();
  const tree=render({initialDraft:null});
  assert.equal(named(tree,"domain").props!.placeholder,"example.com");
  assert.equal(named(tree,"website").props!.placeholder,"https://www.example.com");
  assert.equal(named(tree,"workEmail").props!.placeholder,"name@example.com");
  assert.equal(named(tree,"website").props!.type,"text","a bare example.com must not be refused by the browser");
  assert.ok(has(tree,en.domainHint));
  assert.ok(has(tree,en.websiteHint));
});

test("a refused domain or website is explained with its own example, in Czech too",async()=>{
  const cs=flowsFor("cs");
  reset([{ok:false,status:400,error:"invalid_field",field:"domain"}]);
  const draft=draftOf({workEmailState:"unverified",workEmailVerifiedAt:null});
  let tree=render({initialDraft:draft,messages:cs});
  const form=find(tree,node=>node.type==="form"&&typeof node.props?.onSubmit==="function")!;
  await (form.props!.onSubmit as (event:{preventDefault:()=>void})=>Promise<void>)({preventDefault(){}});
  tree=render({initialDraft:draft,messages:cs});
  assert.ok(has(tree,cs.fieldInvalidDomain));
  assert.equal(has(tree,en.fieldInvalidDomain),false);
  assert.ok(has(tree,cs.domainHint));
  assert.ok(has(tree,cs.legalName));
});

test("missing fields are listed by their on-screen names, in the visitor's language",()=>{
  const cs=flowsFor("cs");
  reset();
  const draft=draftOf({workEmailState:"unverified",workEmailVerifiedAt:null,legalName:null,sector:null});
  const tree=render({initialDraft:draft,messages:cs});
  assert.ok(has(tree,`${cs.missing} ${cs.legalName}, ${cs.sector}`));
  assert.equal(has(tree,"legalName"),false,"no raw field key is shown to the person");
});

test("what still blocks submitting is listed item by item, each a jump to where it is fixed",()=>{
  reset();
  const draft=draftOf({workEmailState:"unverified",workEmailVerifiedAt:null,attestedAt:null,attestationVersion:null,sector:""});
  const tree=render({initialDraft:draft});
  const steps=find(tree,node=>node.type==="ul"&&node.props?.className==="flow-missing")!;
  assert.ok(steps,"the list is shown");
  const labels=text(steps);
  for(const expected of [en.submitNeedsAttestation,en.submitNeedsWorkEmail,en.termsRequired])
    assert.ok(labels.includes(expected),expected);
  assert.equal(has(tree,en.submitBlocked),false,"no generic line any more");
  reset();
  const ready=render({initialDraft:draftOf()});
  const left=text(find(ready,node=>node.type==="ul"&&node.props?.className==="flow-missing"));
  assert.equal(left,en.termsRequired,"a ready application only waits for the terms");
});
