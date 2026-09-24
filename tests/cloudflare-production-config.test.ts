import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  MIGRATIONS_DIR, PLACEHOLDER_DATABASE_ID, configPaths, previewOrigin, productionWranglerConfig,
  type ProductionDescriptor,
} from "../scripts/cloudflare-production-config.ts";

/**
 * The deploy config is the generated build config with a handful of deployment
 * facts laid over it. What these tests hold is that the overlay is exactly that
 * - nothing the build decided is lost - and that it refuses to produce something
 * deployable whenever a fact is missing or wrong.
 *
 * There is one Worker and one database, deployed in two phases: a founder-only
 * preview on the Worker's own workers.dev address (behind Cloudflare Access),
 * then production on the real domain. Each phase has its own descriptor, and the
 * Origin check accepts exactly one origin, so each phase's APP_BASE_URL has to be
 * exactly the origin that phase is served on.
 *
 * They run before `npm run build` in CI, so they use a fixture with the shape the
 * build writes rather than reading `dist/`.
 */

/** The shape `vinext build` + @cloudflare/vite-plugin writes to dist/server/wrangler.json. */
const generated=()=>({
  name:"origin-trophy",
  topLevelName:"origin-trophy",
  main:"index.js",
  compatibility_date:"2026-05-15",
  compatibility_flags:["nodejs_compat"],
  no_bundle:true,
  rules:[{type:"ESModule",globs:["**/*.js","**/*.mjs"]}],
  assets:{directory:"../client"},
  d1_databases:[{binding:"DB",database_name:"site-creator-d1",database_id:PLACEHOLDER_DATABASE_ID}],
  r2_buckets:[],
  vars:{},
  observability:{enabled:true},
  legacy_env:true,
});

const REAL_ID="3f0c2a9e-7b1d-4c55-9a0e-2d4b6f8e1a73";
const PREVIEW_ORIGIN="https://origin-trophy.petrko63.workers.dev";

const production=(overrides:Partial<ProductionDescriptor>={}):ProductionDescriptor=>({
  target:"production",
  workerName:"origin-trophy",
  d1:{binding:"DB",databaseName:"origin-trophy-production",databaseId:REAL_ID},
  vars:{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"production"},
  ...overrides,
});
const preview=(overrides:Partial<ProductionDescriptor>={}):ProductionDescriptor=>
  production({target:"preview",workersDevSubdomain:"petrko63",vars:{APP_BASE_URL:PREVIEW_ORIGIN,APP_ENV:"production"},
    ...overrides});

test("the overlay keeps everything the build decided and adds only deployment facts",()=>{
  const out=productionWranglerConfig(generated(),production(),"production");
  // What the build owns is untouched.
  assert.equal(out.main,"index.js");
  assert.equal(out.compatibility_date,"2026-05-15");
  assert.deepEqual(out.compatibility_flags,["nodejs_compat"]);
  assert.equal(out.no_bundle,true);
  assert.deepEqual(out.rules,[{type:"ESModule",globs:["**/*.js","**/*.mjs"]}]);
  assert.deepEqual(out.assets,{directory:"../client"});
  // The deployment facts.
  assert.deepEqual(out.d1_databases,[{binding:"DB",database_name:"origin-trophy-production",
    database_id:REAL_ID,migrations_dir:MIGRATIONS_DIR}]);
  assert.deepEqual(out.vars,{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"production"});
  assert.deepEqual(out.observability,{enabled:true});
  // The input is not mutated.
  assert.equal(generated().d1_databases[0].database_id,PLACEHOLDER_DATABASE_ID);
});

test("production answers on no workers.dev or preview address; the preview answers on workers.dev only",()=>{
  const live=productionWranglerConfig(generated(),production(),"production");
  assert.equal(live.workers_dev,false);
  assert.equal(live.preview_urls,false);

  const founderOnly=productionWranglerConfig(generated(),preview(),"preview");
  assert.equal(founderOnly.workers_dev,true);
  // Per-version preview URLs would each be an origin the Origin check refuses.
  assert.equal(founderOnly.preview_urls,false);
  // Same Worker, same database: the preview is production's first phase, not a
  // second environment.
  assert.equal(founderOnly.name,live.name);
  assert.deepEqual(founderOnly.d1_databases,live.d1_databases);
  assert.deepEqual(founderOnly.vars,{APP_BASE_URL:PREVIEW_ORIGIN,APP_ENV:"production"});
});

test("the preview's APP_BASE_URL is exactly this Worker on this account's workers.dev subdomain",()=>{
  assert.equal(previewOrigin({workerName:"origin-trophy",workersDevSubdomain:"petrko63"}),PREVIEW_ORIGIN);
  for(const APP_BASE_URL of [
    "https://origin-trophy.someone-else.workers.dev",    // another account, or a typo in the subdomain
    "https://origin-trophy.petrk063.workers.dev",        // a one-character typo
    "https://origintrophy.com",                          // production's origin
    "https://other-worker.petrko63.workers.dev",         // another Worker
    "https://origin-trophy.workers.dev",                 // no account subdomain
    "https://origin-trophy.a.petrko63.workers.dev",
    "https://origin-trophy.petrko63.workers.dev.evil.com",
    "https://origin-trophy.petrko63.workers.dev/",       // not a bare origin
    "http://origin-trophy.petrko63.workers.dev",
  ]) {
    assert.throws(()=>productionWranglerConfig(generated(),preview({vars:{APP_BASE_URL,APP_ENV:"production"}}),"preview"),
      /APP_BASE_URL/,`${APP_BASE_URL} must be refused for the preview`);
  }
});

test("the account subdomain is a required, well-formed preview fact and has no place in production",()=>{
  for(const workersDevSubdomain of [undefined,"","Petrko63","petrko63.workers.dev","-petrko63","petrko 63"])
    assert.throws(()=>productionWranglerConfig(generated(),preview({workersDevSubdomain}),"preview"),
      /workersDevSubdomain/,`${String(workersDevSubdomain)} must be refused`);
  // The address is derived from the pinned subdomain, so the two cannot
  // disagree; and the committed subdomain itself is pinned (last test) to the
  // one read from the account.
  assert.throws(()=>productionWranglerConfig(generated(),
    preview({workersDevSubdomain:"someone-else"}),"preview"),/exactly https:\/\/origin-trophy\.someone-else\.workers\.dev/);
  assert.throws(()=>productionWranglerConfig(generated(),production({workersDevSubdomain:"petrko63"}),"production"),
    /workersDevSubdomain/);
});

test("production's APP_BASE_URL can never be a workers.dev address",()=>{
  for(const APP_BASE_URL of [PREVIEW_ORIGIN,"https://workers.dev","https://anything.else.workers.dev"])
    assert.throws(()=>productionWranglerConfig(generated(),production({vars:{APP_BASE_URL,APP_ENV:"production"}}),
      "production"),/APP_BASE_URL/,`${APP_BASE_URL} must be refused for production`);
});

test("a descriptor deploys only the phase it was written for",()=>{
  assert.throws(()=>productionWranglerConfig(generated(),preview(),"production"),/target preview, not production/);
  assert.throws(()=>productionWranglerConfig(generated(),production(),"preview"),/target production, not preview/);
  const legacy={...production()} as Partial<ProductionDescriptor>;
  delete legacy.target;
  assert.throws(()=>productionWranglerConfig(generated(),legacy as ProductionDescriptor,"production"),/target/);
  assert.throws(()=>productionWranglerConfig(generated(),production(),"staging" as "production"),/target/);
  assert.deepEqual(configPaths("production"),
    {descriptor:"deploy/cloudflare.production.json",output:"dist/server/wrangler.production.json"});
  assert.deepEqual(configPaths("preview"),
    {descriptor:"deploy/cloudflare.preview.json",output:"dist/server/wrangler.preview.json"});
});

test("nothing is deployable until a real database exists",()=>{
  for(const databaseId of [PLACEHOLDER_DATABASE_ID,"PENDING-PHASE-1","","not-a-uuid",
    "3F0C2A9E-7B1D-4C55-9A0E-2D4B6F8E1A73"]) {
    for(const [make,target] of [[production,"production"],[preview,"preview"]] as const)
      assert.throws(()=>productionWranglerConfig(generated(),
        make({d1:{binding:"DB",databaseName:"origin-trophy-production",databaseId}}),target),
        /databaseId/,`${databaseId||"(empty)"} must be refused for ${target}`);
  }
});

test("a secret can never travel as a plain variable",()=>{
  for(const name of ["AUTH_CSRF_SECRET","RESEND_API_KEY","STRIPE_TEST_WEBHOOK_SECRET",
    "CLOUDFLARE_API_TOKEN","ADMIN_PASSWORD","SIGNING_PRIVATE","SESSION_KEY"]) {
    assert.throws(()=>productionWranglerConfig(generated(),
      production({vars:{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"production",[name]:"x"}}),"production"),
      /looks like a secret/,`${name} must be refused`);
    assert.throws(()=>productionWranglerConfig(generated(),
      preview({vars:{APP_BASE_URL:PREVIEW_ORIGIN,APP_ENV:"production",[name]:"x"}}),"preview"),
      /looks like a secret/,`${name} must be refused in the preview`);
  }
});

test("APP_BASE_URL has to be exactly the public https origin",()=>{
  // The Origin check compares form posts against this value byte for byte, so
  // anything but the bare origin would refuse every form on the site.
  for(const APP_BASE_URL of ["http://origintrophy.com","https://origintrophy.com/",
    "https://origintrophy.com/join","origintrophy.com",""]) {
    assert.throws(()=>productionWranglerConfig(generated(),
      production({vars:{APP_BASE_URL,APP_ENV:"production"}}),"production"),/APP_BASE_URL/,
      `${APP_BASE_URL||"(empty)"} must be refused`);
  }
  assert.throws(()=>productionWranglerConfig(generated(),
    production({vars:{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"development"}}),"production"),/APP_ENV/);
  assert.throws(()=>productionWranglerConfig(generated(),
    preview({vars:{APP_BASE_URL:PREVIEW_ORIGIN,APP_ENV:"development"}}),"preview"),/APP_ENV/);
});

test("the overlay only applies to the config it was written for",()=>{
  const none={...generated(),d1_databases:[]};
  const two={...generated(),d1_databases:[...generated().d1_databases,
    {binding:"OTHER",database_name:"x",database_id:REAL_ID}]};
  const renamed={...generated(),d1_databases:[{binding:"DATABASE",database_name:"x",database_id:REAL_ID}]};
  for(const config of [none,two,renamed])
    assert.throws(()=>productionWranglerConfig(config,production(),"production"),/exactly one D1 binding/);
  assert.throws(()=>productionWranglerConfig(generated(),production({workerName:"Origin Trophy"}),"production"),
    /workerName/);
});

test("migrations resolve to the repository's drizzle directory from where the config is written",()=>{
  // Wrangler resolves migrations_dir relative to the config file, which lives in
  // dist/server/ next to the generated one.
  assert.equal(resolve("dist/server",MIGRATIONS_DIR),resolve("drizzle"));
  assert.ok(readdirSync("drizzle").some(file=>/^0000_.*\.sql$/.test(file)));
});

test("the committed descriptors are safe to commit, agree with each other, and fail closed",()=>{
  const read=(path:string)=>JSON.parse(readFileSync(path,"utf8")) as ProductionDescriptor;
  const live=read(configPaths("production").descriptor);
  const founderOnly=read(configPaths("preview").descriptor);
  assert.equal(live.target,"production");
  assert.equal(live.vars.APP_BASE_URL,"https://origintrophy.com");
  assert.equal(founderOnly.target,"preview");
  assert.equal(founderOnly.vars.APP_BASE_URL,PREVIEW_ORIGIN);
  // Read from the account (Workers & Pages → Account details) on 2026-09-23.
  // If the founder renames it, this line and the descriptor change together in
  // a reviewed pull request.
  assert.equal(founderOnly.workersDevSubdomain,"petrko63");
  assert.equal(previewOrigin(founderOnly),founderOnly.vars.APP_BASE_URL);
  assert.equal(live.workersDevSubdomain,undefined);
  // One Worker, one database, the same runtime mode: the preview differs from
  // production in its address and nothing else.
  assert.equal(founderOnly.workerName,live.workerName);
  assert.deepEqual(founderOnly.d1,live.d1);
  assert.deepEqual({...founderOnly.vars,APP_BASE_URL:undefined},{...live.vars,APP_BASE_URL:undefined});
  for(const descriptor of [live,founderOnly]) {
    assert.equal(descriptor.vars.APP_ENV,"production");
    for(const name of Object.keys(descriptor.vars))
      assert.doesNotMatch(name,/SECRET|TOKEN|PASSWORD|KEY/i,`${name} must not be committed`);
    // Until Phase 1 records the real id, neither descriptor can produce a
    // deployable config at all.
    if(descriptor.d1.databaseId==="PENDING-PHASE-1")
      assert.throws(()=>productionWranglerConfig(generated(),descriptor,descriptor.target),/databaseId/);
    else
      assert.ok(productionWranglerConfig(generated(),descriptor,descriptor.target));
  }
});
