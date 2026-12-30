// ontology.mjs — what a document may name from the mif-docs ontology. The one
// definition for validate-ontology.mjs and the `ontology-reference` check of
// audit-deterministic.mjs.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";

// The core relationship types of the MIF specification (section 8.2). Every
// tool should know them, so an ontology does not have to declare them.
export const CORE_RELATIONSHIPS = new Set([
  "relates-to", "derived-from", "supersedes", "conflicts-with", "part-of",
  "implements", "uses", "created", "mentioned-in",
]);

// The commit and digest of the ontology that this plugin goes by.
export function readPin(root) {
  const path = join(root, "ontologies", "pin.json");
  let pin;
  try {
    pin = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new Error(`cannot read the pin ${path}: ${e.message}`, { cause: e });
  }
  if (!/^[0-9a-f]{40}$/.test(pin?.commit) || !/^[0-9a-f]{64}$/.test(pin?.sha256)) {
    throw new Error(`the pin ${path} needs a full \`commit\` and a \`sha256\``);
  }
  return pin;
}

// The hydrated ontology. Throws if there is none, or if it is not the pinned one:
// an outdated copy would call correct documents wrong.
export function readOntology(root) {
  const { sha256 } = readPin(root);
  let bytes;
  try {
    bytes = readFileSync(join(root, "ontologies", ".cache", "mif-docs.ontology.yaml"));
  } catch (e) {
    throw new Error("ontology not hydrated — run `npm run hydrate-ontology`", { cause: e });
  }
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) {
    throw new Error("the cached ontology is not the pinned one — run `npm run hydrate-ontology`");
  }
  return load(bytes.toString("utf8"));
}

// Whether version `a` comes after `b`, by major, minor and patch. A pre-release
// counts as its release, so a doubtful case is not reported.
function newer(a, b) {
  const [x, y] = [a, b].map((v) => /^v?(\d+)\.(\d+)\.(\d+)/.exec(v)?.slice(1).map(Number));
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

// The problems of one document's frontmatter against the ontology, as
// { problem, advice }. A document that names no type and no relationship has none.
// structured-MADR documents name the ontology in `x-ontology`, since their schema
// has no `ontology` field.
export function ontologyProblems(fm, onto) {
  const id = onto.ontology?.id;
  const types = (onto.entity_types ?? []).map((t) => t.name);
  const declared = Object.keys(onto.relationships ?? {});
  const problems = [];
  const reference = fm.ontology ?? fm["x-ontology"];
  if (reference?.id && reference.id !== id) {
    problems.push({
      problem: `ontology id "${reference.id}" does not match the resolvable ontology "${id}"`,
      advice: "Point the binding at a real, published ontology id.",
    });
  }
  // A type does not say since which version it exists, so only a version that this
  // ontology has not reached can be reported.
  const version = onto.ontology?.version;
  const same = !reference?.id || reference.id === id;
  if (same && reference?.version && newer(String(reference.version), String(version))) {
    problems.push({
      problem: `ontology version ${reference.version} is newer than the resolvable ontology ${version}`,
      advice: `Name version ${version} or an earlier one.`,
    });
  }
  const type = fm.entity?.entity_type ?? fm["x-ontology"]?.entity_type;
  if (type && !types.includes(type)) {
    problems.push({
      problem: `entity_type "${type}" is not defined in the ${id} ontology`,
      advice: `Use one of the ontology's defined entity types (${types.join(", ")}).`,
    });
  }
  for (const r of Array.isArray(fm.relationships) ? fm.relationships : []) {
    if (r?.type && !CORE_RELATIONSHIPS.has(r.type) && !declared.includes(r.type)) {
      problems.push({
        problem: `relationship type "${r.type}" is not declared in the ${id} ontology`,
        advice: `Use a declared relationship type (${declared.join(", ")}) or a core type of MIF (${[...CORE_RELATIONSHIPS].join(", ")}).`,
      });
    }
  }
  return problems;
}
