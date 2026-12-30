---
id: a566b5e9-3243-57da-b8bb-83bad1993f75
type: semantic
created: '2026-07-05T12:00:00Z'
modified: '2026-12-17T04:55:11.000Z'
namespace: reference/corpus
title: The Semantic Corpus Layer
tags:
  - reference
  - mif-docs
  - corpus
  - semantic-search
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-07-05T00:00:00Z'
  recordedAt: '2026-07-05T12:00:00Z'
  ttl: P1Y
relationships:
  - type: relates-to
    target: urn:mif:ab686156-bb99-5f84-8b9b-80f14eecca93
  - type: relates-to
    target: urn:mif:e9c994fc-55a7-56a4-b8b4-9273afbbbc6a
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.0.0
  uri: https://mif-spec.dev/ontologies/mif-docs
provenance:
  '@type': Provenance
  sourceType: agent_inferred
  trustLevel: user_stated
  agent: claude-code/claude-fable-5
  wasAttributedTo:
    '@id': https://github.com/modeled-information-format
    '@type': prov:Agent
  wasGeneratedBy:
    '@id': urn:mif:activity:claude-code-session:fa69eb8c-0e0f-4e98-847d-112c92f6177c
    '@type': prov:Activity
  wasDerivedFrom:
    - '@id': https://github.com/modeled-information-format/mif-rs
      '@type': prov:Entity
  agentVersion: 2.1.221
citations:
  - '@type': Citation
    citationType: repository
    citationRole: source
    title: 'modeled-information-format/mif-rs — the Rust implementation providing the corpus tools this page describes'
    url: https://github.com/modeled-information-format/mif-rs
entity:
  name: Semantic Corpus Layer
  entity_type: reference-document
extensions:
  x-diataxis-quadrant: reference
  x-optional-dependency: mif-rs
---

# The Semantic Corpus Layer

The corpus layer is the suite's semantic index: MIF documents
embedded into a local vector store and queried by meaning. It is provided by
the `mif-corpus` substrate skill backed by the mif-rs tools. No gate, hook, or
genre skill depends on it.

## Store

| Property | Value |
| --- | --- |
| Location | mif-rs 0.16.0 and later: `$XDG_DATA_HOME/mif/stores/<folder>-<digest>/vectors.db`, one for each working directory. Earlier: `.mif/vectors.db` in the working directory. Run from the repo root, or pin with `--db-path`/`db_path` |
| Format | SQLite, one embedding row per document |
| Document id | the MIF `@id` (`urn:mif:<frontmatter id>`) |
| Embedding | 384-dimensional sentence embedding of the doc's `content` |
| Versioning | derived index, never committed; delete and re-ingest to rebuild |

## Operations

| Operation | MCP tool (mif-mcp) | CLI (mif-cli) | Result |
| --- | --- | --- | --- |
| Ingest | `ingest_mif_document` | `ingest` | validate, prove round-trip, embed, upsert |
| Search | `search_documents` | `search` | ranked `(score, id)` list for a text query |
| Similar | `find_similar_documents` | `find-similar` | ranked list for an ingested id, anchor excluded |
| Passage | `get_passage` | `get-passage` | one section of an ingested document, as it was written (mif-rs 0.13.0 and later) |
| Stats | `corpus_stats` | `corpus-stats` | count, embedding dimension, db path |
| Validate | `validate_mif_document` | `validate` | canonical-schema verdict for a JSON-LD file |
| Ontology | `resolve_ontology_reference` | `ontology resolve` | three-tier `extends` chain |

Ingest is fail-closed: a document that fails schema validation or the
lossless round-trip stores nothing.

These are the operations the corpus layer uses. `mif-mcp` has fourteen tools
in all, among them `ingest_mif_corpus` and `validate_mif_corpus` for a whole
directory, and it also delivers the mif-docs skills to an MCP client: see
[Get the skills through mif-mcp](../../how-to/get-the-skills-through-mif-mcp/).

| Operation and release | What `score` is |
| --- | --- |
| Similar, any release | cosine similarity in `-1.0..=1.0` |
| Search, mif-rs 0.12.0 and earlier | cosine similarity in `-1.0..=1.0` |
| Search, mif-rs 0.13.0 and later, mode `semantic` | cosine similarity in `-1.0..=1.0` |
| Search, mif-rs 0.13.0 and later, mode `hybrid` (the default) | rank-fusion value, at most `2/61` (about `0.033`) |

On this suite's own corpus, useful matches typically have a cosine similarity
of about `0.55` to `0.78`. From mif-rs 0.13.0 a search match reports its
cosine similarity as `cosine` in every mode (MCP, and `mif-cli --format json`),
beside the heading, text, and span of the passage that matched.

## Contracts

- **Availability** — with neither an `mif-mcp` server nor a `mif-cli` binary
  available, the corpus layer is unavailable and everything else in the
  plugin works unchanged. Skills state the absence; they never fabricate
  results.
- **Suggestion, not verdict** — similarity output feeds discovery
  (cross-link candidates, coverage checks). Conformance remains the
  exclusive business of `mif-validate` and the deterministic gates.
- **ADR exclusion** — documents carrying a top-level `description:`
  frontmatter key currently fail the Rust round-trip inside ingest (the key
  is dropped on re-serialization; tracked in the engine-convergence epic). In
  this corpus those are the ADR documents under `docs/adr/` (whose MIF `type`
  is `adr`, with `conceptType: semantic`); bulk ingests skip them by key,
  path, or type and say so.
- **Errors** — failures render as RFC 9457 `application/problem+json`
  envelopes carrying `suggested_fix` and `code_actions[]` with applicability
  markers; only `machine_applicable` fixes are safe to apply unreviewed.

## Consumers

`doc-set-planner`'s corpus-aware update (shipped as its own stacked change)
reads the corpus at Plan time (existing-coverage discovery per proposed
member) and at Reconcile time (candidate `relationships[]` targets from
find-similar). The recipe cross-link contract and `planner-check` stay
authoritative in both places.
