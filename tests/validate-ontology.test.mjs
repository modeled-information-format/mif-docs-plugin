// The gate on the ontology: each kind of problem that it must report is planted
// in a small plugin folder, with a small ontology and the real ontology schema.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CORE_RELATIONSHIPS, ontologyProblems } from "../scripts/lib/ontology.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ONTOLOGY = `ontology:
  id: mif-docs
  version: "1.0.0"
  description: "For a test"
entity_types:
  - { name: runbook, description: "A runbook", base: procedural }
relationships:
  depends-on:
    description: "Depends on another"
    from: [runbook]
    to: [runbook]
`;
const document = (type, relationship) => `---
id: 7b3c1e90-5a2f-4c8d-9e10-2f6a4b8c1d3e
type: procedural
created: 2026-06-29T10:30:00Z
ontology:
  id: mif-docs
${type ? `entity:\n  name: Restart\n  entity_type: ${type}\n` : ""}relationships:
  - type: ${relationship}
    target: /procedural/other.md
---
# Restart
`;

function plugin(t) {
  const root = mkdtempSync(join(tmpdir(), "validate-ontology-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(ROOT, "schema"), join(root, "schema"), { recursive: true });
  for (const folder of ["ontologies/.cache", "skills/one/templates", "docs/how-to"]) mkdirSync(join(root, folder), { recursive: true });
  const put = (file, text) => writeFileSync(join(root, file), text);
  const putOntology = (text) => {
    put("ontologies/.cache/mif-docs.ontology.yaml", text);
    put("ontologies/pin.json", JSON.stringify({ commit: "0".repeat(40), sha256: createHash("sha256").update(text).digest("hex") }));
  };
  putOntology(ONTOLOGY);
  put("skills/one/templates/good.md", document("runbook", "depends-on"));
  put("docs/how-to/page.md", document(null, "derived-from"));
  return { root, put, putOntology };
}
const run = (root) => spawnSync("node", [join(ROOT, "scripts", "validate-ontology.mjs"), "--root", root], { encoding: "utf8" });

test("declared types, declared relationships, core relationships and no type at all pass", (t) => {
  const { root, put } = plugin(t);
  put("skills/one/templates/bad.md", "No frontmatter, which is the mistake it shows.\n");
  const done = run(root);
  assert.equal(done.status, 0, done.stderr);
  assert.match(done.stdout, /documents checked: 3 {2}with an entity type: 1/);
});

for (const [name, file, text, expected] of [
  ["an entity type that the ontology does not define", "skills/one/templates/good.md", document("playbook", "depends-on"), /good\.md: entity_type "playbook" is not defined/],
  ["the same in a template with another name", "skills/one/templates/good-sop.md", document("playbook", "depends-on"), /good-sop\.md: entity_type "playbook"/],
  ["the same in a page of docs/", "docs/how-to/page.md", document("playbook", "depends-on"), /page\.md: entity_type "playbook"/],
  ["a relationship that is neither declared nor core", "skills/one/templates/good.md", document("runbook", "blocks"), /relationship type "blocks" is not declared/],
  ["another ontology", "docs/how-to/page.md", document(null, "uses").replace("id: mif-docs", "id: my-docs"), /ontology id "my-docs" does not match/],
  ["an ontology version that is not there yet", "docs/how-to/page.md", document(null, "uses").replace("id: mif-docs", "id: mif-docs\n  version: 1.10.0"), /ontology version 1\.10\.0 is newer than the resolvable ontology 1\.0\.0/],
  ["a document that cannot be read", "docs/how-to/page.md", "---\na: [\n---\nText\n", /page\.md: /],
  ["an ontology that does not fit its schema", "ontologies/.cache/mif-docs.ontology.yaml", ONTOLOGY.replace("base: procedural", "base: sometimes"), /ontology schema \d+\.\d+\.\d+: \/entity_types\/0\/base/],
]) {
  test(`${name} is reported`, (t) => {
    const { root, put, putOntology } = plugin(t);
    if (file.startsWith("ontologies/")) putOntology(text);
    else put(file, text);
    const done = run(root);
    assert.equal(done.status, 1, done.stdout);
    assert.match(done.stderr, expected);
    assert.match(done.stderr, /FAILED \(1\)/);
  });
}

for (const [missing, expected] of [
  ["ontologies/.cache", /ontology not hydrated/],
  ["schema/.cache", /ontology schema \d+\.\d+\.\d+ not hydrated/],
  ["skills", /no template found/],
]) {
  test(`a missing ${missing} fails, and is no pass`, (t) => {
    const { root } = plugin(t);
    rmSync(join(root, missing), { recursive: true });
    const done = run(root);
    assert.equal(done.status, 1);
    assert.match(done.stderr, expected);
  });
}

test("a cached ontology that is not the pinned one fails", (t) => {
  const { root, put } = plugin(t);
  put("ontologies/.cache/mif-docs.ontology.yaml", `${ONTOLOGY}# changed\n`);
  const done = run(root);
  assert.equal(done.status, 1);
  assert.match(done.stderr, /not the pinned one/);
});

test("--root without a folder is a usage error, not a check of this folder", () => {
  for (const args of [["--root"], ["--root", ""], ["--rot", "x"]]) {
    const done = spawnSync("node", [join(ROOT, "scripts", "validate-ontology.mjs"), ...args], { encoding: "utf8" });
    assert.equal(done.status, 2);
    assert.match(done.stderr, /usage: /);
  }
});

test("hydrate-ontology refuses bytes that do not match the pin, and caches nothing", (t) => {
  const { root } = plugin(t);
  const own = join(root, "plugin");
  for (const folder of ["scripts", "ontologies"]) mkdirSync(join(own, folder), { recursive: true });
  for (const file of ["hydrate-ontology.mjs", join("lib", "ontology.mjs")]) {
    cpSync(join(ROOT, "scripts", file), join(own, "scripts", file));
  }
  symlinkSync(join(ROOT, "node_modules"), join(own, "node_modules"), "dir");
  writeFileSync(join(own, "ontologies", "pin.json"), JSON.stringify({ commit: "0".repeat(40), sha256: createHash("sha256").update(ONTOLOGY).digest("hex") }));
  mkdirSync(join(root, "ontologies", "ontologies"));
  const sibling = join(root, "ontologies", "ontologies", "mif-docs.ontology.yaml");
  const hydrate = () => spawnSync("node", ["--import", "data:text/javascript,globalThis.fetch=async()=>{throw new Error(`no network`)}", join(own, "scripts", "hydrate-ontology.mjs")], { encoding: "utf8" });
  writeFileSync(sibling, `${ONTOLOGY}# changed\n`);
  const refused = hydrate();
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /do not match the pinned sha256/);
  assert.equal(existsSync(join(own, "ontologies", ".cache")), false);
  writeFileSync(sibling, ONTOLOGY);
  const taken = hydrate();
  assert.equal(taken.status, 0, taken.stderr);
  assert.equal(existsSync(join(own, "ontologies", ".cache", "mif-docs.ontology.yaml")), true);
});

test("the core relationship types are the nine of the MIF specification", () => {
  assert.equal(CORE_RELATIONSHIPS.size, 9);
  const relationships = [...CORE_RELATIONSHIPS].map((type) => ({ type }));
  assert.deepEqual(ontologyProblems({ relationships }, { ontology: { id: "x" } }), []);
});

test("a version is compared only with the same ontology, by its numbers", () => {
  const onto = { ontology: { id: "mif-docs", version: "1.10.0" } };
  const problems = (reference) => ontologyProblems({ ontology: reference }, onto).map((p) => p.problem);
  for (const version of ["1.9.0", "1.10.0", "1.10.0-rc.1", "1.10.0+build", "v1.0.0"]) {
    assert.deepEqual(problems({ id: "mif-docs", version }), [], version);
  }
  assert.match(problems({ id: "mif-docs", version: "1.11.0" }).join(), /newer/);
  assert.match(problems({ version: "2.0.0" }).join(), /newer/);
  assert.equal(problems({ id: "other", version: "3.0.0" }).length, 1);
});

test("a pin that is missing or malformed is reported in words", (t) => {
  const { root, put } = plugin(t);
  for (const text of ["{", "{}"]) {
    put("ontologies/pin.json", text);
    const done = run(root);
    assert.equal(done.status, 1);
    assert.match(done.stderr, /^validate-ontology: .*pin/);
  }
});
