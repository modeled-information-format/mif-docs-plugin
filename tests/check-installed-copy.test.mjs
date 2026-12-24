// Tests for the installed-copy install check (scripts/check-installed-copy.mjs
// and scripts/lib/installed-copy.mjs).
//
// The static checks are tested on objects. The install itself is tested
// against a stand-in npm registry that this file starts on 127.0.0.1 and
// fills with two tiny packages, so no test here needs the network: the CI
// step that runs the check on the real package.json and package-lock.json
// against the real registry (the `validate` job) is the proof for those.
//
// The stand-in registry holds:
//   host@1.0.0   peerDependencies: { plug: "^1.0.0" }
//   plug@1.0.0, plug@2.0.0
// so { host 1.0.0, plug 2.0.0 } is a peer conflict that only
// legacy-peer-deps accepts, the shape of mif-docs-plugin#314.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { checkManifests, findLockfile, installEnv, outputTail } from '../scripts/lib/installed-copy.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(root, 'scripts', 'check-installed-copy.mjs');

// --- a stand-in registry -------------------------------------------------

// One-file ustar archive, gzipped: package/package.json, which is all npm
// needs to place a package.
function tarball(manifest) {
  const body = Buffer.from(JSON.stringify(manifest));
  const header = Buffer.alloc(512);
  header.write('package/package.json', 0);
  header.write('0000644\0', 100);
  header.write('0000000\0', 108);
  header.write('0000000\0', 116);
  header.write(body.length.toString(8).padStart(11, '0') + '\0', 124);
  header.write('00000000000\0', 136);
  header.write('        ', 148); // checksum field counts as spaces while summing
  header.write('0', 156);
  header.write('ustar\0' + '00', 257);
  let sum = 0;
  for (const byte of header) sum += byte;
  header.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  const padding = Buffer.alloc((512 - (body.length % 512)) % 512);
  return gzipSync(Buffer.concat([header, body, padding, Buffer.alloc(1024)]));
}

const MANIFESTS = [
  { name: 'host', version: '1.0.0', peerDependencies: { plug: '^1.0.0' } },
  { name: 'plug', version: '1.0.0' },
  { name: 'plug', version: '2.0.0' },
];

let server;
let registry; // http://127.0.0.1:<port>
const published = new Map(); // "<name>@<version>" -> { manifest, tgz, integrity }
let scratch;
let delayMs = 0; // a test sets this to make the stand-in registry answer late

function tarballUrl(name, version) {
  return `${registry}/${name}/-/${name}-${version}.tgz`;
}

before(async () => {
  for (const manifest of MANIFESTS) {
    const tgz = tarball(manifest);
    const integrity = 'sha512-' + createHash('sha512').update(tgz).digest('base64');
    published.set(`${manifest.name}@${manifest.version}`, { manifest, tgz, integrity });
  }
  server = createServer(async (req, res) => {
    if (delayMs > 0) await new Promise((done) => setTimeout(done, delayMs));
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.match(/^\/([^/]+)\/-\/\1-(.+)\.tgz$/);
    if (file && published.has(`${file[1]}@${file[2]}`)) {
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      res.end(published.get(`${file[1]}@${file[2]}`).tgz);
      return;
    }
    const name = path.slice(1);
    const versions = {};
    for (const { manifest, integrity } of published.values()) {
      if (manifest.name !== name) continue;
      versions[manifest.version] = {
        ...manifest,
        dist: { tarball: tarballUrl(name, manifest.version), integrity },
      };
    }
    const all = Object.keys(versions);
    if (all.length === 0) {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end('{"error":"not found"}');
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ name, 'dist-tags': { latest: all[all.length - 1] }, versions }));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  registry = `http://127.0.0.1:${server.address().port}`;
  scratch = mkdtempSync(join(tmpdir(), 'installed-copy-test-'));
});

after(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  rmSync(scratch, { recursive: true, force: true });
});

// --- fixtures ------------------------------------------------------------

// A package.json and the package-lock.json npm writes for it, with host and
// the given version of plug as direct dependencies.
function pair(plugVersion) {
  const dependencies = { host: '1.0.0', plug: plugVersion };
  const pkg = { name: 'fixture', version: '1.0.0', private: true, dependencies };
  const entry = (name, version) => {
    const { manifest, integrity } = published.get(`${name}@${version}`);
    const out = { version, resolved: tarballUrl(name, version), integrity };
    if (manifest.peerDependencies) out.peerDependencies = manifest.peerDependencies;
    return out;
  };
  const lock = {
    name: 'fixture',
    version: '1.0.0',
    lockfileVersion: 3,
    requires: true,
    packages: {
      '': { name: 'fixture', version: '1.0.0', dependencies: { ...dependencies } },
      'node_modules/host': entry('host', '1.0.0'),
      'node_modules/plug': entry('plug', plugVersion),
    },
  };
  return { pkg, lock };
}

function writePair(name, { pkg, lock }) {
  const dir = join(scratch, name);
  mkdirSync(dir);
  writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg, null, 2));
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify(lock, null, 2));
  return dir;
}

// Asynchronous on purpose: the stand-in registry runs in this process, so a
// spawnSync here would stop it from answering.
// start() returns the child too, for the test that sends it a signal.
function start(command, args, options = {}) {
  const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], ...options });
  const closed = new Promise((done, fail) => {
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', fail);
    child.on('close', (status, signal) => done({ status, signal, output }));
  });
  return { child, closed };
}

function run(command, args, options = {}) {
  return start(command, args, options).closed;
}

function check(dir, env = process.env, extra = []) {
  return run(process.execPath, [CLI, '--dir', dir, '--registry', registry, ...extra], { env });
}

function tempFolders() {
  return readdirSync(tmpdir()).filter((name) => name.startsWith('mif-docs-installed-copy-'));
}

// --- the install ---------------------------------------------------------

test('a pair that installs passes, and the temporary folder is removed', async () => {
  const dir = writePair('installs', pair('1.0.0'));
  const existing = tempFolders();
  const result = await check(dir);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /OK -- added 2 packages/);
  assert.deepEqual(tempFolders(), existing);
  // The source folder is only read: nothing is installed beside the files.
  assert.deepEqual(readdirSync(dir).sort(), ['package-lock.json', 'package.json']);
});

test('a peer conflict fails with ERESOLVE even when .npmrc files set legacy-peer-deps', async () => {
  const dir = writePair('peer-conflict', pair('2.0.0'));
  // Every place a checkout could pick the setting up from: a project .npmrc
  // beside the files, a user .npmrc, and the variable npm exports to the
  // scripts it runs when either of those sets it.
  writeFileSync(join(dir, '.npmrc'), 'legacy-peer-deps=true\n');
  const userconfig = join(scratch, 'user-npmrc-with-legacy-peer-deps');
  writeFileSync(userconfig, 'legacy-peer-deps=true\n');
  const env = {
    ...process.env,
    npm_config_userconfig: userconfig,
    npm_config_legacy_peer_deps: 'true',
    NPM_CONFIG_LEGACY_PEER_DEPS: 'true',
  };

  // Control: the same two files DO install where the project .npmrc is read,
  // so the failure below is the peer conflict and not a broken fixture.
  const control = await run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--dry-run'], {
    cwd: dir,
    shell: process.platform === 'win32',
    env: installEnv(process.env, {
      userconfig: join(scratch, 'absent-user-npmrc'),
      globalconfig: join(scratch, 'absent-global-npmrc'),
      cache: join(scratch, 'control-cache'),
      registry,
    }),
  });
  assert.equal(control.status, 0, control.output);

  const existing = tempFolders();
  const result = await check(dir, env);
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /ERESOLVE/);
  assert.match(result.output, /peer plug@"\^1\.0\.0" from host@1\.0\.0/);
  assert.match(result.output, /FAIL -- npm could not resolve the dependency tree without `legacy-peer-deps`/);
  assert.deepEqual(tempFolders(), existing);
});

// --- what makes the install be skipped or refused ------------------------

test('package.json with overrides fails before any install', async () => {
  const fixture = pair('1.0.0');
  fixture.pkg.overrides = { plug: '1.0.0' };
  assert.match(checkManifests(fixture.pkg, fixture.lock, { registry }).join('\n'), /package\.json has `overrides`/);
  const result = await check(writePair('overrides', fixture));
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /package\.json has `overrides`/);
  assert.doesNotMatch(result.output, /running `npm ci/);
});

test('a lockfile with a git dependency fails', async () => {
  const fixture = pair('1.0.0');
  fixture.lock.packages['node_modules/plug'] = {
    version: '1.0.0',
    resolved: 'git+ssh://git@github.com/example/plug.git#0123456789abcdef0123456789abcdef01234567',
  };
  const problems = checkManifests(fixture.pkg, fixture.lock, { registry });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /"node_modules\/plug" resolves to "git\+ssh:.*not a registry tarball/);
  const result = await check(writePair('git-dependency', fixture));
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /not a registry tarball/);
});

test('git, GitHub, file, link and workspace dependencies are each refused', () => {
  const specs = {
    'git+https://example.com/a/plug.git': /not a registry package/,
    'github:example/plug': /not a registry package/,
    'example/plug': /not a registry package/,
    'file:../plug': /not a registry package/,
    'link:../plug': /not a registry package/,
    'workspace:*': /not a registry package/,
    'https://example.com/plug.tar.gz': /not a registry package/,
  };
  for (const [spec, expected] of Object.entries(specs)) {
    const fixture = pair('1.0.0');
    fixture.pkg.dependencies.plug = spec;
    fixture.lock.packages[''].dependencies.plug = spec;
    assert.match(checkManifests(fixture.pkg, fixture.lock, { registry }).join('\n'), expected, spec);
  }

  const linked = pair('1.0.0');
  linked.lock.packages['node_modules/plug'] = { resolved: 'packages/plug', link: true };
  linked.lock.packages['packages/plug'] = { version: '1.0.0' };
  const problems = checkManifests(linked.pkg, linked.lock, { registry }).join('\n');
  assert.match(problems, /"node_modules\/plug" is a link/);
  assert.match(problems, /"packages\/plug" is a workspace or local folder/);

  const archive = pair('1.0.0');
  archive.lock.packages['node_modules/plug'].resolved = 'https://codeload.github.com/example/plug/tar.gz/0123456';
  assert.match(checkManifests(archive.pkg, archive.lock, { registry }).join('\n'), /not a registry tarball/);
});

test('registry specs are accepted: ranges, tags and npm: aliases', () => {
  for (const spec of ['1.0.0', '^1.0.0', '>=1 <2', '1.x', 'latest', 'npm:@scope/other@^1.0.0']) {
    const fixture = pair('1.0.0');
    fixture.pkg.dependencies.plug = spec;
    fixture.lock.packages[''].dependencies.plug = spec;
    assert.deepEqual(checkManifests(fixture.pkg, fixture.lock, { registry }), [], spec);
  }
});

test('a mismatch between package.json and the lockfile fails', async () => {
  const version = pair('1.0.0');
  version.pkg.dependencies.plug = '2.0.0';
  assert.match(
    checkManifests(version.pkg, version.lock, { registry }).join('\n'),
    /do not list the same dependencies: plug is "2\.0\.0" in package\.json and "1\.0\.0" in package-lock\.json/,
  );

  const added = pair('1.0.0');
  added.pkg.dependencies.extra = '1.0.0';
  assert.match(checkManifests(added.pkg, added.lock, { registry }).join('\n'), /extra is "1\.0\.0" in package\.json and absent from package-lock\.json/);

  const removed = pair('1.0.0');
  delete removed.pkg.dependencies.host;
  assert.match(checkManifests(removed.pkg, removed.lock, { registry }).join('\n'), /host is absent from package\.json and "1\.0\.0" in package-lock\.json/);

  const result = await check(writePair('mismatch', version));
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /do not list the same dependencies/);
});

test('lockfileVersion must be 2 or 3', () => {
  for (const lockfileVersion of [2, 3]) {
    const fixture = pair('1.0.0');
    fixture.lock.lockfileVersion = lockfileVersion;
    assert.deepEqual(checkManifests(fixture.pkg, fixture.lock, { registry }), []);
  }
  for (const lockfileVersion of [1, 4, undefined]) {
    const fixture = pair('1.0.0');
    fixture.lock.lockfileVersion = lockfileVersion;
    assert.match(checkManifests(fixture.pkg, fixture.lock, { registry }).join('\n'), /it must be 2 or 3/);
  }
});

test('a missing package-lock.json fails with its path', async () => {
  const dir = join(scratch, 'no-lockfile');
  mkdirSync(dir);
  writeFileSync(join(dir, 'package.json'), '{}');
  const result = await check(dir);
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /package-lock\.json does not exist/);
});

// --- the environment of the install --------------------------------------

test('installEnv drops every npm_config_* variable and points npm at the given files', () => {
  const env = installEnv(
    { PATH: '/bin', npm_config_legacy_peer_deps: 'true', NPM_CONFIG_REGISTRY: 'https://example.com/', npm_config_userconfig: '/home/me/.npmrc' },
    { userconfig: '/t/user', globalconfig: '/t/global', cache: '/t/cache' },
  );
  assert.deepEqual(env, {
    PATH: '/bin',
    npm_config_userconfig: '/t/user',
    npm_config_globalconfig: '/t/global',
    npm_config_cache: '/t/cache',
    npm_config_update_notifier: 'false',
  });
});

// --- this repository's own files -----------------------------------------

test("this repository's package.json and package-lock.json pass the static checks", () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  assert.deepEqual(checkManifests(pkg, lock), []);
});

// --- the time limit ------------------------------------------------------

test('the elapsed time and the limit are printed on success', async () => {
  const result = await check(writePair('margin', pair('1.0.0')));
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /OK -- added 2 packages.*\(took \d+\.\d s of the 60 s limit\)/);
});

test('an install that outlasts the limit is stopped and fails as a timeout', async () => {
  const dir = writePair('slow', pair('1.0.0'));
  const existing = tempFolders();
  delayMs = 4000;
  try {
    const started = Date.now();
    const result = await check(dir, process.env, ['--timeout-ms', '700']);
    assert.equal(result.status, 1, result.output);
    assert.ok(Date.now() - started < 3500, `stopped late: ${Date.now() - started} ms`);
    assert.match(result.output, /FAIL -- the install did not finish within the limit of 0\.7 s/);
    assert.doesNotMatch(result.output, /could not reach the registry/);
    assert.deepEqual(tempFolders(), existing);
  } finally {
    delayMs = 0;
  }
});

test('--timeout-ms must be a positive whole number', async () => {
  const result = await check(writePair('bad-limit', pair('1.0.0')), process.env, ['--timeout-ms', 'soon']);
  assert.equal(result.status, 2, result.output);
});

// --- https and exact versions --------------------------------------------

test('an http tarball link is accepted only from the --registry origin', () => {
  const fixture = pair('1.0.0'); // its links are http://127.0.0.1:<port>/...
  assert.deepEqual(checkManifests(fixture.pkg, fixture.lock, { registry }), []);
  assert.deepEqual(checkManifests(fixture.pkg, fixture.lock, { registry: `${registry}/` }), []);

  const none = checkManifests(fixture.pkg, fixture.lock).join('\n');
  assert.match(none, /"node_modules\/plug" resolves to "http:\/\/127\.0\.0\.1.*over http/);
  const other = checkManifests(fixture.pkg, fixture.lock, { registry: 'http://127.0.0.1:1' }).join('\n');
  assert.match(other, /over http/);
  const real = checkManifests(fixture.pkg, fixture.lock, { registry: 'https://registry.npmjs.org' }).join('\n');
  assert.match(real, /over http/);

  const insecure = pair('1.0.0');
  insecure.lock.packages['node_modules/plug'].resolved = 'http://registry.npmjs.org/plug/-/plug-1.0.0.tgz';
  const problems = checkManifests(insecure.pkg, insecure.lock, { registry });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /over http/);

  const secure = pair('1.0.0');
  secure.lock.packages['node_modules/plug'].resolved = 'https://registry.npmjs.org/plug/-/plug-1.0.0.tgz';
  secure.lock.packages['node_modules/host'].resolved = 'https://registry.npmjs.org/host/-/host-1.0.0.tgz';
  assert.deepEqual(checkManifests(secure.pkg, secure.lock), []);
});

test('each lockfile entry must carry an exact version', () => {
  for (const version of [undefined, '^1.0.0', '1.x', 'latest', 1, '']) {
    const fixture = pair('1.0.0');
    if (version === undefined) delete fixture.lock.packages['node_modules/plug'].version;
    else fixture.lock.packages['node_modules/plug'].version = version;
    const problems = checkManifests(fixture.pkg, fixture.lock, { registry });
    assert.equal(problems.length, 1, String(version));
    assert.match(problems[0], /"node_modules\/plug" has no exact `version`/);
  }
  for (const version of ['1.0.0', '1.0.0-rc.1', '1.0.0+build.5', '10.20.30-alpha.1+x']) {
    const fixture = pair('1.0.0');
    fixture.lock.packages['node_modules/plug'].version = version;
    assert.deepEqual(checkManifests(fixture.pkg, fixture.lock, { registry }), [], version);
  }
});

// --- which lockfile ------------------------------------------------------

test("another package manager's lockfile beside package.json fails, by name", async () => {
  for (const name of ['bun.lock', 'bun.lockb', 'yarn.lock', 'pnpm-lock.yaml']) {
    const dir = writePair(`with-${name}`, pair('1.0.0'));
    writeFileSync(join(dir, name), '');
    assert.match(findLockfile(dir).problem, new RegExp(name.replace('.', '\\.')));
    const result = await check(dir);
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, new RegExp(`FAIL -- ${name.replace('.', '\\.')} sits beside package\\.json`));
    assert.doesNotMatch(result.output, /running `npm ci/);
  }
});

test('npm-shrinkwrap.json is read and installed in place of package-lock.json', async () => {
  // The package-lock.json here has a git dependency, so the run passes only
  // if it is npm-shrinkwrap.json that is read and copied.
  const good = pair('1.0.0');
  const bad = pair('1.0.0');
  bad.lock.packages['node_modules/plug'].resolved = 'git+ssh://git@github.com/example/plug.git#0123456789abcdef0123456789abcdef01234567';
  const dir = writePair('shrinkwrap', { pkg: good.pkg, lock: bad.lock });
  writeFileSync(join(dir, 'npm-shrinkwrap.json'), JSON.stringify(good.lock, null, 2));
  assert.equal(findLockfile(dir).name, 'npm-shrinkwrap.json');
  const result = await check(dir);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /package\.json and npm-shrinkwrap\.json:/);
  assert.match(result.output, /OK -- added 2 packages/);

  // And a bad npm-shrinkwrap.json fails even beside a good package-lock.json.
  const reversed = writePair('shrinkwrap-bad', good);
  writeFileSync(join(reversed, 'npm-shrinkwrap.json'), JSON.stringify(bad.lock, null, 2));
  const refused = await check(reversed);
  assert.equal(refused.status, 1, refused.output);
  assert.match(refused.output, /npm-shrinkwrap\.json entry "node_modules\/plug" resolves to "git\+ssh/);

  const only = join(scratch, 'shrinkwrap-only');
  mkdirSync(only);
  writeFileSync(join(only, 'package.json'), JSON.stringify(good.pkg));
  writeFileSync(join(only, 'npm-shrinkwrap.json'), JSON.stringify(good.lock));
  const alone = await check(only);
  assert.equal(alone.status, 0, alone.output);
});

// --- signals, long output, files that are not objects --------------------

for (const signal of ['SIGTERM', 'SIGINT']) {
  test(`${signal} during the install removes the temporary folder`, { skip: process.platform === 'win32' }, async () => {
    const dir = writePair(`signal-${signal}`, pair('1.0.0'));
    const existing = new Set(tempFolders());
    delayMs = 8000;
    try {
      const { child, closed } = start(process.execPath, [CLI, '--dir', dir, '--registry', registry]);
      let created = [];
      for (let i = 0; i < 100 && created.length === 0; i++) {
        await new Promise((done) => setTimeout(done, 50));
        created = tempFolders().filter((name) => !existing.has(name));
      }
      assert.equal(created.length, 1, 'the check made its temporary folder');
      // Let npm start inside it, so there is a child to stop as well.
      await new Promise((done) => setTimeout(done, 400));
      child.kill(signal);
      const result = await closed;
      assert.equal(result.signal, signal, result.output);
      assert.equal(existsSync(join(tmpdir(), created[0])), false, 'temporary folder removed');
    } finally {
      delayMs = 0;
    }
  });
}

test('outputTail keeps the end of a long output and says what it dropped', () => {
  const tail = outputTail(10);
  tail.push('abcdefgh');
  assert.equal(tail.text(), 'abcdefgh');
  tail.push('ijklmnop');
  assert.match(tail.text(), /^\[the first 6 characters of npm's output are left out\]\nghijklmnop$/);
});

test('a package.json or lockfile that is JSON but not an object fails clearly', async () => {
  const cases = [
    ['package.json', '[]'],
    ['package.json', 'null'],
    ['package.json', '"text"'],
    ['package-lock.json', 'null'],
    ['package-lock.json', '[1, 2]'],
    ['package-lock.json', '7'],
  ];
  for (const [index, [file, text]] of cases.entries()) {
    const dir = writePair(`not-an-object-${index}`, pair('1.0.0'));
    writeFileSync(join(dir, file), text);
    const result = await check(dir);
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, new RegExp(`FAIL -- .*${file.replace('.', '\\.')} must hold a JSON object`));
    assert.doesNotMatch(result.output, /TypeError|\n\s+at /);
  }
});

test('lockfile fields of the wrong type fail clearly', () => {
  const fixture = pair('1.0.0');
  fixture.lock.packages = [];
  assert.match(checkManifests(fixture.pkg, fixture.lock, { registry }).join('\n'), /`packages` must be an object/);
  const entry = pair('1.0.0');
  entry.lock.packages['node_modules/plug'] = null;
  assert.match(checkManifests(entry.pkg, entry.lock, { registry }).join('\n'), /"node_modules\/plug" is not an object/);
  const deps = pair('1.0.0');
  deps.pkg.dependencies = ['plug'];
  assert.match(checkManifests(deps.pkg, deps.lock, { registry }).join('\n'), /package\.json `dependencies` must be an object/);
});

// --- a name in both dependencies and optionalDependencies ----------------

test('the comparison accepts the lockfile npm itself writes for a name in both dependencies and optionalDependencies', async () => {
  const dir = join(scratch, 'both-fields');
  mkdirSync(dir);
  const pkg = {
    name: 'fixture',
    version: '1.0.0',
    private: true,
    dependencies: { host: '1.0.0', plug: '1.0.0' },
    optionalDependencies: { plug: '1.0.0' },
  };
  writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg, null, 2));
  const env = installEnv(process.env, {
    userconfig: join(scratch, 'absent-user-npmrc'),
    globalconfig: join(scratch, 'absent-global-npmrc'),
    cache: join(scratch, 'both-fields-cache'),
    registry,
  });
  const written = await run('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], {
    cwd: dir,
    env,
    shell: process.platform === 'win32',
  });
  assert.equal(written.status, 0, written.output);
  const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'));
  // What npm does, stated here so a change in npm shows up as a failure:
  // the name stays in optionalDependencies only.
  assert.deepEqual(lock.packages[''].dependencies, { host: '1.0.0' });
  assert.deepEqual(lock.packages[''].optionalDependencies, { plug: '1.0.0' });
  assert.deepEqual(checkManifests(pkg, lock, { registry }), []);
  const result = await check(dir);
  assert.equal(result.status, 0, result.output);

  // A real difference in such a name is still caught.
  const drifted = structuredClone(pkg);
  drifted.dependencies.plug = '2.0.0';
  drifted.optionalDependencies.plug = '2.0.0';
  assert.match(checkManifests(drifted, lock, { registry }).join('\n'), /plug is "2\.0\.0" in package\.json and "1\.0\.0" in/);
});
