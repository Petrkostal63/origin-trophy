import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { GATE_PATHS, accessGateVerdict, accessTeamHost, verifyAccessGate } from "../scripts/verify-access-gate.ts";

/**
 * While the site is founder-only, "is it really behind the founder's Access?"
 * is checked from outside after every deployment (docs/DEPLOYMENT.md). The check
 * fails closed: only a redirect into the founder's own Access team login, or to
 * Access's /cdn-cgi/access/ path on the same host, counts as gated. These tests
 * pin that reading, so a check that passes means what it says.
 */
const HOST=new URL("https://origin-trophy.petrko63.workers.dev/");
const at=(path:string)=>new URL(path,HOST);
const TEAM="origintrophy.cloudflareaccess.com";
const LOGIN="https://origintrophy.cloudflareaccess.com/cdn-cgi/access/login/origin-trophy.petrko63.workers.dev?kid=abc";
const verdict=(path:string,status:number,location:string|null)=>accessGateVerdict(at(path),status,location,TEAM);

test("only a redirect into the founder's own Access team counts as gated",()=>{
  assert.equal(verdict("/",302,LOGIN).ok,true);
  assert.equal(verdict("/join",303,LOGIN).ok,true);
  assert.equal(verdict("/",302,"/cdn-cgi/access/login/origin-trophy.petrko63.workers.dev").ok,true);
  assert.equal(verdict("/",302,"https://origin-trophy.petrko63.workers.dev/cdn-cgi/access/login/x").ok,true);
});

test("another Access team's login is not the founder's gate",()=>{
  for(const location of [
    "https://other-team.cloudflareaccess.com/cdn-cgi/access/login/origin-trophy.petrko63.workers.dev",
    "https://origintrophy2.cloudflareaccess.com/cdn-cgi/access/login/x",
    "https://x.origintrophy.cloudflareaccess.com/cdn-cgi/access/login/x",
  ]) {
    const result=verdict("/",302,location);
    assert.equal(result.ok,false,location);
    assert.match(result.detail,/another Access team/,location);
  }
});

test("anything else counts as reachable",()=>{
  const cases:[number,string|null,string][]=[
    [200,null,"the application answered"],
    [403,null,"a refusal that may come from the application"],
    [401,null,"an unexplained 401"],
    [404,null,"a missing page is still an answer"],
    [500,null,"an error is still an answer"],
    [302,null,"a redirect with no Location"],
    [302,"https://origin-trophy.petrko63.workers.dev/sign-in","the application's own redirect"],
    [302,"/sign-in","a relative application redirect"],
    [302,"http://origintrophy.cloudflareaccess.com/cdn-cgi/access/login/x","the team's login over plain http"],
    [302,"https://origintrophy.cloudflareaccess.com.evil.example/login","a look-alike host"],
    [302,"https://cloudflareaccess.com.evil.example/login","another look-alike host"],
    [302,"https://evil.example/cdn-cgi/access/login/x","an Access-looking path on another host"],
  ];
  for(const [status,location,why] of cases)
    assert.equal(verdict("/",status,location).ok,false,why);
});

test("the team is required and must be exactly one team",()=>{
  assert.equal(accessTeamHost("origintrophy"),TEAM);
  assert.equal(accessTeamHost(TEAM),TEAM);
  for(const team of [undefined,"","cloudflareaccess.com",".cloudflareaccess.com","a.b","OriginTrophy","-x",
    "origintrophy.cloudflareaccess.com.evil.example"])
    assert.throws(()=>accessTeamHost(team),/--team/,String(team));
});

test("the check covers a page, the form API, a signed-in page and a static asset, all real",()=>{
  assert.deepEqual([...GATE_PATHS],["/","/api/auth/csrf","/sign-in","/brand/ot-mark.svg"]);
  // Each path exists, so a pass is never an accident of a 404 page.
  assert.ok(existsSync("app/page.tsx"));
  assert.ok(existsSync("app/api/auth/csrf/route.ts"));
  assert.ok(existsSync("app/sign-in/page.tsx"));
  assert.ok(existsSync("public/brand/ot-mark.svg"));
});

test("every path is requested anonymously, without following redirects, and one leak fails the check",async()=>{
  const seen:{url:string;init:RequestInit|undefined}[]=[];
  const gated:typeof fetch=async(input,init)=>{
    seen.push({url:String(input),init});
    return new Response(null,{status:302,headers:{location:LOGIN}});
  };
  const all=await verifyAccessGate("https://origin-trophy.petrko63.workers.dev","origintrophy",gated);
  assert.deepEqual(all.map(result=>result.ok),GATE_PATHS.map(()=>true));
  assert.deepEqual(seen.map(request=>new URL(request.url).pathname),[...GATE_PATHS]);
  for(const {init} of seen) {
    assert.equal(init?.redirect,"manual");
    assert.equal(init?.credentials,"omit");
    assert.equal(new Headers(init?.headers).get("cookie"),null);
  }

  // Gated, but by somebody else's team: not a pass.
  const otherTeam=await verifyAccessGate("https://origin-trophy.petrko63.workers.dev","someone-else",gated);
  assert.ok(otherTeam.every(result=>!result.ok));

  // The asset router answering directly is exactly the leak this check exists for.
  const assetLeak:typeof fetch=async input=>new URL(String(input)).pathname==="/brand/ot-mark.svg"
    ?new Response("<svg/>",{status:200}):new Response(null,{status:302,headers:{location:LOGIN}});
  const leaked=await verifyAccessGate("https://origin-trophy.petrko63.workers.dev","origintrophy",assetLeak);
  assert.deepEqual(leaked.filter(result=>!result.ok).map(result=>result.path),["/brand/ot-mark.svg"]);

  // A network failure is not a pass.
  const offline:typeof fetch=async()=>{ throw new Error("getaddrinfo ENOTFOUND"); };
  const unknown=await verifyAccessGate("https://origin-trophy.petrko63.workers.dev","origintrophy",offline);
  assert.ok(unknown.every(result=>!result.ok));
});

test("it takes a bare https origin and a team, and nothing else",async()=>{
  const never:typeof fetch=async()=>{ throw new Error("must not be called"); };
  for(const origin of ["http://origin-trophy.petrko63.workers.dev","https://origintrophy.com/join","origintrophy.com",""])
    await assert.rejects(verifyAccessGate(origin,"origintrophy",never),/https origin/,origin||"(empty)");
  await assert.rejects(verifyAccessGate("https://origin-trophy.petrko63.workers.dev",undefined,never),/--team/);
  // A trailing slash is the same origin.
  const gated:typeof fetch=async()=>new Response(null,{status:302,headers:{location:LOGIN}});
  assert.ok((await verifyAccessGate("https://origintrophy.com/","origintrophy",gated)).every(result=>result.ok));
});
