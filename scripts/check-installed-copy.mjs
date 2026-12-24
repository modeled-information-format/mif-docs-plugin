#!/usr/bin/env node
// check-installed-copy.mjs -- proves the npm packages install the way an
// installed copy of mif-docs gets them, not the way a checkout does.
//
// A client that installs mif-docs as a plugin runs the package manager in a
// folder that holds only package.json and the lockfile: no .npmrc is read,
// scripts are off, the lockfile is frozen, only registry packages are
// accepted, and the install is stopped after 60 seconds. `npm ci` in a
// checkout can pass where that install fails (a project .npmrc with
// legacy-peer-deps hid a peer conflict in #314). A failed install leaves an
// installed copy with no node_modules, mif-validate cannot run, and
// hooks/mif-guard.mjs then blocks writes.
//
// This script:
//   1. finds the lockfile: npm-shrinkwrap.json when there is one, as npm
//      does, else package-lock.json. A lockfile of another package manager
//      beside package.json (bun.lock, bun.lockb, yarn.lock, pnpm-lock.yaml)
//      is a failure;
//   2. checks package.json and the lockfile for what makes that install be
//      skipped or refused: overrides, lockfileVersion, a dependency that is
//      not a registry package, a tarball link that is not https, an entry
//      with no exact version, a difference between the two files;
//   3. copies ONLY those two files into a new temporary folder and runs
//      `npm ci --ignore-scripts` there, with empty npm config files and an
//      empty cache, for at most 60 seconds. This is a real install, so it
//      needs the network.
//
//   npm run check-installed-copy
//   node scripts/check-installed-copy.mjs [--dir <folder>] [--registry <url>] [--timeout-ms <n>]
//
// --dir         the folder that holds the two files (default: the repository)
// --registry    the registry to install from (default: npm's own). The tests
//               use it to install from a local stand-in registry; an http
//               tarball link is accepted only from this registry.
// --timeout-ms  the time limit of the install (default: 60000)
//
// Exit status: 0 the install works, 1 it does not, 2 bad usage.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { INSTALL_LIMIT_MS, checkManifests, explainFailure, findLockfile, margin, runInstall } from "./lib/installed-copy.mjs";

const PREFIX = "check-installed-copy:";

function usage(message) {
  console.error(`${PREFIX} ${message}`);
  console.error("usage: node scripts/check-installed-copy.mjs [--dir <folder>] [--registry <url>] [--timeout-ms <n>]");
  process.exit(2);
}

function fail(message) {
  console.error(`${PREFIX} FAIL -- ${message}`);
  process.exit(1);
}

let dir = join(dirname(fileURLToPath(import.meta.url)), "..");
let registry;
let timeoutMs = INSTALL_LIMIT_MS;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--dir" && args[i + 1]) dir = resolve(args[++i]);
  else if (args[i] === "--registry" && args[i + 1]) registry = args[++i];
  else if (args[i] === "--timeout-ms" && args[i + 1]) {
    if (!/^[1-9]\d*$/.test(args[i + 1])) usage(`--timeout-ms must be a positive whole number of milliseconds, not "${args[i + 1]}"`);
    timeoutMs = Number(args[++i]);
  } else usage(`unknown or incomplete argument: ${args[i]}`);
}

function readObject(name) {
  const path = join(dir, name);
  if (!existsSync(path)) {
    fail(`${path} does not exist. An installed copy's install needs both package.json and package-lock.json.`);
  }
  let value;
  try {
    value = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    fail(`${path} is not valid JSON: ${e.message}`);
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail(`${path} must hold a JSON object, and holds ${Array.isArray(value) ? "an array" : value === null ? "null" : `a ${typeof value}`}.`);
  }
  return value;
}

const pkg = readObject("package.json");
const found = findLockfile(dir);
if (found.problem) fail(found.problem);
const lockName = found.name;
const lock = readObject(lockName);
if (lockName === "npm-shrinkwrap.json" && existsSync(join(dir, "package-lock.json"))) {
  console.log(`${PREFIX} npm-shrinkwrap.json is present, so npm reads it and not package-lock.json: checking npm-shrinkwrap.json`);
}

const problems = checkManifests(pkg, lock, { registry, lockName });
if (problems.length > 0) {
  console.error(`${PREFIX} FAIL -- an installed copy would get no npm packages:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(
  `${PREFIX} package.json and ${lockName}: no overrides, lockfileVersion ${lock.lockfileVersion}, ` +
    "registry packages only, https links, exact versions, same dependencies",
);

console.log(
  `${PREFIX} running \`npm ci --ignore-scripts\` in a new folder that holds only those two files ` +
    `(no .npmrc, empty cache, limit ${timeoutMs / 1000} s)`,
);
const result = await runInstall(dir, { registry, lockName, timeoutMs });
if (!result.ok) {
  if (result.output) console.error(result.output);
  if (result.status === 0 && !result.timedOut) {
    console.error(`${PREFIX} FAIL -- npm exited 0 but did not install: ${result.missing.join(", ")}`);
  } else {
    console.error(`${PREFIX} FAIL -- ${explainFailure(result, timeoutMs)}`);
  }
  console.error(`${PREFIX} an installed copy would have no node_modules: mif-validate could not run and the guard hook would block writes.`);
  process.exit(1);
}
const summary = result.output.split("\n").filter((line) => /^(added|up to date)/.test(line)).join(" ");
console.log(`${PREFIX} OK -- ${summary || "npm ci succeeded"} (${margin(result.elapsedMs, timeoutMs)})`);
