#!/usr/bin/env node
// doctor.mjs -- advisory check for the mif-rs tools (mif-cli, mif-mcp).
//
// No gate in this repository depends on either binary (ADR-004 keeps the
// Node engine authoritative), so this script never fails the build or gate
// sequence: it only reports what it finds. mif-mcp is also the server that
// delivers the mif-docs skills to an MCP client, from its 0.17.0 on, so the
// report says when the binary found is too old for that. Surfaced by mif-docs-plugin#39: the mif-mcp
// MCP connector failed with "Executable not found in $PATH" with no earlier
// signal that the binary had never actually been installed, even though the
// .mcp.json registration and install docs were already in place.
//
//   npm run doctor
import { execFileSync } from "node:child_process";
import { findOnPath, compareVersions, servesSkills, SKILLS_SINCE } from "./lib/doctor.mjs";

// Both binaries print "<name> X.Y.Z" on --version. mif-mcp has done so since
// mif-rs 0.16.0 (its CHANGELOG: "The two MCP servers also take --help and
// --version"); an earlier one starts the MCP handshake instead and exits on
// closed stdin with no version. So a mif-mcp that reports no version is
// either older than 0.16.0 or broken, and in both cases cannot serve skills.
const BINARIES = [
  { name: "mif-cli", servesSkills: false },
  { name: "mif-mcp", servesSkills: true },
];
const REPO = "modeled-information-format/mif-rs";
const INSTALL_HOWTO = "docs/how-to/install-mif-mcp-and-mif-cli.md";

function localVersion(path) {
  try {
    // stdio is fully piped so a subprocess's own stderr never leaks into
    // this script's output; timeout is a defensive backstop in case a build
    // waits instead of failing fast.
    return execFileSync(path, ["--version"], {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return null;
  }
}

function latestReleaseTag() {
  try {
    return execFileSync(
      "gh",
      ["release", "view", "--repo", REPO, "--json", "tagName", "-q", ".tagName"],
      { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "pipe"] },
    ).trim();
  } catch {
    return null; // gh missing, unauthenticated, or offline -- advisory only, skip staleness
  }
}

console.log("mif-docs doctor -- mif-rs tooling (advisory only, never fails a gate)\n");

const latest = latestReleaseTag();
let anyMissing = false;

for (const { name: bin, servesSkills: skillServer } of BINARIES) {
  const path = findOnPath(bin);
  if (!path) {
    anyMissing = true;
    console.log(`  ${bin}: NOT FOUND on PATH`);
    continue;
  }
  const version = localVersion(path);
  let line;
  if (version) {
    line = `  ${bin}: ${path} -- ${version}`;
  } else if (skillServer) {
    line = `  ${bin}: ${path} -- VERSION CHECK FAILED (--version gave nothing: a release before 0.16.0, or a broken binary)`;
  } else {
    line = `  ${bin}: ${path} -- VERSION CHECK FAILED (binary found but --version errored; may be corrupted or incompatible)`;
  }
  if (skillServer) {
    const skills = servesSkills(version);
    if (skills === false) line += `  (CANNOT SERVE SKILLS: the mif-docs skills need ${bin} ${SKILLS_SINCE} or later)`;
    else if (skills === null) line += `  (could not tell whether it serves the mif-docs skills, which need ${SKILLS_SINCE} or later)`;
  }
  const cmp = compareVersions(version, latest);
  if (cmp?.stale) line += `  (STALE: latest release is ${latest})`;
  else if (cmp?.relation === "ahead") line += `  (ahead of latest release ${latest}, e.g. a local dev build)`;
  console.log(line);
}

if (latest === null) {
  console.log(`\n  (could not resolve the latest ${REPO} release -- gh missing, unauthenticated, or offline; skipping staleness check)`);
}

if (anyMissing) {
  console.log(`\nInstall the missing binaries: see ${INSTALL_HOWTO}`);
}

console.log("\nNo gate depends on either tool; this check is advisory and always exits 0.");
process.exit(0);
