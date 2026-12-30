#!/usr/bin/env node
// validate-ontology.mjs — keep the ontology real and its references non-dangling.
//
//   validate-ontology [--root <plugin-root>]
//
// 1. The mif-docs ontology validates against the canonical MIF ontology schema.
// 2. Every template and every gated document of this repository names only an
//    entity type that the ontology defines, or none, and only relationships that
//    the ontology declares or that are core types of MIF.
// Fail-closed: a missing cache, a cached copy that is not the pinned one, an
// unreadable document or an empty set of templates is a failure too.
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { readFileSync, existsSync, globSync } from "node:fs";
import { basename, join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseMarkdown } from "./lib/projection.mjs";
import { ontologyProblems, readOntology } from "./lib/ontology.mjs";

function stop(message, code = 1) {
  console.error(`validate-ontology: ${message}`);
  process.exit(code);
}

const args = process.argv.slice(2);
if (args.length && !(args.length === 2 && args[0] === "--root" && args[1])) {
  stop("usage: validate-ontology [--root <plugin-root>]", 2);
}
const ROOT = args.length ? resolve(args[1]) : join(dirname(fileURLToPath(import.meta.url)), "..");

let onto;
try {
  onto = readOntology(ROOT);
} catch (e) {
  stop(e.message);
}
const lockPath = join(ROOT, "schema", "VENDOR.lock");
const version = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, "utf8")).resolvedVersion : undefined;
const schemaPath = join(ROOT, "schema", ".cache", String(version), "ontology", "ontology.schema.json");
if (!existsSync(schemaPath)) stop(`ontology schema ${version} not hydrated — run \`npm run hydrate-schema\``);

const failures = [];
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(JSON.parse(readFileSync(schemaPath, "utf8")));
if (!validate(onto)) {
  for (const e of validate.errors) failures.push(`ontology schema ${version}: ${e.instancePath || "(root)"} ${e.message}`);
}

const find = (pattern) => globSync(pattern, { cwd: ROOT }).sort();
const templates = find("skills/*/templates/*.md");
if (templates.length === 0) stop(`no template found below ${ROOT}`);
let typed = 0;
const files = [...templates, ...find("docs/**/*.md"), ...find("CHANGELOG.md")];
for (const file of files) {
  let fm;
  try {
    fm = parseMarkdown(readFileSync(join(ROOT, file), "utf8")).frontmatter ?? {};
  } catch (e) {
    // bad.md shows a mistake, and a missing frontmatter can be that mistake.
    if (basename(file) !== "bad.md") failures.push(`${file}: ${e.message}`);
    continue;
  }
  if (fm.entity?.entity_type ?? fm["x-ontology"]?.entity_type) typed++;
  for (const { problem } of ontologyProblems(fm, onto)) failures.push(`${file}: ${problem}`);
}

console.log(`ontology: ${onto.ontology?.id} v${onto.ontology?.version}, against ontology schema ${version}`);
console.log(`documents checked: ${files.length}  with an entity type: ${typed}`);
if (failures.length) {
  console.error(`\nONTOLOGY VALIDATION FAILED (${failures.length}):`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log("OK — the ontology fits its schema, and every type and relationship that a document names resolves.");
