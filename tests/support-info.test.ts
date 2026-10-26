import { test, after } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync, writeFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import esbuild from "esbuild";
import { PreseasonRepository, type Database, type Statement } from "../lib/preseason/repository.ts";
import { launchPricing, type BoardRow } from "../lib/preseason/rules.ts";
import { resolveSupportRecipient, companySupportPath, companyProfilePath, type PublicBusinessBoard } from "../lib/business/support-info.ts";
import { locales, type Locale } from "../lib/i18n/locales.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { supportInfoCopy } from "../lib/i18n/support-info.ts";

const name='Česká & شركة <script>alert("name")</script>';
const slug='firma ž/東京?x=1#část%';
const row:BoardRow={id:"persisted-company",slug,name,country:"CZ",sector:"Technology",summary:"",
  website:null,verification:"verified",rankingEligible:true,rank:1,supportMinor:2500,attainedAt:10};
const logo={contentPath:"/api/brand-assets/approved-real-logo",width:128,height:64};
let locale:Locale="cs",boardReads=0,logoReads:string[]=[];
let boardSource:()=>Promise<PublicBusinessBoard>=async()=>({state:"ready",rows:[row]});
const globals=globalThis as unknown as Record<string,unknown>;
const previous=globals.__supportInfoHarness;
globals.__supportInfoHarness={
  async board(){boardReads++;return boardSource();},
  async language(){return {locale,dir:locale==="ar"?"rtl":"ltr",t:catalogs[locale]};},
  async logo(id:string){logoReads.push(id);return logo;},
};
const temp:string[]=[];
after(()=>{for(const file of temp)unlinkSync(file);globals.__supportInfoHarness=previous;});
async function load(source:string,exported="default") {
  const built=await esbuild.build({stdin:{contents:`export {${exported} as render} from ${JSON.stringify("./"+source)};`,resolveDir:process.cwd()},
    bundle:true,write:false,format:"esm",platform:"node",target:"es2022",jsx:"automatic",tsconfig:"tsconfig.json",
    external:["react","react/jsx-runtime"],plugins:[{name:"support-route-boundaries",setup(build){
      build.onResolve({filter:/^(@\/lib\/(preseason\/runtime|business\/server|i18n\/server|auth\/viewer)|next\/navigation)$/},args=>({path:args.path,namespace:"support-harness"}));
      build.onResolve({filter:/^(@\/components\/(share-card-actions|ui\/table)|\.\/podium-preview|\.\/empty-board-action)$/},()=>({path:"unused",namespace:"support-harness"}));
      build.onLoad({filter:/.*/,namespace:"support-harness"},args=>({loader:"js",contents:
        args.path.includes("preseason/runtime")?"export const publicBoard=()=>globalThis.__supportInfoHarness.board();"
        :args.path.includes("business/server")?"export const readPublicLogoFor=id=>globalThis.__supportInfoHarness.logo(id);export const readPublicCompanyProfile=async()=>({whyHere:'',about:'',links:[],entry:null,hidden:false});export const isProfileReviewer=async()=>false;export const readBestRankFor=async()=>null;"
        :args.path.includes("auth/viewer")?"export const readViewer=async()=>null;"
        :args.path.includes("i18n/server")?"export const getLanguage=()=>globalThis.__supportInfoHarness.language();"
        :args.path==="next/navigation"?'export function notFound(){throw new Error("NEXT_NOT_FOUND");}'
        :"export const ShareCardActions=()=>null,PodiumPreview=()=>null,EmptyBoardAction=()=>null,Table=()=>null,TableHeader=()=>null,TableBody=()=>null,TableRow=()=>null,TableHead=()=>null,TableCell=()=>null;"}));
    }}]});
  const file=path.resolve(`.support-info-route-${process.pid}-${temp.length}.mjs`);writeFileSync(file,built.outputFiles[0].text);temp.push(file);
  return (await import(pathToFileURL(file).href)).render as (props?:unknown)=>Promise<React.ReactElement>;
}
const recipientPage=await load("app/companies/[slug]/support/page.tsx");
const profilePage=await load("app/companies/[slug]/page.tsx");
const generalPage=await load("app/support/page.tsx");
const disclosure=await load("components/sponsored-board.tsx","SponsoredDisclosure");
async function materialize(node:React.ReactNode):Promise<React.ReactNode> {
  if(Array.isArray(node))return Promise.all(node.map(materialize));
  if(!React.isValidElement<{children?:React.ReactNode}>(node))return node;
  if(typeof node.type==="function"&&node.type.constructor.name==="AsyncFunction")
    return materialize(await (node.type as (props:unknown)=>Promise<React.ReactNode>)(node.props));
  const children=await materialize(node.props.children);
  return Array.isArray(children)?React.cloneElement(node,{},...children):React.cloneElement(node,{},children);
}
const markup=async(element:React.ReactElement)=>renderToStaticMarkup(await materialize(element));
function reset(rows:readonly BoardRow[]=[row],state:"ready"|"unavailable"="ready") {
  locale="cs";boardReads=0;logoReads=[];boardSource=async()=>({state,rows});
}
const props=(selected=slug)=>({params:Promise.resolve({slug:selected}),
  searchParams:Promise.resolve({companyId:"rival",name:"FORGED RECIPIENT",amount:"999999",recipient:"person"})});
const escape=(value:string)=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;");

test("the actual recipient route resolves the exact public row, ignores query identities and escapes its name",async()=>{
  reset([row,{...row,id:"rival",slug:"rival",name:"Rival"}]);
  const html=await markup(await recipientPage(props()));
  assert.equal(boardReads,1);assert.deepEqual(logoReads,[row.id]);
  assert.ok(html.includes(`<bdi translate="no">${escape(name)}</bdi>`));
  assert.ok(html.includes(`href="${companyProfilePath(slug)}"`));
  assert.ok(html.includes('src="'+logo.contentPath+'"'));assert.ok(html.includes('width="128"'));
  assert.doesNotMatch(html,/<script|FORGED RECIPIENT|999999|Rival|<form|<button|checkout|payment_orders/);
  assert.ok(html.includes(escape(supportInfoCopy("cs").status)));
});

test("unavailable is distinct from missing, and neither reads a recipient logo or renders a pay action",async()=>{
  reset([row],"unavailable");const html=await markup(await recipientPage(props()));
  assert.ok(html.includes(escape(catalogs.cs.unavailable)));assert.deepEqual(logoReads,[]);
  assert.doesNotMatch(html,/<img|<form|<button|<bdi/);
  assert.ok(html.includes(`href="${companySupportPath(slug)}"`));
  assert.ok(html.includes(escape(catalogs.cs.retry)));assert.ok(html.includes('href="/rankings"'));
  reset();await assert.rejects(recipientPage(props("missing")),/NEXT_NOT_FOUND/);assert.deepEqual(logoReads,[]);
  reset([]);await assert.rejects(recipientPage(props()),/NEXT_NOT_FOUND/);assert.deepEqual(logoReads,[]);
});

test("encoded slugs round-trip once; guessed IDs, double encoding, names and case changes cannot select another company",async()=>{
  reset();assert.equal(new URL(companySupportPath(slug),"https://example.test").pathname,
    "/companies/"+encodeURIComponent(slug)+"/support");
  assert.equal(decodeURIComponent(companySupportPath(slug).split("/")[2]),slug);
  assert.equal(resolveSupportRecipient({state:"ready",rows:[row]},slug).state,"ready");
  for(const wrong of [row.id,name,encodeURIComponent(slug),slug.toUpperCase(),slug+"?companyId=rival"])
    await assert.rejects(recipientPage(props(wrong)),/NEXT_NOT_FOUND/);
  assert.deepEqual(logoReads,[]);
});

test("actual profile CTA and SponsoredDisclosure discover the recipient and general explanation routes",async()=>{
  reset();const profile=await markup(await profilePage(props()));
  assert.ok(profile.includes(`href="${companySupportPath(slug)}"`));
  assert.ok(profile.includes(escape(supportInfoCopy("cs").action)));
  const general=await markup(await disclosure());assert.ok(general.includes('href="/support"'));
  assert.ok(general.includes(escape(supportInfoCopy("cs").title)));
  assert.ok(general.includes('href="/policies/commercial"'));
});

test("both actual pages render complete standalone copy for all 20 locales, with no enabled payment controls",async()=>{
  reset();const english=supportInfoCopy("en");
  assert.deepEqual(supportInfoCopy("unsupported"),english);assert.deepEqual(supportInfoCopy(null),english);
  for(const [code] of locales) {
    locale=code;const copy=supportInfoCopy(code);
    assert.deepEqual(Object.keys(copy),Object.keys(english));
    for(const [key,value] of Object.entries(copy)){assert.ok(value.trim());if(code!=="en")assert.notEqual(value,english[key as keyof typeof copy]);}
    const general=await markup(await generalPage()),recipient=await markup(await recipientPage(props()));
    for(const html of [general,recipient]) {
      assert.ok(html.includes(`lang="${code}"`));assert.ok(html.includes(`dir="${code==="ar"?"rtl":"ltr"}"`));
      for(const key of ["intro","status","rule","limits","readOnly"] as const)assert.ok(html.includes(escape(copy[key])),code+":"+key);
      assert.doesNotMatch(html,/<form|<button|<input|stripe|\/api\/payments/);
    }
    assert.ok(general.includes('href="/rankings"'));assert.ok(recipient.includes(escape(name)));
  }
});

function persistedBoard() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync("drizzle/"+file,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    assert.match(query,/^SELECT /,"public board must only read");
    return {bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
      async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};}};
  }
  const db:Database={prepare,async batch<T>(statements:Statement[]){return Promise.all(statements.map(s=>s.all<T>()));}};
  sql.prepare("INSERT INTO pricing_versions VALUES (?,?,?,?,?)").run(launchPricing.id,"preseason",JSON.stringify(launchPricing),1,1);
  const ordinals={live:0,test:0};
  for(const id of ["live","rival","unverified","ineligible","zero","refunded","test-only"]) {
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,verification,ranking_eligible,created_at)
      VALUES (?,?,?,?,?,?,'CZ','Technology',?,?,1)`).run(id,id,id,id,id,id+".test",id==="unverified"?"pending":"verified",id==="ineligible"?0:1);
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at)
      VALUES (?,'business',?,?,'CZ','Technology','active','published','verified','clear',1,1,1)`).run(id,id,id);
    sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(id,id);
    if(id==="zero")continue;
    sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,created_at,expires_at)
      VALUES (?,?,?,'preseason',?,'entry',2500,2500,'EUR',?,'founding-ten',1,1000)`).run("order-"+id,id,id,id==="test-only"?"test":"live",launchPricing.id);
    sql.prepare(`INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,occurred_at,recorded_at,payload_hash)
      VALUES (?,?,?,1,?,2500,?,10,10,'hash')`).run("event-"+id,"provider-"+id,"order-"+id,id==="refunded"?"refunded":"confirmed",id==="refunded"?2500:0);
    // The board lists only companies holding a live founding entry (a fully refunded company's was removed).
    if(id!=="refunded"){
      const mode=id==="test-only"?"test":"live";
      sql.prepare("INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten) VALUES (?,'preseason',?,?,1,?,1)")
        .run(id,mode,++ordinals[mode],"order-"+id);
    }
  }
  sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at)
    VALUES ('person','person','person','Person','CZ','Other','active','published','verified','clear',1,1,1)`).run();
  return {sql,repo:new PreseasonRepository(db)};
}

test("persisted live board eligibility controls recipient discovery; the actual GET creates no money or audit writes",async()=>{
  const {sql,repo}=persistedBoard();try {
    reset();boardSource=async()=>({state:"ready",rows:await repo.board({campaignId:"preseason",mode:"live",currency:"EUR"})});
    const before=sql.prepare("SELECT total_changes() AS n").get()!.n;
    const html=await markup(await recipientPage(props("live")));assert.ok(html.includes('<bdi translate="no">live</bdi>'));
    assert.deepEqual(logoReads,["live"]);
    const board=await boardSource();assert.deepEqual(board.rows.map(r=>r.id).sort(),["live","rival"]);
    for(const excluded of ["unverified","ineligible","zero","refunded","test-only","person","missing"])
      await assert.rejects(recipientPage(props(excluded)),/NEXT_NOT_FOUND/);
    assert.equal(sql.prepare("SELECT total_changes() AS n").get()!.n,before);
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  }finally{sql.close();}
});
