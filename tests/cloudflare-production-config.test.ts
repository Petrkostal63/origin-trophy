import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  APP_MAIL_QUEUE_BINDINGS, MAIL_WORKER_MAIN, MIGRATIONS_DIR, PLACEHOLDER_DATABASE_ID, configPaths, mailConfigPath,
  mailWorkerWranglerConfig, previewOrigin, productionWranglerConfig,
  type MailDescriptor, type ProductionDescriptor,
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

/** A mail section as the committed descriptors carry it, switched off. */
const mailOff=(vars:Record<string,string>={}):MailDescriptor=>({
  workerName:"origin-trophy-mail",queue:"origin-trophy-mail",deadLetterQueue:"origin-trophy-mail-dlq",
  vars:{MAIL_ENABLED:"false",MAIL_PROVIDER:"resend",COMPANY_EMAIL_READY:"false",AUTH_MAIL_ENVELOPE_KEY_ID:"k1",...vars},
});
/** The same, switched on: the company mailboxes are confirmed and Resend sends. */
const mailOn=(vars:Record<string,string>={})=>mailOff({MAIL_ENABLED:"true",COMPANY_EMAIL_READY:"true",...vars});

test("the mail Worker gets its own config: the same database, one consumer with a dead-letter queue, a drain a minute",()=>{
  const out=mailWorkerWranglerConfig(generated(),preview({mail:mailOff()}),"preview");
  assert.deepEqual(out,{
    name:"origin-trophy-mail",
    main:MAIL_WORKER_MAIN,
    compatibility_date:"2026-05-15",
    compatibility_flags:["nodejs_compat"],
    // Nothing to serve: no workers.dev address and no preview URLs.
    workers_dev:false,
    preview_urls:false,
    // The application's database, without a migrations directory: only the
    // application's deployment applies migrations.
    d1_databases:[{binding:"DB",database_name:"origin-trophy-production",database_id:REAL_ID}],
    queues:{consumers:[{queue:"origin-trophy-mail",max_batch_size:10,max_batch_timeout:5,max_retries:5,
      dead_letter_queue:"origin-trophy-mail-dlq"}]},
    triggers:{crons:["* * * * *"]},
    // The automatic review runs here and judges with Workers AI unless a key is set.
    ai:{binding:"AI"},
    // Links in mail can only point where the application is served.
    vars:{APP_ENV:"production",APP_BASE_URL:PREVIEW_ORIGIN,MAIL_ENABLED:"false",MAIL_PROVIDER:"resend",
      COMPANY_EMAIL_READY:"false",AUTH_MAIL_ENVELOPE_KEY_ID:"k1"},
    observability:{enabled:true},
  });
  const live=mailWorkerWranglerConfig(generated(),production({mail:mailOff()}),"production");
  assert.equal((live.vars as Record<string,string>).APP_BASE_URL,"https://origintrophy.com");
  // The automatic review sweep runs in the mail Worker, so its mode travels there; unset stays unset.
  const reviewing=mailWorkerWranglerConfig(generated(),production({vars:{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"production",AUTO_REVIEW:"ai"},
    mail:mailOff()}),"production");
  assert.equal((reviewing.vars as Record<string,string>).AUTO_REVIEW,"ai");
  assert.ok(!("AUTO_REVIEW" in (live.vars as Record<string,string>)));
  // Written next to nothing the build owns, and pointing at the Worker's source.
  assert.equal(mailConfigPath("preview"),"dist/mail/wrangler.preview.json");
  assert.equal(resolve("dist/mail",MAIL_WORKER_MAIN),resolve("workers/mail/index.ts"));
  assert.throws(()=>mailWorkerWranglerConfig(generated(),preview(),"preview"),/no mail section/);
});

test("only when mail is switched on does the application get its queue bindings, all on the one mail queue",()=>{
  const generatedQueues={...generated(),queues:{producers:[],consumers:[]}};
  for(const descriptor of [preview(),preview({mail:mailOff()})]) {
    const out=productionWranglerConfig(generatedQueues,descriptor,"preview");
    // Nothing is bound, so the mail routes answer 503 instead of accepting
    // requests nothing would send.
    assert.deepEqual(out.queues,{producers:[],consumers:[]});
  }
  const on=productionWranglerConfig(generatedQueues,preview({mail:mailOn()}),"preview");
  assert.deepEqual(on.queues,{consumers:[],producers:APP_MAIL_QUEUE_BINDINGS.map(binding=>({binding,
    queue:"origin-trophy-mail"}))});
  assert.deepEqual([...APP_MAIL_QUEUE_BINDINGS],["AUTH_RESET_QUEUE","AUTH_VERIFICATION_QUEUE","BUSINESS_WORK_EMAIL_QUEUE"]);
  // The application reads exactly these names.
  const runtime=readFileSync("lib/auth/runtime.ts","utf8");
  for(const binding of APP_MAIL_QUEUE_BINDINGS)assert.match(runtime,new RegExp(`${binding}\\?:QueueBinding`));
});

test("a mail section that is wrong or unsafe is refused before anything is deployed",()=>{
  const refused:[MailDescriptor,RegExp][]=[
    [{...mailOff(),workerName:"origin-trophy"},/mail.workerName/],
    [{...mailOff(),workerName:"Origin Mail"},/mail.workerName/],
    [{...mailOff(),queue:"Origin_Mail"},/mail.queue/],
    [{...mailOff(),deadLetterQueue:""},/mail.deadLetterQueue/],
    [{...mailOff(),deadLetterQueue:"origin-trophy-mail"},/different queue/],
    // Secrets never travel as variables, and the phase's own facts are not
    // restated where they could drift.
    [mailOff({RESEND_API_KEY:"x"}),/looks like a secret/],
    [mailOff({AUTH_MAIL_ENVELOPE_KEY:"x"}),/looks like a secret/],
    [mailOff({RESEND_WEBHOOK_SECRET:"x"}),/looks like a secret/],
    [mailOff({APP_BASE_URL:"https://origintrophy.com"}),/comes from the phase/],
    [mailOff({APP_ENV:"production"}),/comes from the phase/],
    // One explicit switch.
    [mailOff({MAIL_ENABLED:"yes"}),/MAIL_ENABLED/],
    [{...mailOff(),vars:{MAIL_PROVIDER:"resend"}},/MAIL_ENABLED/],
    // What lib/email/config.ts would refuse at run time is refused here.
    [mailOn({COMPANY_EMAIL_READY:"false"}),/mail configuration/],
    [mailOn({MAIL_PROVIDER:"capture"}),/mail configuration/],
    [mailOn({MAIL_PROVIDER:"disabled"}),/mail configuration/],
    [mailOn({MAIL_FROM:"office@origintrophy.com"}),/mail configuration/],
    [mailOn({AUTH_MAIL_ENVELOPE_KEY_ID:""}),/AUTH_MAIL_ENVELOPE_KEY_ID/],
  ];
  for(const [mail,error] of refused) {
    assert.throws(()=>productionWranglerConfig(generated(),preview({mail}),"preview"),error,JSON.stringify(mail));
    assert.throws(()=>mailWorkerWranglerConfig(generated(),preview({mail}),"preview"),error,JSON.stringify(mail));
  }
  // A mail Worker is never configured for a phase whose own config is refused.
  assert.throws(()=>mailWorkerWranglerConfig(generated(),
    preview({mail:mailOff(),vars:{APP_BASE_URL:"https://origintrophy.com",APP_ENV:"production"}}),"preview"),
    /APP_BASE_URL/);
  assert.ok(mailWorkerWranglerConfig(generated(),preview({mail:mailOn()}),"preview"));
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
  // One Worker and the same runtime mode; the preview differs from production in
  // its address and its database.
  assert.equal(founderOnly.workerName,live.workerName);
  // ...and in one switch: test checkout exists on the preview alone (2026-10-15).
  // ...and in the human check: the Turnstile widget lists only the production
  // hostnames, so its site key would refuse every sign-up on the preview's
  // workers.dev address (2026-10-19).
  assert.deepEqual({...founderOnly.vars,APP_BASE_URL:undefined,CHECKOUT_MODE:undefined,TURNSTILE_SITE:undefined},
    {...live.vars,APP_BASE_URL:undefined,CHECKOUT_MODE:undefined,TURNSTILE_SITE:undefined});
  assert.match(live.vars.TURNSTILE_SITE??"",/^0x[0-9A-Za-z_-]{8,}$/,"production asks for the human check");
  assert.equal(founderOnly.vars.TURNSTILE_SITE,undefined);
  assert.equal(founderOnly.vars.CHECKOUT_MODE,"test");
  // Production handles real money only: it says so in so many words, which
  // is one of the three things a live checkout needs (2026-10-19; the others
  // are the live key and final payment terms - lib/business/checkout-runtime.ts).
  assert.equal(live.vars.CHECKOUT_MODE,"live","production never offers a test-card payment");
  // The domain phase (2026-10-15): production answers on the apex and www.
  assert.deepEqual(live.customDomains,["origintrophy.com","www.origintrophy.com"]);
  assert.equal(founderOnly.customDomains,undefined);
  assert.deepEqual(productionWranglerConfig(generated(),live,"production").routes,
    [{pattern:"origintrophy.com",custom_domain:true},{pattern:"www.origintrophy.com",custom_domain:true}]);
  assert.throws(()=>productionWranglerConfig(generated(),{...live,customDomains:["evil.example"]},"production"),/customDomains/);
  assert.throws(()=>productionWranglerConfig(generated(),{...founderOnly,customDomains:["origintrophy.com"]},"preview"),/customDomains/);
  // Separate databases, and not by accident. The preview is where smoke tests
  // run, so it writes real rows: accounts, tokens, outbox entries, audit events.
  // While it shared production's database those rows landed in production data,
  // and a migration rehearsed on the preview was a migration already applied to
  // production. The binding stays `DB` so nothing in the application knows the
  // difference.
  assert.equal(founderOnly.d1.binding,live.d1.binding);
  assert.notEqual(founderOnly.d1.databaseName,live.d1.databaseName);
  assert.notEqual(founderOnly.d1.databaseId,live.d1.databaseId);
  assert.equal(live.d1.databaseName,"origin-trophy-production");
  assert.equal(founderOnly.d1.databaseName,"origin-trophy-preview");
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
  // Both phases share one mail Worker, and each phase's switch is its own
  // reviewed change to these files, made once the gates in docs/EMAIL.md are met
  // for that phase. The founder-only preview was switched on on 2026-09-29;
  // production was switched on for launch on 2026-10-15, after the preview had
  // exercised every mail on the same Worker, queue and sending domain.
  assert.equal(founderOnly.mail?.workerName,live.mail?.workerName);
  assert.equal(founderOnly.mail?.queue,live.mail?.queue);
  assert.equal(founderOnly.mail?.deadLetterQueue,live.mail?.deadLetterQueue);
  assert.deepEqual(live.mail,mailOn());
  assert.deepEqual(founderOnly.mail,mailOn());
  // Whatever either switch says, no secret is ever committed, both phases stay
  // deployable, and the queue bindings follow that phase's own switch: they
  // exist only where mail is on, and always on the one mail queue.
  for(const descriptor of [live,founderOnly]) {
    const on=descriptor.mail?.vars.MAIL_ENABLED==="true";
    assert.equal(on,true,`${descriptor.target} switch`);
    for(const name of Object.keys(descriptor.mail?.vars??{}))
      assert.ok(!/SECRET|TOKEN|PASSWORD/i.test(name)&&!/_KEY$/i.test(name),`${name} must not be committed`);
    assert.ok(mailWorkerWranglerConfig(generated(),descriptor,descriptor.target));
    const queues=productionWranglerConfig(generated(),descriptor,descriptor.target).queues;
    if(!on) assert.equal(queues,undefined);
    else assert.deepEqual(queues,{producers:APP_MAIL_QUEUE_BINDINGS.map(binding=>
      ({binding,queue:descriptor.mail?.queue}))});
  }
  // Sending is only ever claimed where the human mailbox is confirmed too.
  assert.equal(founderOnly.mail?.vars.COMPANY_EMAIL_READY,"true");
});
