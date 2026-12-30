#!/usr/bin/env node
// check-evals.mjs — run the `deterministic_checks` of one eval of a skill
// against the files that a run of it produced.
//
//   node scripts/check-evals.mjs <skill> <eval-id> <folder> [--json]
//
// Exit codes: 0 every check holds; 1 at least one does not; 2 usage error, a
// check that is itself wrong, or a validator that could not decide.
import { dirname, join } from "node:path";
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { holds, readEvals } from "./lib/eval-checks.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function stop(message) {
  console.error(`check-evals: ${message}`);
  process.exit(2);
}

const args = process.argv.slice(2).filter((a) => a !== "--json");
const [skill, id, folder] = args;
if (args.length !== 3 || !/^[a-z0-9][a-z0-9-]*$/.test(skill)) {
  stop("usage: check-evals <skill> <eval-id> <folder> [--json]");
}

let checks;
try {
  if (!statSync(folder).isDirectory()) stop(`not a folder: ${folder}`);
  const found = readEvals(ROOT, skill).find((e) => String(e.id) === id);
  if (!found) stop(`${skill} has no eval ${id}`);
  checks = found.deterministic_checks ?? [];
} catch (e) {
  stop(e.message);
}
if (checks.length === 0) stop(`eval ${id} of ${skill} has no deterministic_checks`);

const results = checks.map((check) => {
  try {
    return { text: check.description, passed: holds(check, folder) };
  } catch (e) {
    return stop(`${check.description ?? check.type}: ${e.message}`);
  }
});
const failed = results.filter((r) => !r.passed).length;
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ skill, eval: Number(id), passed: results.length - failed, failed, results }, null, 2));
} else {
  for (const r of results) console.log(`${r.passed ? "PASS" : "FAIL"}  ${r.text}`);
  console.log(`${results.length - failed} of ${results.length} checks hold`);
}
process.exit(failed ? 1 : 0);
