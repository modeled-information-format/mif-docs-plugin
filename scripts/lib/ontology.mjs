// ontology.mjs — what a document may name from the mif-docs ontology. The one
// definition for validate-ontology.mjs and the `ontology-reference` check of
// audit-deterministic.mjs.

// The core relationship types of the MIF specification (section 8.2). Every
// tool should know them, so an ontology does not have to declare them.
export const CORE_RELATIONSHIPS = new Set([
  "relates-to", "derived-from", "supersedes", "conflicts-with", "part-of",
  "implements", "uses", "created", "mentioned-in",
]);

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
