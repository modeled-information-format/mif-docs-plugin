// installed-copy.mjs (lib) -- the pieces of scripts/check-installed-copy.mjs,
// kept apart from the CLI so the tests can run them on fixture files.
//
// When a copy of mif-docs is installed as a plugin, the client installs the
// npm packages itself, and not in the repository: the package manager runs
// in a folder that holds only a copy of package.json and the lockfile, with
// scripts off and a frozen lockfile, it accepts registry packages only, and
// it is stopped after 60 seconds. The install is skipped when package.json
// has `overrides` or when the two files do not list the same dependencies.
// So a dependency change can pass `npm ci` in a checkout (where a project
// .npmrc or a developer's own ~/.npmrc is read) and still fail in every
// installed copy, which leaves the copy with no node_modules: mif-validate
// cannot run and the fail-closed guard hooks/mif-guard.mjs blocks writes.
//
// findLockfile() says which lockfile that install reads. checkManifests()
// makes the static checks. runInstall() makes the real install the way an
// installed copy gets it.
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DEPENDENCY_FIELDS = ["dependencies", "optionalDependencies", "devDependencies", "peerDependencies"];

// The time an installed copy's install is given.
export const INSTALL_LIMIT_MS = 60000;

// npm's output is kept up to this many characters (the end of it, where the
// error is). It is read as a stream, so no buffer limit can end the run.
export const OUTPUT_LIMIT = 4 * 1024 * 1024;

// A lockfile of another package manager. Beside package.json it can be the
// one the install of an installed copy goes by, and this check proves the
// npm lockfile only.
const OTHER_LOCKFILES = ["bun.lock", "bun.lockb", "yarn.lock", "pnpm-lock.yaml"];

// A spec in package.json that names something other than a registry package.
// `owner/repo` is npm's short form for a GitHub repository.
const NON_REGISTRY_SPEC = /^(git[+:]|github:|gitlab:|bitbucket:|gist:|file:|link:|workspace:|https?:|\.{0,2}\/|~\/|[\w.-]+\/[\w.-]+(#.*)?$)/;

// An exact version, as the lockfile records one: 1.2.3, 1.2.3-rc.1, 1.2.3+build.
const EXACT_VERSION = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Which lockfile the install reads, from the files beside package.json:
// { name } or { problem }. npm reads npm-shrinkwrap.json in place of
// package-lock.json when both exist, so this does too.
export function findLockfile(dir) {
  for (const name of OTHER_LOCKFILES) {
    if (existsSync(join(dir, name))) {
      return {
        problem:
          `${name} sits beside package.json: it is the lockfile of another package manager, and the install of an ` +
          "installed copy can go by it in place of package-lock.json. This check proves the npm lockfile only; remove the file.",
      };
    }
  }
  for (const name of ["npm-shrinkwrap.json", "package-lock.json"]) {
    if (existsSync(join(dir, name))) return { name };
  }
  return {
    problem: `${join(dir, "package-lock.json")} does not exist. An installed copy's install needs both package.json and package-lock.json.`,
  };
}

function sameEntries(a = {}, b = {}) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const differences = [];
  for (const key of [...keys].sort()) {
    if (a[key] !== b[key]) differences.push({ name: key, inPackageJson: a[key], inLockfile: b[key] });
  }
  return differences;
}

function origin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

// Why `resolved` is not a registry tarball this install accepts, or null
// when it is one. A registry tarball is served at
// <registry>/<name>/-/<file>.tgz. It must be an https link; an http link is
// accepted only from the registry named with --registry (the tests' stand-in
// on 127.0.0.1).
function tarballProblem(resolved, registry) {
  let url;
  try {
    url = new URL(resolved);
  } catch {
    return "not a registry tarball (a git, GitHub, file or remote-archive dependency)";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return "not a registry tarball (a git, GitHub, file or remote-archive dependency)";
  }
  if (!url.pathname.includes("/-/") || !url.pathname.endsWith(".tgz")) {
    return "not a registry tarball (a git, GitHub, file or remote-archive dependency)";
  }
  if (url.protocol === "http:" && (!registry || origin(registry) !== url.origin)) {
    return "a tarball fetched over http, which is not protected in transit: the link must be https";
  }
  return null;
}

// Returns a list of problems, each one sentence that names its cause. An
// empty list means the static checks pass. `lockName` is the lockfile's file
// name, for the messages; `registry` is the --registry value, if any.
export function checkManifests(pkg, lock, { registry, lockName = "package-lock.json" } = {}) {
  const problems = [];

  if (pkg.overrides !== undefined) {
    problems.push(
      "package.json has `overrides`: the install of an installed copy does not apply them and is skipped. " +
        "Remove them (lint tooling overrides belong in tools/lint/package.json).",
    );
  }

  const declared = {};
  for (const field of DEPENDENCY_FIELDS) {
    if (pkg[field] === undefined) continue;
    if (!isObject(pkg[field])) {
      problems.push(`package.json \`${field}\` must be an object of name and version, and is not.`);
      continue;
    }
    declared[field] = { ...pkg[field] };
    for (const [name, spec] of Object.entries(pkg[field])) {
      if (typeof spec === "string" && NON_REGISTRY_SPEC.test(spec)) {
        problems.push(
          `package.json ${field}.${name} is "${spec}", which is not a registry package: ` +
            "the install of an installed copy accepts registry packages only.",
        );
      }
    }
  }
  // npm treats a name listed in both dependencies and optionalDependencies
  // as optional only, and writes it in the lockfile's root entry under
  // optionalDependencies alone (npm 11; tests/check-installed-copy.test.mjs
  // has npm write such a lockfile and compares). Compare what npm compares.
  for (const name of Object.keys(declared.optionalDependencies ?? {})) {
    if (declared.dependencies) delete declared.dependencies[name];
  }

  if (lock.lockfileVersion !== 2 && lock.lockfileVersion !== 3) {
    problems.push(
      `${lockName} has lockfileVersion ${JSON.stringify(lock.lockfileVersion)}: it must be 2 or 3. ` +
        "Write it again with a current npm (`npm install --package-lock-only`).",
    );
    return problems; // an older lockfile has no `packages` map to check
  }

  if (lock.packages !== undefined && !isObject(lock.packages)) {
    problems.push(`${lockName} \`packages\` must be an object, and is not: write the file again with \`npm install --package-lock-only\`.`);
    return problems;
  }
  const packages = lock.packages ?? {};
  const root = packages[""];
  if (!isObject(root)) {
    problems.push(`${lockName} has no root entry (\`packages[""]\`): write it again with \`npm install --package-lock-only\`.`);
  } else {
    for (const field of DEPENDENCY_FIELDS) {
      const locked = isObject(root[field]) ? root[field] : {};
      for (const d of sameEntries(declared[field], locked)) {
        const left = d.inPackageJson === undefined ? "absent from package.json" : `"${d.inPackageJson}" in package.json`;
        const right = d.inLockfile === undefined ? `absent from ${lockName}` : `"${d.inLockfile}" in ${lockName}`;
        problems.push(
          `package.json and ${lockName} do not list the same ${field}: ${d.name} is ${left} and ${right}. ` +
            "The install of an installed copy is skipped when they differ; run `npm install --package-lock-only`.",
        );
      }
    }
  }

  for (const [path, entry] of Object.entries(packages)) {
    if (path === "") continue;
    if (!isObject(entry)) {
      problems.push(`${lockName} entry "${path}" is not an object.`);
      continue;
    }
    if (!/(^|\/)node_modules\//.test(path)) {
      problems.push(`${lockName} entry "${path}" is a workspace or local folder, not a registry package.`);
      continue;
    }
    if (entry.link) {
      problems.push(`${lockName} entry "${path}" is a link to "${entry.resolved}", not a registry package.`);
      continue;
    }
    if (typeof entry.version !== "string" || !EXACT_VERSION.test(entry.version)) {
      problems.push(
        `${lockName} entry "${path}" has no exact \`version\` (found ${JSON.stringify(entry.version)}): ` +
          "a frozen install needs each package pinned to one version.",
      );
      continue;
    }
    if (entry.inBundle) continue; // shipped inside its parent's registry tarball
    if (typeof entry.resolved !== "string") {
      problems.push(`${lockName} entry "${path}" has no \`resolved\` URL, so it is not pinned to a registry tarball.`);
      continue;
    }
    const why = tarballProblem(entry.resolved, registry);
    if (why) {
      const tail = /over http/.test(why) ? "." : ": the install of an installed copy accepts registry packages only.";
      problems.push(`${lockName} entry "${path}" resolves to "${entry.resolved}", which is ${why}${tail}`);
    }
  }

  return problems;
}

// The environment of the npm run: every npm_config_* variable is removed
// (npm exports the settings of a project or user .npmrc to the scripts it
// runs, so `npm run check-installed-copy` would otherwise pass
// legacy-peer-deps on), and the user config, global config and cache point
// into the temporary folder.
export function installEnv(base, { userconfig, globalconfig, cache, registry }) {
  const env = {};
  for (const [key, value] of Object.entries(base)) {
    if (!/^npm_config_/i.test(key)) env[key] = value;
  }
  env.npm_config_userconfig = userconfig;
  env.npm_config_globalconfig = globalconfig;
  env.npm_config_cache = cache;
  env.npm_config_update_notifier = "false";
  if (registry) env.npm_config_registry = registry;
  return env;
}

// Collects text and keeps its last `limit` characters.
export function outputTail(limit = OUTPUT_LIMIT) {
  let kept = "";
  let dropped = 0;
  return {
    push(chunk) {
      kept += chunk;
      if (kept.length > limit) {
        dropped += kept.length - limit;
        kept = kept.slice(kept.length - limit);
      }
    },
    text() {
      return dropped > 0 ? `[the first ${dropped} characters of npm's output are left out]\n${kept}` : kept;
    },
  };
}

// Stops npm and everything it started. On POSIX npm runs as the leader of
// its own process group, so the whole group goes.
function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  try {
    if (process.platform === "win32") child.kill();
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // already gone
  }
}

// Copies ONLY package.json and the lockfile (`lockName`) from `dir` into a
// new temporary folder and runs `npm ci --ignore-scripts` there, with empty
// npm config files and an empty cache, for at most `timeoutMs`.
//
// Resolves to { ok, status, output, missing, timedOut, elapsedMs }, where
// `missing` names each direct dependency that is not on disk after the
// install. The temporary folder is removed before it resolves, and also
// when this process gets SIGINT or SIGTERM during the install.
export async function runInstall(dir, { registry, lockName = "package-lock.json", timeoutMs = INSTALL_LIMIT_MS, env = process.env } = {}) {
  const scratch = mkdtempSync(join(tmpdir(), "mif-docs-installed-copy-"));
  let child = null;
  const cleanUp = () => {
    if (child) stop(child);
    rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
  };
  const handlers = {};
  for (const signal of ["SIGINT", "SIGTERM"]) {
    handlers[signal] = () => {
      cleanUp();
      // End the way the signal would have ended this process.
      process.removeListener(signal, handlers[signal]);
      process.kill(process.pid, signal);
    };
    process.on(signal, handlers[signal]);
  }

  try {
    const install = join(scratch, "install");
    const npmHome = join(scratch, "npm");
    mkdirSync(install);
    mkdirSync(npmHome);
    copyFileSync(join(dir, "package.json"), join(install, "package.json"));
    copyFileSync(join(dir, lockName), join(install, lockName));
    const userconfig = join(npmHome, "user-npmrc");
    const globalconfig = join(npmHome, "global-npmrc");
    writeFileSync(userconfig, "");
    writeFileSync(globalconfig, "");

    const tail = outputTail();
    const started = Date.now();
    let timedOut = false;
    const outcome = await new Promise((done) => {
      child = spawn("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"], {
        cwd: install,
        env: installEnv(env, { userconfig, globalconfig, cache: join(npmHome, "cache"), registry }),
        stdio: ["ignore", "pipe", "pipe"],
        shell: process.platform === "win32",
        detached: process.platform !== "win32",
      });
      const timer = setTimeout(() => {
        timedOut = true;
        stop(child);
      }, timeoutMs);
      child.stdout.setEncoding("utf8").on("data", (chunk) => tail.push(chunk));
      child.stderr.setEncoding("utf8").on("data", (chunk) => tail.push(chunk));
      child.on("error", (error) => {
        clearTimeout(timer);
        done({ status: null, error });
      });
      child.on("close", (status) => {
        clearTimeout(timer);
        done({ status });
      });
    });
    const elapsedMs = Date.now() - started;

    // npm ends a failure by naming log files in its cache, which is inside
    // the temporary folder and is removed below: leave those lines out.
    let output = tail
      .text()
      .split("\n")
      .filter((line) => !line.includes(scratch) && !/For a full report see:|A complete log of this run/.test(line))
      .join("\n")
      .trim();
    if (outcome.error) output = `${output}\n${outcome.error.message}`.trim();
    if (timedOut || outcome.error || outcome.status !== 0) {
      return { ok: false, status: outcome.status, output, missing: [], timedOut, elapsedMs };
    }
    // npm can exit 0 and still leave a direct dependency out (an optional
    // one it could not place), so look for each one on disk.
    const pkg = JSON.parse(readFileSync(join(install, "package.json"), "utf8"));
    const missing = Object.keys(pkg.dependencies ?? {}).filter(
      (name) => !(name in (pkg.optionalDependencies ?? {})) && !existsSync(join(install, "node_modules", name, "package.json")),
    );
    return { ok: missing.length === 0, status: 0, output, missing, timedOut, elapsedMs };
  } finally {
    for (const [signal, handler] of Object.entries(handlers)) process.removeListener(signal, handler);
    cleanUp();
  }
}

function seconds(ms) {
  const s = ms / 1000;
  return Number.isInteger(s) ? String(s) : s.toFixed(1);
}

// "took 6.1 s of the 60 s limit"
export function margin(elapsedMs, timeoutMs) {
  return `took ${(elapsedMs / 1000).toFixed(1)} s of the ${seconds(timeoutMs)} s limit`;
}

// One sentence on why the install failed, for the common causes.
export function explainFailure(result, timeoutMs = INSTALL_LIMIT_MS) {
  const output = result.output ?? "";
  if (result.timedOut) {
    return (
      `the install did not finish within the limit of ${seconds(timeoutMs)} s and was stopped. ` +
      `An installed copy's install is stopped after ${seconds(INSTALL_LIMIT_MS)} s, so a slower one leaves no node_modules.`
    );
  }
  if (/ERESOLVE/.test(output)) {
    return (
      "npm could not resolve the dependency tree without `legacy-peer-deps` (ERESOLVE). " +
      "An installed copy's install reads no .npmrc, so a peer conflict that a project or user .npmrc hides in a checkout fails there."
    );
  }
  if (/EUSAGE|in sync/.test(output)) {
    return "package.json and the lockfile are not in sync; run `npm install --package-lock-only`.";
  }
  if (/ENOENT.*npm|spawn npm/.test(output)) {
    return "npm could not be started; it must be on PATH.";
  }
  if (/ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|network/i.test(output)) {
    return "npm could not reach the registry. This check makes a real install and needs the network.";
  }
  return "`npm ci --ignore-scripts` failed in a folder that holds only package.json and the lockfile.";
}
