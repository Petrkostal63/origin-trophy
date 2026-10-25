// Every quality gate in one command, with a short report (npm run gates).
//
// AGENTS.md requires check, lint, test and build after each slice. Run one by
// one they print thousands of lines; this runs them in order and prints one
// line each, plus the tail of whatever failed. On Windows the test runner and
// the build sometimes fail to open a file another process still holds
// ("UNKNOWN: open", "EBUSY", "EPERM"); such a run is repeated up to twice, and
// any other failure is reported at once.
//
//   npm run gates            all four
//   npm run gates -- quick   check, lint and test, no build
import { spawnSync } from "node:child_process";

const quick = process.argv.includes("quick");
const gates = [
  ["check", "npm run check"],
  ["lint", "npm run lint"],
  ["test", "npm test"],
  ...(quick ? [] : [["build", "npm run build"]]),
];
const FILE_LOCK = /UNKNOWN: open|EBUSY|EPERM: operation not permitted/;

const summary = (name, output) => {
  if (name === "test") {
    const pick = key => (output.match(new RegExp(`^ℹ ${key} (\\d+)`, "m")) ?? [])[1];
    return `${pick("pass") ?? "?"}/${pick("tests") ?? "?"} passed`;
  }
  if (name === "lint") return (output.match(/✖ \d+ problems? \([^)]*\)/) ?? ["no problems"])[0];
  return "ok";
};

let failed = false;
for (const [name, command] of gates) {
  let result;
  for (let attempt = 1; attempt <= 3; attempt++) {
    result = spawnSync(command, { shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
    if (result.status === 0 || !FILE_LOCK.test(output) || attempt === 3) { result.output = output; break; }
    console.log(`${name}: a Windows file lock, retrying (${attempt}/2)`);
  }
  if (result.status === 0) { console.log(`${name}: ${summary(name, result.output)}`); continue; }
  failed = true;
  const tail = result.output.split(/\r?\n/).filter(line => line.trim()).slice(-40).join("\n");
  console.log(`${name}: FAILED\n${tail}`);
  break;
}
process.exit(failed ? 1 : 0);
