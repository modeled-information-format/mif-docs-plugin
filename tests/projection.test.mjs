// Unit tests for scripts/lib/projection.mjs's toJsonld(), focused on the two
// authoring conventions it recognizes (mif-docs-plugin#49) and the conflict
// guard added alongside that fix: a document must not silently prefer one
// convention over a disagreeing other.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toJsonld,
  parseMarkdown,
  normalizeText,
  roundTripFromMarkdown,
} from '../scripts/lib/projection.mjs';
import { splitFrontmatter, isMifGenreText } from '../scripts/lib/mif-genre-signal.mjs';

function doc(frontmatter, body = '# x\n') {
  return { frontmatter, body };
}

test('accepts the plain id/type convention', () => {
  const out = toJsonld(doc({ id: 'my-doc', type: 'semantic', created: '2026-01-01T00:00:00Z' }));
  assert.equal(out['@id'], 'urn:mif:my-doc');
  assert.equal(out.conceptType, 'semantic');
});

test('accepts the canonical @id/conceptType convention', () => {
  const out = toJsonld(
    doc({ '@id': 'urn:mif:my-doc', conceptType: 'semantic', created: '2026-01-01T00:00:00Z' }),
  );
  assert.equal(out['@id'], 'urn:mif:my-doc');
  assert.equal(out.conceptType, 'semantic');
});

test('@type is never read as the source of conceptType', () => {
  const out = toJsonld(
    doc({ '@id': 'urn:mif:my-doc', '@type': 'Concept', conceptType: 'episodic', created: '2026-01-01T00:00:00Z' }),
  );
  assert.equal(out.conceptType, 'episodic', '@type ("Concept") must never leak into conceptType');
});

test('agreeing id and @id (with/without the urn:mif: prefix) is not a conflict', () => {
  const out = toJsonld(
    doc({ id: 'my-doc', '@id': 'urn:mif:my-doc', type: 'semantic', created: '2026-01-01T00:00:00Z' }),
  );
  assert.equal(out['@id'], 'urn:mif:my-doc');
});

test('agreeing id and @id (both already carrying the urn:mif: prefix) is not a conflict', () => {
  // Regression: comparing both sides bare, not just stripping @id, since
  // authoring `id` already prefixed and `@id` identically prefixed is
  // agreement, not a false-positive conflict.
  const out = toJsonld(
    doc({ id: 'urn:mif:my-doc', '@id': 'urn:mif:my-doc', type: 'semantic', created: '2026-01-01T00:00:00Z' }),
  );
  assert.equal(out['@id'], 'urn:mif:my-doc');
});

test('disagreeing id and @id is a fail-closed error, not a silent pick', () => {
  assert.throws(
    () => toJsonld(doc({ id: 'legacy-name', '@id': 'urn:mif:correct-name', type: 'semantic' })),
    /conflicting id/,
  );
});

test('disagreeing type and conceptType is a fail-closed error, not a silent pick', () => {
  assert.throws(
    () => toJsonld(doc({ id: 'my-doc', type: 'semantic', conceptType: 'episodic' })),
    /conflicting type/,
  );
});

test('no meta keys leak into the output through the passthrough spread', () => {
  const out = toJsonld(
    doc({
      '@id': 'urn:mif:my-doc',
      conceptType: 'semantic',
      '@context': 'https://not-the-canonical-context.example/ctx.jsonld',
      created: '2026-01-01T00:00:00Z',
    }),
  );
  assert.equal(out['@context'], 'https://mif-spec.dev/schema/context.jsonld', 'the canonical @context must win, not a stray frontmatter value');
});

test('a memoryType-only document projects (MIF 1.4.0) and round-trips without a synthesized type', async () => {
  const { toMarkdown } = await import('../scripts/lib/projection.mjs');
  const fm = { id: '7b3c1e90-5a2f-4c8d-9e10-2f6a4b8c1d3e', memoryType: 'semantic', created: '2026-01-01T00:00:00Z' };
  const out = toJsonld(doc({ ...fm }));
  assert.equal(out.memoryType, 'semantic');
  assert.equal('conceptType' in out, false);
  const back = toMarkdown(out);
  assert.equal('type' in back.frontmatter, false);
  assert.equal(back.frontmatter.memoryType, 'semantic');
});

test('a document with neither type nor memoryType is rejected', () => {
  assert.throws(() => toJsonld(doc({ id: 'x', created: '2026-01-01T00:00:00Z' })), /missing required field: type/);
});

// Line endings and the byte order mark. One document saved two ways is one
// document: mif-rs reads it so (mif_frontmatter::normalize_text), and the two
// engines must agree on the JSON-LD `content`.
const LF_DOC =
  '---\nid: line-endings\ntype: semantic\ncreated: 2026-01-01T00:00:00Z\nsummary: |\n  First line.\n  Second line.\n---\n\n# Heading\n\nFirst paragraph,\nwrapped.\n\n| a | b |\n| - | - |\n| 1 | 2 |\n';
const CRLF_DOC = LF_DOC.replaceAll('\n', '\r\n');

test('a CRLF document projects to the same JSON-LD as its LF twin', () => {
  const lf = toJsonld(parseMarkdown(LF_DOC));
  const crlf = toJsonld(parseMarkdown(CRLF_DOC));
  assert.deepEqual(crlf, lf);
  assert.ok(!JSON.stringify(crlf).includes('\\r'), 'no carriage return survives into the projection');
  assert.equal(crlf.summary, 'First line.\nSecond line.\n');
  assert.equal(roundTripFromMarkdown(CRLF_DOC).lossless, true);
});

test('a leading byte order mark is not part of the document', () => {
  const lf = toJsonld(parseMarkdown(LF_DOC));
  assert.deepEqual(toJsonld(parseMarkdown(`\uFEFF${LF_DOC}`)), lf);
  assert.deepEqual(toJsonld(parseMarkdown(`\uFEFF${CRLF_DOC}`)), lf);
  assert.equal(roundTripFromMarkdown(`\uFEFF${CRLF_DOC}`).lossless, true);
});

test('a bare carriage return is not a line ending', () => {
  assert.throws(() => parseMarkdown(LF_DOC.replaceAll('\n', '\r')), /no YAML frontmatter block/);
  const { body } = parseMarkdown('---\r\nid: x\r\n---\r\n\r\nkept\rhere\r\n');
  assert.equal(body, 'kept\rhere');
});

test('normalizeText leaves LF text unchanged', () => {
  assert.equal(normalizeText(LF_DOC), LF_DOC);
  assert.equal(normalizeText(`\uFEFF${CRLF_DOC}`), LF_DOC);
});

test('the genre signal recognises a document saved with a byte order mark', () => {
  assert.equal(isMifGenreText(`\uFEFF${CRLF_DOC}`), true);
  assert.equal(splitFrontmatter(`\uFEFF${LF_DOC}`).fmText, splitFrontmatter(LF_DOC).fmText);
});

test('the engine and the raw split agree on a doubled carriage return at the fence', () => {
  // `---\r\r\n` normalises to `---\r\n`; reading that as a fence would make
  // a document the guard and stamping (the raw split) do not see.
  const odd = LF_DOC.replace('---\n', '---\r\r\n');
  assert.equal(splitFrontmatter(odd), null);
  assert.throws(() => parseMarkdown(odd), /no YAML frontmatter block/);
});
