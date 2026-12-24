#!/usr/bin/env node
// check-installed-copy.mjs -- proves the npm packages install the way an
// installed copy of mif-docs gets them, not the way a checkout does.
//
// A client that installs mif-docs as a plugin runs the package manager in a
// folder that holds only package.json and package-lock.json: no .npmrc is
// read, scripts are off, the lockfile is frozen, and only registry packages
// are accepted. `npm ci` in a checkout can pass where that install fails
// (a project .npmrc with legacy-peer-deps hid a peer conflict in #314). A
// failed install leaves an installed copy with no node_modules, mif-validate
// cannot run, and hooks/mif-guard.mjs then blocks writes.
//
// This script:
//   1. checks package.json and package-lock.json for what makes that install
//      be skipped or refused (overrides, lockfileVersion, a dependency that
//      is not a registry package, a difference between the two files);
//   2. copies ONLY those two files into a new temporary folder and runs
//      `npm ci --ignore-scripts` there, with empty npm config files and an
//      empty cache. This is a real install, so it needs the network.
//
//   npm run check-installed-copy
//   node scripts/check-installed-copy.mjs [--dir <folder>] [--registry <url>]
//
// --dir       the folder that holds the two files (default: the repository)
// --registry  the registry to install from (default: npm's own). The tests
//             use it to install from a local stand-in registry.
//
// Exit status: 0 the install works, 1 it does not, 2 bad usage.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkManifests, explainFailure, runInstall } from "./lib/installed-copy.mjs";

const PREFIX = "check-installed-copy:";

function usage(message) {
  console.error(`${PREFIX} ${message}`);
  console.error("usage: node scripts/check-installed-copy.mjs [--dir <folder>] [--registry <url>]");
  process.exit(2);
}

let dir = join(dirname(fileURLToPath(import.meta.url)), "..");
let registry;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--dir" && args[i + 1]) dir = resolve(args[++i]);
  else if (args[i] === "--registry" && args[i + 1]) registry = args[++i];
  else usage(`unknown or incomplete argument: ${args[i]}`);
}

function readJson(name) {
  const path = join(dir, name);
  if (!existsSync(path)) {
    console.error(`${PREFIX} FAIL -- ${path} does not exist. An installed copy's install needs both package.json and package-lock.json.`);
    process.exit(1);
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    console.error(`${PREFIX} FAIL -- ${path} is not valid JSON: ${e.message}`);
    process.exit(1);
  }
}

const pkg = readJson("package.json");
const lock = readJson("package-lock.json");

const problems = checkManifests(pkg, lock);
if (problems.length > 0) {
  console.error(`${PREFIX} FAIL -- an installed copy would get no npm packages:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`${PREFIX} package.json and package-lock.json: no overrides, lockfileVersion ${lock.lockfileVersion}, registry packages only, same dependencies`);

console.log(`${PREFIX} running \`npm ci --ignore-scripts\` in a new folder that holds only those two files (no .npmrc, empty cache)`);
const result = runInstall(dir, { registry });
if (!result.ok) {
  console.error(result.output);
  if (result.status === 0) {
    console.error(`${PREFIX} FAIL -- npm exited 0 but did not install: ${result.missing.join(", ")}`);
  } else {
    console.error(`${PREFIX} FAIL -- ${explainFailure(result.output)}`);
  }
  console.error(`${PREFIX} an installed copy would have no node_modules: mif-validate could not run and the guard hook would block writes.`);
  process.exit(1);
}
const summary = result.output.split("\n").filter((line) => /^(added|up to date)/.test(line)).join(" ");
console.log(`${PREFIX} OK -- ${summary || "npm ci succeeded"}`);
