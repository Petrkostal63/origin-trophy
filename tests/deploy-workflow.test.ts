import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * The production deploy workflow is the one place a Cloudflare API token meets
 * this repository's code, so the properties that keep that meeting safe are
 * pinned here rather than left to whoever edits the YAML next:
 *
 * - it can only be started by hand, never by a pull request or a push;
 * - it only ever deploys main, and only once the founder has switched it on;
 * - the token is handed to the Wrangler steps alone - install scripts, tests
 *   and the build never see it;
 * - it deploys the production config, never the build's placeholder one, and
 *   applies migrations before the code that needs them.
 *
 * The YAML is read as text, step by step. That is deliberately simple: the
 * checks look for exact lines, so a rewrite that breaks one fails loudly here
 * instead of passing a parser's more forgiving reading.
 */
const WORKFLOW=readFileSync(".github/workflows/deploy-cloudflare.yml","utf8").replace(/\r\n/g,"\n");

/** The job's steps, each as its own block of text, keyed by name. */
function steps():{name:string;text:string}[] {
  const body=WORKFLOW.slice(WORKFLOW.indexOf("\n    steps:\n"));
  return body.split(/\n(?= {6}- name: )/).slice(1).map(text=>({
    name:/- name: (.+)/.exec(text)![1].trim(),
    text,
  }));
}

/** Everything before the steps: triggers, permissions, the job header. */
const header=()=>WORKFLOW.slice(0,WORKFLOW.indexOf("\n    steps:\n"));

/** The workflow without comment lines, so prose never satisfies a check. */
const code=(text:string)=>text.split("\n").filter(line=>!/^\s*#/.test(line)).join("\n");

test("it can only be started by hand",()=>{
  const triggers=/\non:\n((?: {2}.*\n)+)/.exec(code(WORKFLOW))?.[1];
  assert.equal(triggers,"  workflow_dispatch:\n");
  for(const event of ["pull_request","pull_request_target","push:","schedule","workflow_run","repository_dispatch"])
    assert.ok(!code(WORKFLOW).includes(event),`${event} must not trigger a production deployment`);
});

test("it only deploys main, and only once the founder has switched it on",()=>{
  assert.match(code(header()),
    /\n {4}if: github\.ref == 'refs\/heads\/main' && vars\.CLOUDFLARE_DEPLOY_ENABLED == 'true'\n/);
  assert.match(code(header()),/\n {4}environment: production\n/);
  assert.match(code(header()),/\npermissions:\n {2}contents: read\n/);
  assert.match(code(header()),/\n {2}cancel-in-progress: false\n/);
});

test("the API token reaches the Wrangler steps and nothing else",()=>{
  const all=steps();
  const holders=all.filter(step=>step.text.includes("secrets.CLOUDFLARE_API_TOKEN"));
  assert.deepEqual(holders.map(step=>step.name),[
    "Refuse to deploy without the runtime secrets",
    "Record the database restore point",
    "Apply pending D1 migrations",
    "Deploy the Worker",
  ]);
  for(const step of holders) {
    // Scoped to the step, and the step runs Wrangler first.
    assert.match(step.text,/\n {8}env:\n {10}CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_API_TOKEN \}\}\n/,step.name);
    assert.match(step.text,/\n {8}run: \|?\s*npx wrangler /,step.name);
  }
  // Never at workflow or job level, where every step would inherit it.
  assert.ok(!code(header()).includes("secrets."),"no secret may be set above the steps");
  // And it is handed over only after the last step that runs repository code
  // without it.
  const index=(name:string)=>all.findIndex(step=>step.name===name);
  assert.ok(index("npm run build")>=0&&index("Write the production Wrangler config")>=0);
  for(const step of holders)
    assert.ok(all.indexOf(step)>index("Write the production Wrangler config"),step.name);
});

test("it deploys the production config, and migrates before it deploys",()=>{
  const all=steps();
  const index=(name:string)=>all.findIndex(step=>step.name===name);
  const order=["npm test","npm run check","npm run lint","npm run build","Write the production Wrangler config",
    "Refuse to deploy without the runtime secrets","Record the database restore point",
    "Apply pending D1 migrations","Deploy the Worker"].map(index);
  assert.ok(order.every(position=>position>=0),"every step must exist");
  assert.deepEqual([...order].sort((a,b)=>a-b),order,"steps must run in this order");

  // Every Wrangler call names the production config. The build's own
  // dist/server/wrangler.json carries a placeholder database and must never be
  // what a production command reads.
  const wranglerCalls=code(WORKFLOW).split("\n").filter(line=>line.includes("npx wrangler"));
  assert.equal(wranglerCalls.length,4);
  for(const line of wranglerCalls)
    assert.match(line,/--config dist\/server\/wrangler\.production\.json(\s|$)/,line);
  assert.match(all[index("Apply pending D1 migrations")].text,/d1 migrations apply DB --remote /);
});

test("it deploys the production phase only, never the founder preview",()=>{
  // The preview answers on workers.dev with its own APP_BASE_URL. The workflow
  // must never be the way that address, or that origin, reaches the Worker.
  const config=steps().find(step=>step.name==="Write the production Wrangler config");
  assert.ok(config);
  assert.match(code(config.text),/\n {8}run: npm run cf:config\n/);
  for(const forbidden of ["cf:preview","wrangler.preview.json","cloudflare.preview.json","--target","workers.dev"])
    assert.ok(!code(WORKFLOW).includes(forbidden),`${forbidden} must not appear in the production workflow`);
  const scripts=JSON.parse(readFileSync("package.json","utf8")).scripts as Record<string,string>;
  assert.match(scripts["cf:config"],/ --target production$/);
  for(const name of ["cf:migrate","cf:deploy"])
    assert.match(scripts[name],/^npm run cf:config && wrangler .* --config dist\/server\/wrangler\.production\.json$/,name);
  assert.match(scripts["cf:preview:deploy"],
    /^npm run cf:preview:config && wrangler deploy --config dist\/server\/wrangler\.preview\.json$/);
});

/**
 * The preview has its own database, so it needs its own migration command.
 *
 * Without one there is only `cf:migrate`, which writes the production
 * descriptor: updating the preview would apply a schema change to
 * `origin-trophy-production` while `origin-trophy-preview` stayed behind the
 * code deployed on top of it. That is the coupling the separate database exists
 * to remove, so each command is pinned to its own descriptor here rather than
 * left to whoever reads the runbook.
 */
test("each phase migrates its own database, and neither command can reach the other's",()=>{
  const scripts=JSON.parse(readFileSync("package.json","utf8")).scripts as Record<string,string>;
  assert.match(scripts["cf:preview:migrate"],
    /^npm run cf:preview:config && wrangler d1 migrations apply DB --remote --config dist\/server\/wrangler\.preview\.json$/);
  assert.match(scripts["cf:preview:config"],/ --target preview$/);
  // Neither command may name the other phase's descriptor or target.
  for(const [name,forbidden] of [["cf:migrate",/preview/],["cf:preview:migrate",/production/]] as const)
    assert.ok(!forbidden.test(scripts[name]),`${name} must not reach the other phase`);
  // The runbook has to say so too: a command pinned in package.json but not in
  // the procedure is still a production migration waiting to happen.
  const runbook=readFileSync("docs/DEPLOYMENT.md","utf8");
  const updating=runbook.slice(runbook.indexOf("### Updating the preview"));
  assert.ok(updating.includes("npm run cf:preview:migrate"),
    "the preview procedure must use the preview migration command");
  assert.ok(!/From an up-to-date `main`: `npm run build`, `npm run cf:migrate`/.test(updating),
    "the preview procedure must not tell anyone to run the production migration");
  // And nothing may still claim the two share one database.
  for(const stale of [
    "the production Worker and database",
    "Data created while testing stays in the production database",
  ])assert.ok(!runbook.includes(stale),`stale: ${stale}`);
});

test("third-party actions are pinned to a commit, and the checkout keeps no credentials",()=>{
  const uses=code(WORKFLOW).split("\n").filter(line=>/^\s+(?:- )?uses: /.test(line));
  assert.ok(uses.length>=2);
  for(const line of uses)assert.match(line,/uses: [\w.-]+\/[\w.-]+@[0-9a-f]{40}(\s|$)/,line);
  assert.match(code(WORKFLOW),/\n {10}persist-credentials: false\n/);
});
