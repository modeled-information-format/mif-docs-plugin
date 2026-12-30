// The levels that the skill `mif-frontmatter` describes are those of the
// validator: each example in SKILL.md passes at its level, those of L1 and L2 fail at
// the next, and the table names exactly the fields that the validator
// and schema/profiles/ require.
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
  test(`the L${level} example validates at level ${level}${level < 3 ? " and not at the next" : ""}`, (t) => {
    const own = validate(t, yaml, level);
    assert.equal(own.status, 0, own.stderr);
    if (level < 3) {
      const next = validate(t, yaml, level + 1);
      assert.equal(next.status, 1, next.stdout);
      assert.match(next.stderr, /missing required field/);
    }
  });
}

test("each field that the table adds to a level is one the validator requires there", (t) => {
  const added = (level) => {
    const row = SKILL.split("\n").find((line) => line.startsWith(`| **L${level}`));
    const fields = row.split(/(?<!\\)\|/)[2].match(/`[a-zA-Z.[\]]+`/g).map((f) => f.slice(1, -1));
    return fields.sort();
  };
  const profile = (level) => JSON.parse(readFileSync(join(ROOT, "schema", "profiles", `level-${level}.json`), "utf8"));
  const required = (level) => {
    const { required: fields = [], temporalRequired = [] } = profile(level);
    return [...fields, ...temporalRequired.map((f) => `temporal.${f}`)];
  };
  const floor = [...EXAMPLES.get(1).matchAll(/^(\w+):.*\n/gm)];
  const body = "content"; // the row names it, and it is no frontmatter field
  const types = ["semantic", "episodic", "procedural"];
  assert.deepEqual(added(1).filter((f) => f !== body && !types.includes(f)), floor.map(([, field]) => field).sort());
  for (const [line, field] of floor) {
    const without = validate(t, EXAMPLES.get(1).replace(line, ""), 1);
    assert.equal(without.status, 1, `level 1 passes without ${field}`);
  }
  assert.deepEqual(added(2), required(2).sort());
  assert.deepEqual(added(3), required(3).filter((f) => !required(2).includes(f)).sort());
});

test("citations and relationships change no level", (t) => {
  // The block that the skill itself shows.
  const extra = `${/^citations:\n[\s\S]*?(?=```)/m.exec(SKILL)[0]}---\n`;
  for (const [level, yaml] of EXAMPLES) {
    const more = yaml.replace(/---\n$/, extra);
    assert.notEqual(more, yaml);
    assert.equal(validate(t, more, level).status, 0);
    if (level < 3) assert.equal(validate(t, more, level + 1).status, 1);
  }
});
