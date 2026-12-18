// Tests for the portable-skills gate (scripts/sync-skill-references.mjs +
// scripts/lib/skill-references.mjs). A skill is also served as one folder, so
// each shared docs/ page a SKILL.md links to is copied into that skill's
// references/ folder; these prove the copy is rendered as documented (no
// frontmatter, a generated-file notice, site-relative links made absolute)
// and that --check names every way the copies can drift.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { renderCopy, check, sync, SOURCES } from '../scripts/lib/skill-references.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(REPO, 'scripts', 'sync-skill-references.mjs');
const SITE = { origin: 'https://example.test', siteBase: '/base' };

const SOURCE_DOC = [
  '---',
  'id: 00000000-0000-4000-8000-000000000001',
  'type: semantic',
  "created: '2026-01-01T00:00:00Z'",
  '---',
  '',
  '# Diagram color reference',
  '',
  'See the [catalog](../genre-and-cli-catalog/) and [the',
  'taxonomy](../../explanation/documentation-taxonomy/#the-three-kinds), then the',
  '[catalog](../genre-and-cli-catalog/) again. An [external](https://example.org/x)',
  'link, an [anchor](#rules) and `[code](../not-a-link/)` stay as written.',
  '',
  '```text',
  '[fenced](../also-not-a-link/)',
  '```',
  '',
].join('\n');

function run(root, ...args) {
  const res = spawnSync('node', [CLI, '--root', root, ...args], { encoding: 'utf8' });
  return { status: res.status, out: `${res.stdout}${res.stderr}` };
}

// A scratch repository: one docs/ source, the astro config the site address
// is read from, and one skill that links to its copy.
function withRepo(fn, { skillBody } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'skill-references-test-'));
  const files = {
    'site/astro.config.mjs': 'export default {\n  site: "https://example.test",\n  base: "/base",\n};\n',
    'docs/reference/diagram-color.md': SOURCE_DOC,
    'skills/charts/SKILL.md':
      skillBody ??
      '---\nname: charts\ndescription: d\n---\n\n# charts\n\nRead [the color\nreference](references/diagram-color.md).\n',
  };
  try {
    for (const [rel, content] of Object.entries(files)) {
      mkdirSync(join(root, dirname(rel)), { recursive: true });
      writeFileSync(join(root, rel), content);
    }
    return fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const COPY = 'skills/charts/references/diagram-color.md';

test('renderCopy drops the frontmatter and names the source under the title', () => {
  const copy = renderCopy({ source: 'docs/reference/diagram-color.md', text: SOURCE_DOC, ...SITE });
  assert.ok(copy.startsWith('# Diagram color reference\n\nThis file is generated from `docs/reference/diagram-color.md` by\n'));
  assert.ok(!copy.includes('---'), 'no frontmatter fence survives');
  assert.ok(!copy.includes('type: semantic'));
  assert.match(copy, /Do not edit it by hand/);
  assert.ok(copy.includes('<https://example.test/base/reference/diagram-color/>.'));
  assert.ok(copy.endsWith('\n') && !copy.endsWith('\n\n'));
});

test('renderCopy turns site-relative links into absolute reference links', () => {
  const copy = renderCopy({ source: 'docs/reference/diagram-color.md', text: SOURCE_DOC, ...SITE });
  // Same page twice -> one label; link text (even across a line break) kept.
  assert.ok(copy.includes('See the [catalog][site-1] and [the\ntaxonomy][site-2], then the\n[catalog][site-1] again.'));
  assert.ok(copy.includes('[site-1]: https://example.test/base/reference/genre-and-cli-catalog/\n'));
  assert.ok(copy.includes('[site-2]: https://example.test/base/explanation/documentation-taxonomy/#the-three-kinds\n'));
  // Untouched: absolute links, same-page anchors, and anything inside code.
  assert.ok(copy.includes('[external](https://example.org/x)'));
  assert.ok(copy.includes('[anchor](#rules)'));
  assert.ok(copy.includes('`[code](../not-a-link/)`'));
  assert.ok(copy.includes('[fenced](../also-not-a-link/)'));
  assert.ok(!/\]\(\.\.\/[^)]*\)(?!`)/.test(copy.replace(/```[\s\S]*?```/g, '')), 'no site-relative link is left in prose');
});

test('renderCopy is deterministic and refuses a site-relative image', () => {
  const args = { source: 'docs/reference/diagram-color.md', text: SOURCE_DOC, ...SITE };
  assert.equal(renderCopy(args), renderCopy(args));
  assert.throws(
    () => renderCopy({ ...args, text: '# T\n\n![alt](../img/x.png)\n' }),
    /image "\.\.\/img\/x\.png" is site-relative/,
  );
});

test('a synced tree passes --check, and --check writes nothing', () => {
  withRepo((root) => {
    const before = run(root, '--check');
    assert.equal(before.status, 1);
    assert.match(before.out, new RegExp(`missing: ${COPY}`));
    assert.ok(!existsSync(join(root, COPY)), '--check must not write the missing copy');

    const wrote = run(root);
    assert.equal(wrote.status, 0, wrote.out);
    assert.match(wrote.out, new RegExp(`wrote ${COPY}`));
    assert.deepEqual(check(root), []);

    const after = run(root, '--check');
    assert.equal(after.status, 0, after.out);
    assert.deepEqual(sync(root).written, [], 'a second sync writes nothing');
  });
});

test('a stale copy fails --check and is named', () => {
  withRepo((root) => {
    sync(root);
    writeFileSync(join(root, COPY), `${readFileSync(join(root, COPY), 'utf8')}\nhand edit\n`);
    const res = run(root, '--check');
    assert.equal(res.status, 1);
    assert.match(res.out, new RegExp(`stale: ${COPY}`));
    assert.match(res.out, /npm run sync-skill-references/);
    assert.match(readFileSync(join(root, COPY), 'utf8'), /hand edit/, '--check must not repair it');
  });
});

test('a changed source makes the copy stale', () => {
  withRepo((root) => {
    sync(root);
    writeFileSync(join(root, 'docs/reference/diagram-color.md'), `${SOURCE_DOC}\nA new rule.\n`);
    assert.deepEqual(check(root).map((p) => `${p.kind}: ${p.path}`), [`stale: ${COPY}`]);
  });
});

test('a missing copy fails --check and is named', () => {
  withRepo((root) => {
    sync(root);
    rmSync(join(root, COPY));
    const res = run(root, '--check');
    assert.equal(res.status, 1);
    assert.match(res.out, new RegExp(`missing: ${COPY}`));
  });
});

test('an unexpected file under references/ fails, and a write does not delete it', () => {
  withRepo((root) => {
    sync(root);
    const stray = 'skills/charts/references/notes/stray.md';
    mkdirSync(join(root, dirname(stray)), { recursive: true });
    writeFileSync(join(root, stray), '# stray\n');
    const res = run(root, '--check');
    assert.equal(res.status, 1);
    assert.match(res.out, new RegExp(`unexpected: ${stray}`));
    const wrote = run(root);
    assert.equal(wrote.status, 1, 'a write cannot fix an unexpected file');
    assert.ok(existsSync(join(root, stray)));
  });
});

test('a copy whose SKILL.md link is gone is unexpected', () => {
  withRepo((root) => {
    sync(root);
    writeFileSync(join(root, 'skills/charts/SKILL.md'), '---\nname: charts\ndescription: d\n---\n\n# charts\n');
    assert.deepEqual(check(root).map((p) => `${p.kind}: ${p.path}`), [`unexpected: ${COPY}`]);
  });
});

test('a SKILL.md link that leaves the skill folder fails', () => {
  withRepo(
    (root) => {
      const res = run(root, '--check');
      assert.equal(res.status, 1);
      assert.match(res.out, /outside: skills\/charts\/SKILL\.md -- links to "\.\.\/\.\.\/docs\/reference\/diagram-color\.md"/);
      assert.ok(!res.out.includes('not-a-link'), 'a link inside a code span is not a link');
    },
    { skillBody: '# charts\n\nRead [it](../../docs/reference/diagram-color.md), not `[x](../not-a-link.md)`.\n' },
  );
});

test('a references/ link with no registered source fails', () => {
  withRepo(
    (root) => {
      const res = run(root, '--check');
      assert.equal(res.status, 1);
      assert.match(res.out, /unregistered: skills\/charts\/SKILL\.md -- links to "references\/nowhere\.md"/);
    },
    { skillBody: '# charts\n\nRead [it](references/nowhere.md).\n' },
  );
});

test('an unknown argument is refused by name, and --root needs a value', () => {
  const unknown = spawnSync('node', [CLI, '--fix'], { encoding: 'utf8' });
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown argument "--fix"/);
  const positional = spawnSync('node', [CLI, 'skills'], { encoding: 'utf8' });
  assert.equal(positional.status, 2);
  assert.match(positional.stderr, /unknown argument "skills"/);
  const noValue = spawnSync('node', [CLI, '--root'], { encoding: 'utf8' });
  assert.equal(noValue.status, 2);
  assert.match(noValue.stderr, /--root requires a value/);
});

test("this repository's own copies are in step, and every source exists", () => {
  for (const source of Object.values(SOURCES)) assert.ok(existsSync(join(REPO, source)), source);
  assert.deepEqual(check(REPO), []);
});
