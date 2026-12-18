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
import { renderCopy, check, sync, findLinks, readSite, SOURCES } from '../scripts/lib/skill-references.mjs';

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
function withRepo(fn, { skillBody, extra = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'skill-references-test-'));
  const files = {
    'site/astro.config.mjs': 'export default {\n  site: "https://example.test",\n  base: "/base",\n};\n',
    'docs/reference/diagram-color.md': SOURCE_DOC,
    'skills/charts/SKILL.md':
      skillBody ??
      '---\nname: charts\ndescription: d\n---\n\n# charts\n\nRead [the color\nreference](references/diagram-color.md).\n',
    ...extra,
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

// --- Link forms (review of PR #298) ----------------------------------------

const SRC = 'docs/reference/diagram-color.md';
const render = (body) => renderCopy({ source: SRC, text: body, ...SITE });
const kinds = (problems) => problems.map((p) => `${p.kind}: ${p.path}`);

const OUTSIDE_FORMS = {
  titled: '[it](../../docs/x.md "t")',
  'titled, single quotes': "[it](../../docs/x.md 't')",
  padded: '[it]( ../../docs/x.md )',
  'angle brackets': '[it](<../../docs/x.md>)',
  'nested brackets in the text': '[it [x]](../../docs/x.md)',
  'text across a line break': '[it\nis](../../docs/x.md)',
  'destination on the next line': '[it](\n../../docs/x.md)',
  image: '![alt](../../docs/x.png)',
  'reference definition': '[it][ref]\n\n[ref]: ../../docs/x.md',
  'reference definition in angle brackets': '[it][ref]\n\n[ref]: <../../docs/x.md> "t"',
  'HTML anchor': '<a href="../../docs/x.md">it</a>',
  'HTML anchor, single quotes and other attributes': "<a class=\"k\" href='../../docs/x.md'>it</a>",
  'HTML anchor, unquoted': '<a href=../../docs/x.md>it</a>',
  'HTML image': '<img alt="a" src="../../docs/x.png">',
  'root-relative': '[it](/docs/x.md)',
  'with a fragment': '[it](../../docs/x.md#part)',
};

for (const [name, form] of Object.entries(OUTSIDE_FORMS)) {
  test(`a link out of the skill folder is caught: ${name}`, () => {
    withRepo((root) => assert.deepEqual(kinds(check(root)), ['outside: skills/charts/SKILL.md']), {
      skillBody: `# charts\n\nRead ${form} first.\n`,
    });
  });
}

test('what is not a link is not flagged', () => {
  const body = [
    '# charts',
    '',
    'An escaped \\[it\\](../../docs/x.md), a code span `[it](../../docs/x.md)`,',
    'an absolute [link](https://example.org/a/../b "t") and an [anchor](#x).',
    '',
    '    [indented code](../../docs/x.md)',
    '',
    '```md',
    '[fenced](../../docs/x.md)',
    '<a href="../../docs/x.md">fenced</a>',
    '```',
    '',
    'A footnote.[^1]',
    '',
    '[^1]: ../../docs/x.md',
    '',
    '- a list item',
    '',
    '    with a [continuation](references/diagram-color.md "kept") paragraph',
    '',
  ].join('\n');
  withRepo(
    (root) => {
      sync(root);
      // The list continuation is text, not code: its link registers the copy.
      assert.deepEqual(check(root), []);
      assert.ok(existsSync(join(root, COPY)));
    },
    { skillBody: body },
  );
});

test('every markdown file in a skill folder is scanned, not only SKILL.md', () => {
  withRepo(
    (root) => {
      sync(root);
      assert.deepEqual(kinds(check(root)), [
        'outside: skills/charts/notes/deep.md',
        'outside: skills/charts/templates/good.md',
      ]);
    },
    {
      extra: {
        // ../SKILL.md and a sibling stay inside the folder; three climbs do not.
        'skills/charts/templates/good.md': '# T\n\n[ok](../SKILL.md) [ok](other.md) [out](../../../docs/x.md)\n',
        'skills/charts/templates/bad.md': '# T\n\n[ok](../references/diagram-color.md)\n',
        'skills/charts/notes/deep.md': '# N\n\n<a href="../../../README.md">out</a>\n',
      },
    },
  );
});

test('a link to references/ from another file in the skill registers the copy', () => {
  withRepo(
    (root) => {
      assert.deepEqual(sync(root).written, [COPY]);
      assert.deepEqual(check(root), []);
    },
    {
      skillBody: '# charts\n',
      extra: { 'skills/charts/guide/colors.md': '# G\n\n[colors](<../references/diagram-color.md> "t")\n' },
    },
  );
});

test('findLinks reports kind, target and title for each form', () => {
  const found = findLinks(
    '[a](x "t") [b]( <y z> ) ![c](i.png) [d [e]](p_(q)/r)\n\n[ref]: <u v> \'w\'\n\n<a href="h">k</a>\n',
  );
  assert.deepEqual(
    found.map((l) => [l.kind, l.target, l.title]),
    [
      ['inline', 'x', '"t"'],
      ['inline', 'y z', null],
      ['image', 'i.png', null],
      ['inline', 'p_(q)/r', null],
      ['def', 'u v', null],
      ['html', 'h', null],
    ],
  );
});

test('renderCopy rewrites titled, padded and angle-bracket links and keeps the title', () => {
  const copy = render(
    '# T\n\n[a](../y/ "why") [b]( ../y/ ) [c](<../y/>) [d](<../my page/> \'q\') [e](../y/ "why")\n',
  );
  assert.ok(copy.includes('[a][site-1] [b][site-2] [c][site-2] [d][site-3] [e][site-1]\n'), copy);
  assert.ok(copy.includes('[site-1]: https://example.test/base/reference/y/ "why"\n'));
  assert.ok(copy.includes('[site-2]: https://example.test/base/reference/y/\n'));
  assert.ok(copy.includes("[site-3]: https://example.test/base/reference/my%20page/ 'q'\n"));
  assert.ok(!copy.includes('](') && !copy.includes('../'), 'no relative target is left');
});

test('renderCopy keeps a URL with parentheses whole', () => {
  const copy = render('# T\n\nSee [a](../y_(z)/) and [b](../w\\)x/).\n');
  assert.ok(copy.includes('See [a][site-1] and [b][site-2].\n'), copy);
  assert.ok(copy.includes('[site-1]: https://example.test/base/reference/y_(z)/\n'));
  assert.ok(copy.includes('[site-2]: https://example.test/base/reference/w)x/\n'));
});

test('renderCopy never reuses a label the source defines', () => {
  const copy = render(
    '# T\n\n[a](../y/) [b][site-1] [c][Site-2] [d](../z/)\n\n[site-1]: https://example.org/one\n[SITE-2]: ../rel/\n',
  );
  assert.ok(copy.includes('[a][site-3] [b][site-1] [c][Site-2] [d][site-4]\n'), copy);
  // The source's own definitions stay; a relative one is rewritten in place.
  assert.ok(copy.includes('[site-1]: https://example.org/one\n'));
  assert.ok(copy.includes('[SITE-2]: https://example.test/base/reference/rel/\n'));
  assert.ok(copy.includes('[site-3]: https://example.test/base/reference/y/\n'));
  assert.ok(copy.includes('[site-4]: https://example.test/base/reference/z/\n'));
  assert.equal(copy.match(/^\[site-1\]:/gm).length, 1);
});

test('renderCopy rewrites a reference definition in place, angle brackets and title included', () => {
  const copy = render('# T\n\n[a][one] [b][two]\n\n[one]: ../y/ "t"\n[two]: <../my page/>\n');
  assert.ok(copy.includes('[one]: https://example.test/base/reference/y/ "t"\n'), copy);
  assert.ok(copy.includes('[two]: https://example.test/base/reference/my%20page/\n'), copy);
});

test('renderCopy leaves a footnote definition and code blocks alone', () => {
  const body = [
    '# T',
    '',
    'Text.[^1] And `[x](../code-span/)`.',
    '',
    '[^1]: ../note',
    '',
    '    [indented](../indented/)',
    '    <a href="../indented/">x</a>',
    '',
    '~~~md',
    '[fenced](../fenced/)',
    '~~~',
    '',
  ].join('\n');
  const copy = render(body);
  for (const kept of ['[^1]: ../note\n', '    [indented](../indented/)\n', '    <a href="../indented/">x</a>\n', '[fenced](../fenced/)\n', '`[x](../code-span/)`']) {
    assert.ok(copy.includes(kept), `${kept} must be kept as written`);
  }
  assert.ok(!copy.includes('[site-'), 'nothing was rewritten');
});

test('renderCopy puts the notice under the real H1, not a "# x" line in code', () => {
  const copy = render('```sh\n# not a title\n```\n\n    # nor this\n\n# Real title\n\nBody.\n');
  assert.ok(copy.startsWith('```sh\n# not a title\n```\n\n    # nor this\n\n# Real title\n\nThis file is generated from'), copy);
  assert.equal(copy.match(/This file is generated from/g).length, 1);
  // No H1 at all: the notice leads the file.
  assert.ok(render('```sh\n# not a title\n```\n').startsWith('This file is generated from'));
});

test('renderCopy refuses a site-relative HTML href or src, and an image in any form', () => {
  assert.throws(() => render('# T\n\n<a href="../y/">y</a>\n'), /HTML href\/src "\.\.\/y\/" is site-relative/);
  assert.throws(() => render("# T\n\n<img src='../y.png'>\n"), /HTML href\/src "\.\.\/y\.png" is site-relative/);
  assert.throws(() => render('# T\n\n![alt](<../y.png> "t")\n'), /image "\.\.\/y\.png" is site-relative/);
  // An absolute one is carried as written.
  const ok = render('# T\n\n<a href="https://example.org/y/">y</a>\n');
  assert.ok(ok.includes('<a href="https://example.org/y/">y</a>'));
});

test('a source the script cannot render fails the run with the reason', () => {
  withRepo(
    (root) => {
      const res = run(root, '--check');
      assert.equal(res.status, 1);
      assert.match(res.out, /docs\/reference\/diagram-color\.md: HTML href\/src "\.\.\/y\/" is site-relative/);
    },
    { extra: { 'docs/reference/diagram-color.md': '# T\n\n<a href="../y/">y</a>\n' } },
  );
});

test('readSite ignores site: and base: inside comments', () => {
  const config = [
    '/* site: "https://old.example", base: "/old-block" */',
    '// site: "https://older.example",',
    '// base: "/old-line",',
    'export default {',
    '  site: "https://example.test/", // site: "https://trailing.example"',
    '  base: "/base",',
    '};',
    '',
  ].join('\n');
  withRepo((root) => assert.deepEqual(readSite(root), { origin: 'https://example.test', siteBase: '/base' }), {
    extra: { 'site/astro.config.mjs': config },
  });
});

test('a CRLF checkout is in step: copies, sources and SKILL.md compare by content', () => {
  const crlf = (rel, root) => writeFileSync(join(root, rel), readFileSync(join(root, rel), 'utf8').replace(/\r?\n/g, '\r\n'));
  withRepo((root) => {
    sync(root);
    const lfCopy = readFileSync(join(root, COPY), 'utf8');
    for (const rel of [COPY, 'docs/reference/diagram-color.md', 'skills/charts/SKILL.md']) crlf(rel, root);
    assert.ok(readFileSync(join(root, COPY), 'utf8').includes('\r\n'));
    assert.deepEqual(check(root), []);
    assert.equal(run(root, '--check').status, 0);
    assert.deepEqual(sync(root).written, [], 'an in-step CRLF copy is not rewritten');
    // A real difference is still seen through the line endings.
    writeFileSync(join(root, COPY), `${readFileSync(join(root, COPY), 'utf8')}hand edit\r\n`);
    assert.deepEqual(kinds(check(root)), [`stale: ${COPY}`]);
    sync(root);
    assert.equal(readFileSync(join(root, COPY), 'utf8'), lfCopy, 'a rewrite is LF');
  });
});
