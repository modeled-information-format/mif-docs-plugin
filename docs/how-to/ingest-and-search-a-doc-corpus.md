---
id: ab686156-bb99-5f84-8b9b-80f14eecca93
type: procedural
created: '2026-07-05T12:00:00Z'
modified: '2026-12-17T04:55:11.000Z'
namespace: how-to/corpus
title: How to Ingest and Search a MIF Doc Corpus
tags:
  - how-to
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
    target: urn:mif:a566b5e9-3243-57da-b8bb-83bad1993f75
  - type: relates-to
    target: urn:mif:13ddfe21-b287-5589-82d9-d9eb8f954f8a
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.0.0
  uri: https://mif-spec.dev/ontologies/mif-docs
provenance:
  '@type': Provenance
  sourceType: agent_inferred
  trustLevel: user_stated
  agent: claude-code/claude-sonnet-5
  wasAttributedTo:
    '@id': https://github.com/modeled-information-format
    '@type': prov:Agent
  wasGeneratedBy:
    '@id': urn:mif:activity:claude-code-session:4e347ba7-847b-4614-985d-a4daba31a6e4
    '@type': prov:Activity
  wasDerivedFrom:
    - '@id': https://github.com/modeled-information-format/mif-rs
      '@type': prov:Entity
  agentVersion: 2.1.220
citations:
  - '@type': Citation
    citationType: repository
    citationRole: source
    title: 'modeled-information-format/mif-rs — the tools this guide drives'
    url: https://github.com/modeled-information-format/mif-rs
entity:
  name: Ingest and Search a MIF Doc Corpus
  entity_type: how-to-guide
extensions:
  x-diataxis-quadrant: how-to
  x-optional-dependency: mif-rs
---

# How to Ingest and Search a MIF Doc Corpus

Build a local semantic index over a tree of MIF documents and query it by
meaning. This guide assumes MIF-conformant docs exist (see the authoring
how-to) and that you want discovery over them — coverage checks, cross-link
candidates, "which doc covers X?".

## Prerequisites

- The optional mif-rs tooling: either the `mif-mcp` MCP server connected in
  your session, or the `mif-cli` binary on `PATH`. The
  [install how-to](../install-the-optional-mif-mcp-server/) covers both
  routes — attested release binaries verified with `gh attestation verify`,
  or `cargo install mif-cli mif-mcp`.
- Network access for the first run only — the embedding model downloads into
  a local cache once.

## Ingest the documents

Run the commands in this guide from the root of the repository: each working
directory has a store of its own, created on first use. Since mif-rs 0.16.0 it
is in your data folder (`$XDG_DATA_HOME/mif/stores/`, by default under
`~/.local/share`). Earlier releases put it in `.mif/vectors.db`; add
`--db-path .mif/vectors.db` to each command to keep using that one.

Ingest each document:

```bash
find docs -name '*.md' -not -path 'docs/adr/*' | while read -r f; do
  mif-cli ingest "$f" || echo "FAILED: $f"
done
```

Each successful line reports `lint=ok validate=ok roundtrip=lossless` plus
the stored id. Ingest is fail-closed — a doc that fails validation or the
round-trip stores nothing and renders a problem+json envelope explaining why,
so treat any `FAILED` line as a real failure to investigate. The ADR
documents under `docs/adr/` are excluded up front and deliberately: they
carry a top-level `description:` frontmatter key, which currently drifts
through the Rust round-trip (dropped on re-serialization, tracked in the
engine-convergence epic). Excluding them by path keeps known drift out of
the failure signal.

## Search by meaning

```bash
mif-cli search "how do I validate a document against the MIF schema" --limit 5
```

The output is ranked `(score, id)` pairs, best first. An empty store returns
`(no matches)`.

What the score means depends on the mif-rs release. On 0.12.0 and earlier it
is cosine similarity, and useful matches on this suite's corpus typically
score about 0.55-0.78. On 0.13.0 and later the default ranking also counts
exact terms, and the score is a rank-fusion value that never exceeds about
0.033. To see cosine similarity there, ask for the semantic ranking:

```bash
mif-cli search "how do I validate a document against the MIF schema" --limit 5 --mode semantic
```

## Find cross-link candidates

```bash
mif-cli find-similar "urn:mif:a566b5e9-3243-57da-b8bb-83bad1993f75" --limit 5
```

The anchor id must already be ingested (a 404 problem envelope tells you it
is not). The anchor itself is excluded from results. Offer the top matches as
candidate `relationships[]` targets — the author, or the doc-set-planner
reconcile step, decides which to accept.

## Check corpus health

```bash
mif-cli corpus-stats
```

Reports `count`, embedding `dim` (384), and the db path. To rebuild from
scratch, delete the store at that path and re-ingest — the store is a derived
index, never an authority.

## Result

You have a queryable semantic index over your MIF docs and a repeatable way
to refresh it. For the full operation-by-operation contract (MCP tool names,
error envelopes, the ADR exclusion), see the corpus-layer reference linked in
this guide's `relationships[]`.
