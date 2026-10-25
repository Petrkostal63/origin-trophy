// Deploy what is merged, with the checks that have bitten us (npm run ship).
//
//   npm run ship                      the application Worker
//   npm run ship -- --mail            and the mail Worker
//   npm run ship -- --migrate         apply pending production migrations first
//   npm run ship -- --public          skip the Cloudflare Access gate check
//                                     (once the site is public)
//   npm run ship -- --check           every check, then stop: nothing is deployed
//
// It refuses, before anything is deployed, when:
// - the working tree is not exactly origin/main (only merged work ships);
// - a variable that needs its secret has none, e.g. TURNSTILE_SITE without
//   TURNSTILE_SECRET_KEY, which would refuse every sign-up (19 October 2026);
// - production has migrations pending and --migrate was not given.
// Output is one line per step; a failing step prints its tail.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const flags = new Set(process.argv.slice(2));
const WORKER = "origin-trophy";
const CONFIG = "dist/server/wrangler.production.json";
const ORIGIN = "https://origintrophy.com";
/** A variable on the left is useless, or harmful, without the secret on the right. */
const NEEDS_SECRET = { TURNSTILE_SITE: "TURNSTILE_SECRET_KEY", GOOGLE_CLIENT_ID: "GOOGLE_CLIENT_SECRET" };
const ALWAYS = ["AUTH_CSRF_SECRET"];
const FILE_LOCK = /UNKNOWN: open|EBUSY|EPERM: operation not permitted/;

function run(label, command, { retries = 0, quiet = false } = {}) {
  for (let attempt = 0; ; attempt++) {
    const result = spawnSync(command, { shell: true, encoding: "utf8", input: "", maxBuffer: 64 * 1024 * 1024 });
    const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
    if (result.status === 0) { if (!quiet) console.log(`${label}: ok`); return output; }
    if (attempt < retries && FILE_LOCK.test(output)) continue;
    console.log(`${label}: FAILED\n${output.split(/\r?\n/).filter(l => l.trim()).slice(-30).join("\n")}`);
    process.exit(1);
  }
}
const stop = message => { console.log(`refused: ${message}`); process.exit(1); };

// 1. Only merged work ships.
run("fetch", "git fetch -q origin", { quiet: true });
if (run("status", "git status --porcelain", { quiet: true }).trim()) stop("the working tree has uncommitted changes");
const head = run("head", "git rev-parse HEAD", { quiet: true }).trim();
const main = run("main", "git rev-parse origin/main", { quiet: true }).trim();
if (head !== main) stop(`HEAD ${head.slice(0, 7)} is not origin/main ${main.slice(0, 7)}; run: git checkout --detach origin/main`);
console.log(`commit: ${head.slice(0, 7)} (origin/main)`);

// 2. Build and the production config.
run("build", "npm run build", { retries: 2 });
run("config", "npm run cf:config");
const vars = JSON.parse(readFileSync(CONFIG, "utf8")).vars ?? {};

// 3. Every secret the configuration relies on exists (names only; values are never read).
const listed = run("secrets", `npx wrangler secret list --name ${WORKER}`, { quiet: true });
const secrets = new Set([...listed.matchAll(/"name":\s*"([A-Z0-9_]+)"/g)].map(m => m[1]));
const missing = [...ALWAYS, ...Object.entries(NEEDS_SECRET).filter(([v]) => vars[v]).map(([, s]) => s)].filter(s => !secrets.has(s));
if (missing.length) stop(`missing Worker secrets: ${missing.join(", ")}`);
console.log(`secrets: ${[...secrets].length} present, none missing`);

// 4. Migrations.
const pending = run("migrations", `npx wrangler d1 migrations list DB --remote --config ${CONFIG}`, { quiet: true });
if (!/No migrations to apply/.test(pending)) {
  if (!flags.has("--migrate")) stop("production has pending migrations; review them, then rerun with --migrate");
  // The restore point for a bad migration (docs/INCIDENT_RESPONSE.md), printed
  // before anything changes, as the deploy workflow does.
  const travel = run("restore point", `npx wrangler d1 time-travel info DB --config ${CONFIG} --json`, { quiet: true });
  const bookmark = travel.match(/"bookmark":\s*"([^"]+)"/)?.[1];
  if (!bookmark) stop(`no restore point could be read, so nothing was migrated:\n${travel.trim().split(/\r?\n/).slice(-10).join("\n")}`);
  console.log(`restore point: ${bookmark}`);
  run("migrate", `npx wrangler d1 migrations apply DB --remote --config ${CONFIG}`);
} else console.log("migrations: none pending");

if (flags.has("--check")) { console.log("check only: ready to ship, nothing deployed"); process.exit(0); }

// 5. Deploy.
const deployed = run("deploy", `npx wrangler deploy --config ${CONFIG}`, { quiet: true });
console.log(`deploy: ${(deployed.match(/Current Version ID: (\S+)/) ?? [, "?"])[1]}`);
if (flags.has("--mail")) {
  const mail = run("mail", "npx wrangler deploy --config dist/mail/wrangler.production.json", { quiet: true });
  console.log(`mail: ${(mail.match(/Current Version ID: (\S+)/) ?? [, "?"])[1]}`);
}

// 6. The gate is still shut, while the site is founder-only.
if (!flags.has("--public")) {
  const gate = run("gate", `npm run cf:verify-gate -- ${ORIGIN} --team origintrophy`, { quiet: true });
  console.log(`gate: ${/every checked path stops/.test(gate) ? "closed, as it should be" : "CHECK MANUALLY"}`);
}
