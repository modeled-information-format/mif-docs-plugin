#!/usr/bin/env node
// hydrate-ontology.mjs — get the pinned mif-docs ontology into a cache.
//
// The ontology is not kept in this repository: its source of truth is the
// `modeled-information-format/ontologies` repo (ADR-002). Like the MIF schema,
// it is pinned and never floating, so a change there cannot change what CI
// validates against until the pin moves. The file is read from the pinned commit;
// without a network, a sibling ../ontologies checkout serves, if it holds the same
// bytes. Bytes that do not match the digest are refused, never cached.
// The result lands in ontologies/.cache/ (gitignored), and a lock beside it
// records the source.
//
// To move the pin, edit ontologies/pin.json: set `commit` to a commit on `main` of
// that repo, and `sha256` to
//   curl -fsSL <the address below> | shasum -a 256
// validate-ontology.mjs holds the cached copy to the same digest.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { commit: COMMIT, sha256: SHA256 } = JSON.parse(readFileSync(join(ROOT, "ontologies", "pin.json"), "utf8"));
const SOURCE = `https://raw.githubusercontent.com/modeled-information-format/ontologies/${COMMIT}/ontologies/mif-docs.ontology.yaml`;
const CACHE = join(ROOT, "ontologies", ".cache");
const SIBLING = join(ROOT, "..", "ontologies", "ontologies", "mif-docs.ontology.yaml");

async function fetchPinned() {
  const res = await fetch(SOURCE, { redirect: "follow" });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${SOURCE}`);
  return { text: await res.text(), source: SOURCE };
}

function readSibling(reason) {
  if (!existsSync(SIBLING)) throw new Error(`${reason}, and there is no sibling checkout at ${SIBLING}`);
  console.warn(`  ${reason}; using the sibling checkout`);
  return { text: readFileSync(SIBLING, "utf8"), source: SIBLING };
}

async function main() {
  const { text, source } = await fetchPinned().catch((e) => readSibling(e.message));
  const sha256 = createHash("sha256").update(text).digest("hex");
  if (sha256 !== SHA256) {
    throw new Error(`the bytes from ${source} do not match the pinned sha256 (${sha256} instead of ${SHA256}). Nothing was cached.`);
  }
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(join(CACHE, "mif-docs.ontology.yaml"), text);
  writeFileSync(join(CACHE, "VENDOR.lock"), JSON.stringify({ source, sha256, hydratedAt: new Date().toISOString() }, null, 2) + "\n");
  console.log(`hydrated the mif-docs ontology from ${source}`);
}

main().catch((e) => { console.error(`hydrate-ontology failed: ${e.message}`); process.exit(1); });
