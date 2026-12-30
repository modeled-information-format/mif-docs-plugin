// The levels that the skill `mif-frontmatter` describes are those of the
// validator: each example in SKILL.md passes at its level and fails at the next,
// and the table names exactly the fields of schema/profiles/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = readFileSync(join(ROOT, "skills", "mif-frontmatter", "SKILL.md"), "utf8");
const EXAMPLES = new Map(
  [...SKILL.matchAll(/^(L[123])\b[^`]*?:\n\n```yaml\n([\s\S]*?)```/gm)].map(([, level, yaml]) => [Number(level[1]), yaml]),
);

function validate(t, frontmatter, level) {
  const folder = mkdtempSync(join(tmpdir(), "frontmatter-levels-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const file = join(folder, "doc.md");
  writeFileSync(file, `${frontmatter}\n# Caching\n\nWe cache for a day.\n`);
  return spawnSync("node", [join(ROOT, "scripts", "mif-validate.mjs"), file, "--level", String(level)], { encoding: "utf8" });
}

test("the skill has one example for each level", () => {
  assert.deepEqual([...EXAMPLES.keys()], [1, 2, 3]);
});

for (const [level, yaml] of EXAMPLES) {
  test(`the L${level} example validates at level ${level} and not at the next`, (t) => {
    const own = validate(t, yaml, level);
    assert.equal(own.status, 0, own.stderr);
    if (level < 3) {
      const next = validate(t, yaml, level + 1);
      assert.equal(next.status, 1, next.stdout);
      assert.match(next.stderr, /missing required field/);
    }
  });
}

test("each field that the table adds to a level is one the validator requires there", () => {
  const added = (level) => {
    const row = SKILL.split("\n").find((line) => line.startsWith(`| **L${level}`));
    const fields = row.split("|")[2].match(/`[a-zA-Z.[\]]+`/g).map((f) => f.slice(1, -1));
    return fields.sort();
  };
  const profile = (level) => JSON.parse(readFileSync(join(ROOT, "schema", "profiles", `level-${level}.json`), "utf8"));
  const required = (level) => {
    const { required: fields = [], temporalRequired = [] } = profile(level);
    return [...fields, ...temporalRequired.map((f) => `temporal.${f}`)];
  };
  assert.deepEqual(added(2), required(2).sort());
  assert.deepEqual(added(3), required(3).filter((f) => !required(2).includes(f)).sort());
});

test("citations and relationships change no level", (t) => {
  const extra = "citations:\n  - '@type': Citation\n    citationType: documentation\n    citationRole: source\n    title: A page\n    url: https://example.com/\nrelationships:\n  - type: relates-to\n    target: /semantic/policy.md\n---\n";
  for (const [level, yaml] of EXAMPLES) {
    const more = yaml.replace(/---\n$/, extra);
    assert.notEqual(more, yaml);
    assert.equal(validate(t, more, level).status, 0);
    if (level < 3) assert.equal(validate(t, more, level + 1).status, 1);
  }
});
