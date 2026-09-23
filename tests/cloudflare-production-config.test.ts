import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  MIGRATIONS_DIR, PLACEHOLDER_DATABASE_ID, productionWranglerConfig, type ProductionDescriptor,
} from "../scripts/cloudflare-production-config.ts";

/**
 * The production deploy config is the generated build config with a handful of
 * production facts laid over it. What these tests hold is that the overlay is
 * exactly that - nothing the build decided is lost - and that it refuses to
 * produce something deployable whenever a production fact is missing or wrong.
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

const descriptor=(overrides:Partial<ProductionDescriptor>={}):ProductionDescriptor=>({
  workerName:"origin-trophy",
  d1:{binding:"DB",databaseName:"origin-trophy-production",databaseId:REAL_ID},
  vars:{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"production"},
  exposeWorkersDev:false,
  ...overrides,
});

test("the overlay keeps everything the build decided and adds only production facts",()=>{
  const out=productionWranglerConfig(generated(),descriptor());
  // What the build owns is untouched.
  assert.equal(out.main,"index.js");
  assert.equal(out.compatibility_date,"2026-05-15");
  assert.deepEqual(out.compatibility_flags,["nodejs_compat"]);
  assert.equal(out.no_bundle,true);
  assert.deepEqual(out.rules,[{type:"ESModule",globs:["**/*.js","**/*.mjs"]}]);
  assert.deepEqual(out.assets,{directory:"../client"});
  // The production facts.
  assert.deepEqual(out.d1_databases,[{binding:"DB",database_name:"origin-trophy-production",
    database_id:REAL_ID,migrations_dir:MIGRATIONS_DIR}]);
  assert.deepEqual(out.vars,{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"production"});
  assert.deepEqual(out.observability,{enabled:true});
  // Not reachable on any public workers.dev or preview address by default.
  assert.equal(out.workers_dev,false);
  assert.equal(out.preview_urls,false);
  // The input is not mutated.
  assert.equal(generated().d1_databases[0].database_id,PLACEHOLDER_DATABASE_ID);
});

test("nothing is deployable until a real database exists",()=>{
  for(const databaseId of [PLACEHOLDER_DATABASE_ID,"PENDING-PHASE-1","","not-a-uuid",
    "3F0C2A9E-7B1D-4C55-9A0E-2D4B6F8E1A73"]) {
    assert.throws(()=>productionWranglerConfig(generated(),
      descriptor({d1:{binding:"DB",databaseName:"origin-trophy-production",databaseId}})),
      /databaseId/,`${databaseId||"(empty)"} must be refused`);
  }
});

test("a secret can never travel as a plain variable",()=>{
  for(const name of ["AUTH_CSRF_SECRET","RESEND_API_KEY","STRIPE_TEST_WEBHOOK_SECRET",
    "CLOUDFLARE_API_TOKEN","ADMIN_PASSWORD","SIGNING_PRIVATE","SESSION_KEY"]) {
    assert.throws(()=>productionWranglerConfig(generated(),
      descriptor({vars:{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"production",[name]:"x"}})),
      /looks like a secret/,`${name} must be refused`);
  }
});

test("APP_BASE_URL has to be exactly the public https origin",()=>{
  // The Origin check compares form posts against this value byte for byte, so
  // anything but the bare origin would refuse every form on the site.
  for(const APP_BASE_URL of ["http://origintrophy.com","https://origintrophy.com/",
    "https://origintrophy.com/join","origintrophy.com",""]) {
    assert.throws(()=>productionWranglerConfig(generated(),
      descriptor({vars:{APP_BASE_URL,APP_ENV:"production"}})),/APP_BASE_URL/,
      `${APP_BASE_URL||"(empty)"} must be refused`);
  }
  assert.throws(()=>productionWranglerConfig(generated(),
    descriptor({vars:{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"development"}})),/APP_ENV/);
});

test("the overlay only applies to the config it was written for",()=>{
  const none={...generated(),d1_databases:[]};
  const two={...generated(),d1_databases:[...generated().d1_databases,
    {binding:"OTHER",database_name:"x",database_id:REAL_ID}]};
  const renamed={...generated(),d1_databases:[{binding:"DATABASE",database_name:"x",database_id:REAL_ID}]};
  for(const config of [none,two,renamed])
    assert.throws(()=>productionWranglerConfig(config,descriptor()),/exactly one D1 binding/);
  assert.throws(()=>productionWranglerConfig(generated(),descriptor({workerName:"Origin Trophy"})),/workerName/);
});

test("migrations resolve to the repository's drizzle directory from where the config is written",()=>{
  // Wrangler resolves migrations_dir relative to the config file, which lives in
  // dist/server/ next to the generated one.
  assert.equal(resolve("dist/server",MIGRATIONS_DIR),resolve("drizzle"));
  assert.ok(readdirSync("drizzle").some(file=>/^0000_.*\.sql$/.test(file)));
});

test("the committed descriptor is safe to commit and fails closed",()=>{
  const committed=JSON.parse(readFileSync("deploy/cloudflare.production.json","utf8")) as ProductionDescriptor;
  // Public workers.dev stays off until an Access application covers it; turning
  // it on is a deliberate, reviewed change, not a default.
  assert.equal(committed.exposeWorkersDev,false);
  assert.equal(committed.vars.APP_BASE_URL,"https://origintrophy.com");
  assert.equal(committed.vars.APP_ENV,"production");
  for(const name of Object.keys(committed.vars))
    assert.doesNotMatch(name,/SECRET|TOKEN|PASSWORD|KEY/i,`${name} must not be committed`);
  // Until Phase 1 records the real id, the committed descriptor cannot produce a
  // deployable config at all.
  if(committed.d1.databaseId==="PENDING-PHASE-1")
    assert.throws(()=>productionWranglerConfig(generated(),committed),/databaseId/);
  else
    assert.ok(productionWranglerConfig(generated(),committed));
});
