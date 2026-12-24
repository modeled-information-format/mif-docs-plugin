// installed-copy.mjs (lib) -- the pieces of scripts/check-installed-copy.mjs,
// kept apart from the CLI so the tests can run them on fixture files.
//
// When a copy of mif-docs is installed as a plugin, the client installs the
// npm packages itself, and not in the repository: the package manager runs
// in a folder that holds only a copy of package.json and package-lock.json,
// with scripts off and a frozen lockfile, and it accepts registry packages
// only. The install is skipped when package.json has `overrides` or when the
// two files do not list the same dependencies. So a dependency change can
// pass `npm ci` in a checkout (where a project .npmrc or a developer's own
// ~/.npmrc is read) and still fail in every installed copy, which leaves the
// copy with no node_modules: mif-validate cannot run and the fail-closed
// guard hooks/mif-guard.mjs blocks writes.
//
// checkManifests() makes the static checks. runInstall() makes the real
// install the way an installed copy gets it.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DEPENDENCY_FIELDS = ["dependencies", "optionalDependencies", "devDependencies", "peerDependencies"];

// A spec in package.json that names something other than a registry package.
// `owner/repo` is npm's short form for a GitHub repository.
const NON_REGISTRY_SPEC = /^(git[+:]|github:|gitlab:|bitbucket:|gist:|file:|link:|workspace:|https?:|\.{0,2}\/|~\/|[\w.-]+\/[\w.-]+(#.*)?$)/;

function sameEntries(a = {}, b = {}) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const differences = [];
  for (const key of [...keys].sort()) {
    if (a[key] !== b[key]) differences.push({ name: key, inPackageJson: a[key], inLockfile: b[key] });
  }
  return differences;
}

// A registry tarball is served over http(s) at <registry>/<name>/-/<file>.tgz.
// Every other form (git+ssh, git+https, file:, a GitHub codeload tarball) is
// not one.
function isRegistryTarball(resolved) {
  let url;
  try {
    url = new URL(resolved);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  return url.pathname.includes("/-/") && url.pathname.endsWith(".tgz");
}

// Returns a list of problems, each one sentence that names its cause. An
// empty list means the static checks pass.
export function checkManifests(pkg, lock) {
  const problems = [];

  if (pkg.overrides !== undefined) {
    problems.push(
      "package.json has `overrides`: the install of an installed copy does not apply them and is skipped. " +
        "Remove them (lint tooling overrides belong in tools/lint/package.json).",
    );
  }

  for (const field of DEPENDENCY_FIELDS) {
    for (const [name, spec] of Object.entries(pkg[field] ?? {})) {
      if (typeof spec === "string" && NON_REGISTRY_SPEC.test(spec)) {
        problems.push(
          `package.json ${field}.${name} is "${spec}", which is not a registry package: ` +
            "the install of an installed copy accepts registry packages only.",
        );
      }
    }
  }

  if (lock.lockfileVersion !== 2 && lock.lockfileVersion !== 3) {
    problems.push(
      `package-lock.json has lockfileVersion ${JSON.stringify(lock.lockfileVersion)}: it must be 2 or 3. ` +
        "Write it again with a current npm (`npm install --package-lock-only`).",
    );
    return problems; // an older lockfile has no `packages` map to check
  }

  const packages = lock.packages ?? {};
  const root = packages[""];
  if (!root) {
    problems.push('package-lock.json has no root entry (`packages[""]`): write it again with `npm install --package-lock-only`.');
  } else {
    for (const field of DEPENDENCY_FIELDS) {
      for (const d of sameEntries(pkg[field], root[field])) {
        const left = d.inPackageJson === undefined ? "absent from package.json" : `"${d.inPackageJson}" in package.json`;
        const right = d.inLockfile === undefined ? "absent from package-lock.json" : `"${d.inLockfile}" in package-lock.json`;
        problems.push(
          `package.json and package-lock.json do not list the same ${field}: ${d.name} is ${left} and ${right}. ` +
            "The install of an installed copy is skipped when they differ; run `npm install --package-lock-only`.",
        );
      }
    }
  }

  for (const [path, entry] of Object.entries(packages)) {
    if (path === "") continue;
    if (!/(^|\/)node_modules\//.test(path)) {
      problems.push(`package-lock.json entry "${path}" is a workspace or local folder, not a registry package.`);
      continue;
    }
    if (entry.link) {
      problems.push(`package-lock.json entry "${path}" is a link to "${entry.resolved}", not a registry package.`);
      continue;
    }
    if (entry.inBundle) continue; // shipped inside its parent's registry tarball
    if (typeof entry.resolved !== "string") {
      problems.push(`package-lock.json entry "${path}" has no \`resolved\` URL, so it is not pinned to a registry tarball.`);
      continue;
    }
    if (!isRegistryTarball(entry.resolved)) {
      problems.push(
        `package-lock.json entry "${path}" resolves to "${entry.resolved}", which is not a registry tarball ` +
          "(a git, GitHub, file or remote-archive dependency): the install of an installed copy accepts registry packages only.",
      );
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

// Copies ONLY package.json and package-lock.json from `dir` into a new
// temporary folder and runs `npm ci --ignore-scripts` there, with empty npm
// config files and an empty cache. Returns { ok, status, output, missing },
// where `missing` names each direct dependency that is not on disk after the
// install. The temporary folder is removed before returning.
export function runInstall(dir, { registry, timeoutMs = 600000, env = process.env } = {}) {
  const scratch = mkdtempSync(join(tmpdir(), "mif-docs-installed-copy-"));
  try {
    const install = join(scratch, "install");
    const npmHome = join(scratch, "npm");
    mkdirSync(install);
    mkdirSync(npmHome);
    copyFileSync(join(dir, "package.json"), join(install, "package.json"));
    copyFileSync(join(dir, "package-lock.json"), join(install, "package-lock.json"));
    const userconfig = join(npmHome, "user-npmrc");
    const globalconfig = join(npmHome, "global-npmrc");
    writeFileSync(userconfig, "");
    writeFileSync(globalconfig, "");

    const result = spawnSync("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"], {
      cwd: install,
      env: installEnv(env, { userconfig, globalconfig, cache: join(npmHome, "cache"), registry }),
      encoding: "utf8",
      timeout: timeoutMs,
      stdio: ["ignore", "pipe", "pipe"],
      shell: process.platform === "win32",
    });
    // npm ends a failure by naming log files in its cache, which is inside
    // the temporary folder and is removed below: leave those lines out.
    const output = `${result.stdout ?? ""}${result.stderr ?? ""}`
      .split("\n")
      .filter((line) => !line.includes(scratch) && !/For a full report see:|A complete log of this run/.test(line))
      .join("\n")
      .trim();
    if (result.error) {
      return { ok: false, status: null, output: `${output}\n${result.error.message}`.trim(), missing: [] };
    }
    // npm can exit 0 and still leave a direct dependency out (an optional
    // one it could not place), so look for each one on disk.
    const pkg = JSON.parse(readFileSync(join(install, "package.json"), "utf8"));
    const missing = Object.keys(pkg.dependencies ?? {}).filter(
      (name) => !existsSync(join(install, "node_modules", name, "package.json")),
    );
    return { ok: result.status === 0 && missing.length === 0, status: result.status, output, missing };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

// One sentence on why npm failed, for the common causes.
export function explainFailure(output) {
  if (/ERESOLVE/.test(output)) {
    return (
      "npm could not resolve the dependency tree without `legacy-peer-deps` (ERESOLVE). " +
      "An installed copy's install reads no .npmrc, so a peer conflict that a project or user .npmrc hides in a checkout fails there."
    );
  }
  if (/EUSAGE|in sync/.test(output)) {
    return "package.json and package-lock.json are not in sync; run `npm install --package-lock-only`.";
  }
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|network/i.test(output)) {
    return "npm could not reach the registry. This check makes a real install and needs the network.";
  }
  return "`npm ci --ignore-scripts` failed in a folder that holds only package.json and package-lock.json.";
}
