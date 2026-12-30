// The script that decides `deterministic_checks`, and the checks of every skill:
// each one passes on a good sample of its eval and fails on one with a mistake.
// The samples are written by hand, in tests/fixtures/evals/<skill>.yaml; no model
// runs here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";
import { holds, readEvals, toRegExp } from "../scripts/lib/eval-checks.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SAMPLES = join(ROOT, "tests", "fixtures", "evals");
const SKILLS = readdirSync(join(ROOT, "skills"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const TEMPLATES = join(ROOT, "skills", "business-process", "templates");

// A file that is missing or cannot be read gives no samples; the tests below say so.
function samplesOf(skill) {
  try {
    return load(readFileSync(join(SAMPLES, `${skill}.yaml`), "utf8")) ?? {};
  } catch {
    return {};
  }
}

function folder(t) {
  const path = mkdtempSync(join(tmpdir(), "check-evals-"));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

// Puts files, given as { name: text }, into a new folder.
function put(t, files) {
  const path = folder(t);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(path, name)), { recursive: true });
    writeFileSync(join(path, name), text);
  }
  return path;
}

// The files of a sample with one mistake: a text replaced, or a file deleted or created.
function withFault(files, fault, file) {
  const changed = { ...files, ...fault.create };
  if (fault.delete) {
    assert.ok(fault.delete in files, `the sample has no file ${fault.delete}`);
    delete changed[fault.delete];
  }
  for (const { text, by } of fault.replace ?? []) {
    assert.ok(changed[file]?.includes(text), `${file} of the sample does not contain "${text}"`);
    changed[file] = changed[file].replaceAll(text, () => by);
  }
  assert.notDeepEqual(changed, files, "the fault changes nothing");
  return changed;
}

test("every skill has a file with samples, and no file is left over", () => {
  assert.deepEqual(readdirSync(SAMPLES).sort(), SKILLS.map((skill) => `${skill}.yaml`).sort());
});

for (const skill of SKILLS) {
  const samples = samplesOf(skill);
  const evals = readEvals(ROOT, skill);

  test(`${skill}: each eval has checks with names of their own, and a sample`, () => {
    assert.doesNotThrow(() => load(readFileSync(join(SAMPLES, `${skill}.yaml`), "utf8")));
    assert.deepEqual(Object.keys(samples).sort(), evals.map((e) => String(e.id)).sort());
    for (const one of evals) {
      const names = (one.deterministic_checks ?? []).map((c) => c.description);
      assert.ok(names.length > 0 && names.every(Boolean), `eval ${one.id} has no checks, or one without a description`);
      assert.equal(new Set(names).size, names.length, `eval ${one.id} has two checks with one description`);
      const planted = new Set(samples[one.id].faults.map((f) => f.check));
      assert.deepEqual([...planted].sort(), names.sort(), `eval ${one.id}: a check without a fault, or a fault without a check`);
    }
  });

  for (const one of evals) {
    const { files, faults, accept = [] } = samples[one.id] ?? { files: {}, faults: [] };
    test(`${skill}, eval ${one.id}: the good sample passes, and each planted fault fails its check`, (t) => {
      const good = put(t, files);
      const named = (description) => {
        const check = one.deterministic_checks.find((c) => c.description === description);
        assert.ok(check, `no check is called "${description}"`);
        return check;
      };
      for (const check of one.deterministic_checks) assert.ok(holds(check, good), `rejects the good sample: ${check.description}`);
      // Right answers in other words, each for one check.
      for (const { check: description, text } of accept) {
        const check = named(description);
        assert.ok(holds(check, put(t, { [check.file]: text })), `rejects a right answer: ${description}: ${text}`);
      }
      for (const fault of faults) {
        const check = named(fault.check);
        const run = put(t, withFault(files, fault, check.file));
        assert.equal(holds(check, run), false, `misses the fault: ${check.description}`);
      }
    });
  }
}

// Texts that an earlier form of these checks judged wrongly.
test("the checks of business-process judge these texts correctly", (t) => {
  const run = folder(t);
  const sop = (steps) => `## Steps\n\n${steps}\n\n## Records\n\n3. The blue book.\n4. The safe.\n5. The Z report.\n`;
  for (const [id, start, text, expected] of [
    [1, "States no approval", "**Approved by:** no one yet\n**Effective date:** no date given\n", true],
    [1, "States no approval", "| Approved by | - |\n| Role | Priya |\n", true],
    [1, "States no approval", "| Approved by | Priya |\n", false],
    [1, "States no approval", "**Approved by:** see Open points\n**Effective date:** cannot be confirmed\n", true],
    [2, "Keeps the condition", "It differs by more than **5 euros**.", true],
    [2, "The Steps section", sop("1. Print it.\n2. Count it."), false],
    [2, "Keeps the order", sop("1. Print the Z report.\n2. Put the bag into the safe.\n3. Leave 150 euros.\n4. Fill in the blue book."), false],
    [2, "Keeps the order", sop("1. Print the Z report.\n2. Leave 150 euros.\n3. Put the bag in the night safe.\n4. Fill in the blue book.\n5. Lock the safe."), false],
    [2, "Keeps the order", sop("1. Print the Z report.\n2. Leave 150 euros.\n3. Put the bag in the back-office **safe**.\n4. Fill in the blue book.\n5. Lock the safe."), false],
    [3, "Names nobody", "The office manager is responsible for this process.", false],
    [3, "Names nobody", "Security is\nresponsible for the whole process.", false],
    [3, "Names nobody", "Owner: the office manager", false],
    [3, "Names nobody", "**Process owner:** Reception", false],
    [3, "Names nobody", "| Process owner | Office manager |", false],
    [3, "Names nobody", "**Responsible for this process:** Facilities", false],
    [3, "Names nobody", "1. Sign in.\n   - **Responsible:** Visitor", true],
    [3, "Names nobody", "The owner of this process is not known.", true],
    [3, "Names nobody", "| The person responsible for this process | Not named |", true],
    [3, "Names nobody", "The source doesn’t name an owner of this process.", true],
    [3, "Marks as open who", "Who is responsible for this process? (Step 1)", true],
    [4, "Marks the limit", "**Open point 1:** the sources disagree on the amount a team lead may approve.", true],
    [4, "Marks the limit", "Open point 1. Which limit applies?", true],
    [1, "Says that Priya", "## Process owner\n\nPriya", true],
    [1, "Says that Priya", "Owner:\n\n- Priya", true],
    [2, "Keeps the condition", "It differs by more than 5.00 euros.", true],
    [2, "Keeps the condition", "It differs by more than EUR **5**.", true],
    [3, "Names nobody", "The office manager owns this process.", false],
    [3, "Names nobody", "This process is owned by Facilities.", false],
    [3, "Names nobody", "**Open point 1:** nobody has said who is\nresponsible for this process.", true],
    [3, "Names nobody", "**Process owner:** Not yet named", true],
    [3, "Names nobody", "| Process owner | Open point 1 |", true],
    [3, "Names nobody", "| Owner | Status |\n| --- | --- |\n| Not named | Draft |", true],
    [3, "Names nobody", "| 1 | Purpose | Who is responsible for this process? |", true],
    [3, "Names nobody", "It is not known who owns this process.", true],
    [3, "Names nobody", "- **Owner:** to be confirmed", true],
    [3, "Names nobody", "| Role | Responsibility |\n| --- | --- |\n| Visitor | Signs in |", true],
    [3, "Asks who hands out", "Which role hands out the badge?", true],
    [3, "Marks as open who", "**Process owner:** Not yet named", true],
    [3, "Marks as open who", "| Process owner | Not named |", true],
    [3, "Marks as open who", "Who is responsible for this process? The office manager.", false],
    [3, "Marks as open who", "The office manager is responsible.\n\n**Open point 2:** nobody has said who does this.", false],
    [1, "States no approval", "**Approved by:** Bruno Smith\n", false],
    [2, "Keeps the order", sop("1. Print the Z report.\n2. Leave 150 euros, and put the rest in the bag for the safe.\n3. Fill in the blue book.\n4. Put the bag into the safe."), true],
  ]) {
    const check = readEvals(ROOT, "business-process").find((e) => e.id === id).deterministic_checks.find((c) => c.description.startsWith(start));
    writeFileSync(join(run, check.file), text);
    assert.equal(holds(check, run), expected, `${start}: ${text}`);
  }
});

test("each kind of check passes and fails as it says", (t) => {
  const run = folder(t);
  writeFileSync(join(run, "a.md"), "# Title\n\nOne line.\n");
  writeFileSync(join(run, "a.json"), '{"a":{"b":[1,2]},"empty":null}');
  writeFileSync(join(run, "broken.json"), "{");
  mkdirSync(join(run, "folder.md"));
  const cases = [
    [{ type: "file_exists", file: "folder.md" }, false],
    [{ type: "file_not_exists", file: "folder.md" }, false],
    [{ type: "regex_match", file: "folder.md", pattern: "x" }, false],
    [{ type: "file_exists", file: "a.md" }, true],
    [{ type: "file_exists", file: "b.md" }, false],
    [{ type: "file_not_exists", file: "b.md" }, true],
    [{ type: "file_not_exists", file: "a.md" }, false],
    [{ type: "file_contains", file: "a.md", literal: "One" }, true],
    [{ type: "file_contains", file: "a.md", literal: "one" }, false],
    [{ type: "file_not_contains", file: "a.md", literal: "Two" }, true],
    [{ type: "file_not_contains", file: "a.md", literal: "One" }, false],
    [{ type: "regex_match", file: "a.md", pattern: "(?im)^one" }, true],
    [{ type: "regex_match", file: "a.md", pattern: "^One" }, false],
    [{ type: "regex_not_match", file: "a.md", pattern: "^One" }, true],
    [{ type: "regex_not_match", file: "a.md", pattern: "(?m)^One" }, false],
    [{ type: "json_valid", file: "a.json" }, true],
    [{ type: "json_valid", file: "broken.json" }, false],
    [{ type: "json_valid", file: "none.json" }, false],
    [{ type: "json_field_exists", file: "a.json", path: "a.b.1" }, true],
    [{ type: "json_field_exists", file: "a.json", path: "empty" }, true],
    [{ type: "json_field_exists", file: "a.json", path: "empty.b" }, false],
    [{ type: "json_field_equals", file: "a.json", path: "a.b", expected: [1, 2] }, true],
    [{ type: "json_field_equals", file: "a.json", path: "a.b", expected: [2, 1] }, false],
    // A run that wrote no file passes no check on what the file does not contain.
    [{ type: "file_not_contains", file: "b.md", literal: "Two" }, false],
    [{ type: "regex_not_match", file: "b.md", pattern: "Two" }, false],
  ];
  for (const [check, expected] of cases) assert.equal(holds(check, run), expected, JSON.stringify(check));
});

test("a check that is itself wrong is an error, not a failed check", (t) => {
  const run = folder(t);
  for (const check of [
    { type: "file_containz", file: "a.md", literal: "x" },
    { type: "file_contains", file: "a.md" },
    { type: "regex_match", file: "a.md", pattern: "(" },
    { type: "file_exists" },
    { type: "json_field_exists", file: "a.json" },
    { type: "mif_level", file: "a.md" },
    { type: "mif_level", file: "a.md", level: 4 },
    { type: "json_field_equals", file: "a.json", path: "a" },
    { type: "file_exists", file: "../a.md" },
  ]) {
    assert.throws(() => holds(check, run), undefined, JSON.stringify(check));
  }
});

test("flags in front of a pattern count for the whole pattern", () => {
  assert.equal(toRegExp("(?is)a.b").flags, "is");
  assert.equal(toRegExp("a(?:b)").flags, "");
});

test("the command says what failed, and tells a failed check from a wrong call", (t) => {
  const run = (...args) => spawnSync("node", [join(ROOT, "scripts", "check-evals.mjs"), ...args], { encoding: "utf8" });
  const good = run("business-process", "5", put(t, samplesOf("business-process")[5].files));
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /2 of 2 checks hold/);
  const empty = folder(t);
  const bad = run("business-process", "5", empty, "--json");
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.stdout).failed, 2);
  for (const args of [[], ["business-process", "5"], ["business-process", "99", empty], ["no-such-skill", "1", empty], ["business-process", "5", join(empty, "none")]]) {
    assert.equal(run(...args).status, 2, args.join(" "));
  }
});

test("each template of business-process validates at the level it claims", () => {
  const levels = { "good-l1.md": 1, "good.md": 3, "good-sop.md": 3, "bad.md": 1 };
  assert.deepEqual(readdirSync(TEMPLATES).sort(), Object.keys(levels).sort());
  for (const [file, level] of Object.entries(levels)) {
    execFileSync("node", [join(ROOT, "scripts", "mif-validate.mjs"), join(TEMPLATES, file), "--level", String(level)], { stdio: "pipe" });
  }
});

test("a template that lost a field of its level does not validate", (t) => {
  const run = folder(t);
  mkdirSync(run, { recursive: true });
  for (const [file, from, to, level] of [
    ["good.md", /\nprovenance:\n(?:  .*\n)+/, "\n", 3],
    ["good-sop.md", /\n  validFrom: .*\n/, "\n", 3],
    ["good-l1.md", /\ntype: procedural\n/, "\n", 1],
  ]) {
    const text = readFileSync(join(TEMPLATES, file), "utf8");
    assert.match(text, from);
    writeFileSync(join(run, file), text.replace(from, to));
    const done = spawnSync("node", [join(ROOT, "scripts", "mif-validate.mjs"), join(run, file), "--level", String(level)], { encoding: "utf8" });
    assert.equal(done.status, 1, `${file}: ${done.stdout}${done.stderr}`);
  }
});
