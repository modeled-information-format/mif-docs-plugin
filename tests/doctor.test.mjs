// Tests for the mif-rs tooling doctor check (scripts/doctor.mjs, mif-docs-plugin#39).
//
// The lib pieces (PATH resolution, version comparison) are tested directly
// with injected inputs so they don't depend on what is actually installed on
// the machine running the tests. The CLI itself is exercised as a subprocess
// only to prove the one invariant that matters for an advisory tool: it must
// always exit 0, regardless of what it finds.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { join, dirname, delimiter } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { findOnPath, compareVersions, servesSkills } from '../scripts/lib/doctor.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('findOnPath returns null when the binary is nowhere on PATH', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'doctor-test-'));
  try {
    assert.equal(findOnPath('definitely-not-a-real-binary', { pathEnv: scratch }), null);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('findOnPath finds an executable file on PATH (POSIX)', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'doctor-test-'));
  const bin = join(scratch, 'fake-tool');
  writeFileSync(bin, '#!/bin/sh\necho hi\n');
  chmodSync(bin, 0o755);
  try {
    assert.equal(findOnPath('fake-tool', { pathEnv: scratch, platform: 'linux' }), bin);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('findOnPath ignores a non-executable file with the right name', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'doctor-test-'));
  const bin = join(scratch, 'fake-tool');
  writeFileSync(bin, 'not executable');
  chmodSync(bin, 0o644);
  try {
    assert.equal(findOnPath('fake-tool', { pathEnv: scratch, platform: 'linux' }), null);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('findOnPath appends .exe on win32', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'doctor-test-'));
  const bin = join(scratch, 'fake-tool.exe');
  writeFileSync(bin, 'stub');
  chmodSync(bin, 0o755);
  try {
    assert.equal(findOnPath('fake-tool', { pathEnv: scratch, platform: 'win32' }), bin);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('findOnPath checks every PATH entry, not just the first', () => {
  const scratchA = mkdtempSync(join(tmpdir(), 'doctor-test-a-'));
  const scratchB = mkdtempSync(join(tmpdir(), 'doctor-test-b-'));
  const bin = join(scratchB, 'fake-tool');
  writeFileSync(bin, 'stub');
  chmodSync(bin, 0o755);
  try {
    const pathEnv = [scratchA, scratchB].join(delimiter);
    assert.equal(findOnPath('fake-tool', { pathEnv, platform: 'linux' }), bin);
  } finally {
    rmSync(scratchA, { recursive: true, force: true });
    rmSync(scratchB, { recursive: true, force: true });
  }
});

test('compareVersions detects a match', () => {
  assert.equal(compareVersions('mif-cli 0.6.0', 'v0.6.0').stale, false);
});

test('compareVersions detects staleness', () => {
  const cmp = compareVersions('mif-cli 0.3.1', 'v0.6.0');
  assert.equal(cmp.stale, true);
  assert.equal(cmp.relation, 'behind');
  assert.equal(cmp.local, '0.3.1');
  assert.equal(cmp.latest, '0.6.0');
});

test('compareVersions does not report a local build ahead of the latest release as stale', () => {
  // A dev build newer than the last tagged release is not a problem -- only
  // "behind" should ever set stale: true.
  const cmp = compareVersions('mif-cli 0.7.0', 'v0.6.0');
  assert.equal(cmp.relation, 'ahead');
  assert.equal(cmp.stale, false);
});

test('compareVersions returns null when the local version is unknown (--version printed nothing)', () => {
  assert.equal(compareVersions(null, 'v0.6.0'), null);
});

test('compareVersions returns null when the latest tag could not be resolved', () => {
  assert.equal(compareVersions('mif-cli 0.6.0', null), null);
});

test('compareVersions returns null on an unparseable version string', () => {
  assert.equal(compareVersions('mif-cli dev-build', 'v0.6.0'), null);
});

test('servesSkills: mif-mcp serves the mif-docs skills from 0.17.0 on', () => {
  assert.equal(servesSkills('mif-mcp 0.17.0'), true);
  assert.equal(servesSkills('mif-mcp 0.18.1'), true);
  assert.equal(servesSkills('mif-mcp 1.0.0'), true);
  assert.equal(servesSkills('mif-mcp 0.16.0'), false);
  assert.equal(servesSkills('mif-mcp 0.3.1'), false);
});

test('servesSkills: no --version output means a release before 0.16.0 or a broken binary, so no skills', () => {
  assert.equal(servesSkills(null), false);
  assert.equal(servesSkills(''), false);
});

test('servesSkills: an unparseable version is unknown, not a verdict', () => {
  assert.equal(servesSkills('mif-mcp dev-build'), null);
});

// A stub binary on a scratch PATH: prints `out` on any invocation, or exits
// 1 with nothing when `out` is null.
function runDoctorWith(stubs) {
  const scratch = mkdtempSync(join(tmpdir(), 'doctor-test-'));
  for (const [name, out] of Object.entries(stubs)) {
    const p = join(scratch, name);
    writeFileSync(p, out === null ? '#!/bin/sh\nexit 1\n' : `#!/bin/sh\necho "${out}"\n`);
    chmodSync(p, 0o755);
  }
  try {
    return spawnSync(process.execPath, [join(root, 'scripts/doctor.mjs')], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, PATH: scratch },
    });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

test('the doctor CLI reads mif-mcp --version and reports a current one without a skills warning', () => {
  const r = runDoctorWith({ 'mif-cli': 'mif-cli 0.18.1', 'mif-mcp': 'mif-mcp 0.18.1' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /mif-mcp: .* -- mif-mcp 0\.18\.1/);
  assert.doesNotMatch(r.stdout, /CANNOT SERVE SKILLS/);
  assert.doesNotMatch(r.stdout, /VERSION CHECK FAILED/);
  assert.doesNotMatch(r.stdout, /optional/i);
});

test('the doctor CLI reports a mif-mcp older than 0.17.0 as unable to serve skills', () => {
  const r = runDoctorWith({ 'mif-cli': 'mif-cli 0.16.0', 'mif-mcp': 'mif-mcp 0.16.0' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /mif-mcp: .* -- mif-mcp 0\.16\.0.*CANNOT SERVE SKILLS.*0\.17\.0 or later/);
  // mif-cli serves no skills, so it carries no such note at any version.
  assert.doesNotMatch(r.stdout, /mif-cli:.*SKILLS/);
});

test('the doctor CLI reports a version failure for either binary, and no skills for a silent mif-mcp', () => {
  // mif-mcp has printed a version since 0.16.0, so silence is no longer
  // "by design": it is a release older than that, or a broken binary.
  const r = runDoctorWith({ 'mif-cli': null, 'mif-mcp': null });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /mif-cli:.*VERSION CHECK FAILED/);
  assert.match(r.stdout, /mif-mcp:.*VERSION CHECK FAILED.*before 0\.16\.0.*CANNOT SERVE SKILLS/);
  assert.doesNotMatch(r.stdout, /by design/);
});
