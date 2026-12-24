---
id: 7c625334-ccd2-5166-b356-554d80a09613
type: semantic
created: '2026-12-23T00:00:00Z'
modified: '2026-12-23T00:00:00.000Z'
namespace: reference/skills
title: 'Skill reference: audit-docs'
tags:
  - reference
  - mif-docs
  - skill
  - audit
  - conformance
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-12-23T00:00:00Z'
  recordedAt: '2026-12-23T00:00:00Z'
  ttl: P1Y
provenance:
  '@type': Provenance
  sourceType: agent_inferred
  trustLevel: high_confidence
  agent: anthropic/claude-code
  wasAttributedTo:
    '@id': https://github.com/modeled-information-format
    '@type': prov:Agent
  wasGeneratedBy:
    '@id': urn:mif:activity:mif-docs-self-documentation
    '@type': prov:Activity
  wasDerivedFrom:
    - '@id': https://github.com/modeled-information-format/mif-docs-plugin
      '@type': prov:Entity
    - '@id': urn:mif:skill:audit-docs
      '@type': prov:Entity
citations:
  - '@type': Citation
    citationType: tool
    citationRole: source
    title: 'mif-docs — audit-docs skill (SKILL.md): the check registry, the tiers, the options and the report order this page states'
    url: https://github.com/modeled-information-format/mif-docs-plugin/tree/main/skills/audit-docs
    accessed: '2026-12-23'
  - '@type': Citation
    citationType: tool
    citationRole: source
    title: 'mif-docs — scripts/audit-deterministic.mjs and scripts/audit-state.mjs, the two scripts the skill runs'
    url: https://github.com/modeled-information-format/mif-docs-plugin/tree/main/scripts
    accessed: '2026-12-23'
relationships:
  - type: relates-to
    target: urn:mif:d8972202-0b4d-52ea-89d7-90abe228e820
  - type: relates-to
    target: urn:mif:e9c994fc-55a7-56a4-b8b4-9273afbbbc6a
  - type: relates-to
    target: urn:mif:c3dff367-13f4-52d2-9269-aad0bce695db
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.0.0
  uri: https://mif-spec.dev/ontologies/mif-docs
entity:
  name: 'Skill reference: audit-docs'
  entity_type: reference-document
extensions:
  x-skill: audit-docs
  x-genre-conceptType: substrate
  x-target-level: 3
  x-purpose-group: authoring-helpers
---

# Skill reference: `audit-docs`

The `audit-docs` skill is a **substrate helper**: it audits a set of MIF
documents for accuracy, taxonomy alignment, editorial consistency, and the
conformance of their frontmatter, provenance, temporal metadata, relationships
and citations. This reference describes what it checks, how it spends its
effort, when it earns its place, and its sources.

| Property | Value |
| --- | --- |
| Authors | An audit report with triage first, and machine-readable findings beside it |
| Purpose group | Authoring helpers |
| MIF `conceptType` | `substrate` |
| Target MIF level | 3 (the default target of its level-gap check; `--mif-level` changes it) |
| Primary constraint | It runs the plugin's node scripts, so the `mif-mcp` server does not serve it |

## What this document type is

`audit-docs` does not author a document genre. It reads documents that already
exist, under one or more paths you name, and reports what is wrong with them.
A path is required: with none given, the skill asks which to audit and does
not default to the whole repository. A directory is searched for files with
MIF frontmatter, and for `type: adr` documents.

Its output is a report, `audit-<slug>.md` in the report folder (by default
`reports/audit-docs`), with JSON files beside it that hold the findings, the
defect classes and a map of the set.

## How the skill produces one

The skill has one registry of 17 checks, in three tiers. A tier is where a
check is decided.

| Tier | Checks | How it runs |
| --- | --- | --- |
| Deterministic | `frontmatter-schema`, `mif-level-gap`, `provenance-drift`, `link-integrity`, `ontology-reference`, `temporal-metadata`, `structural-formatting`, and the structural half of `relationship-graph` | The plugin's scripts, once, over every file. No agent call |
| Cross-document | `duplication-drift`, the semantic half of `relationship-graph`, `coverage-gaps` | One agent call for each check in scope: at most three, and none when no file changed |
| Per-file judgment | `taxonomy-alignment`, `editorial-voice`, `genre-conformance`, `temporal-staleness`, `accuracy-corpus`, `citation-validity`, `accuracy-code` | Batched agent calls, over only the files that changed since the last recorded audit |

`relationship-graph` is the one check split across two tiers.

The steps run in this order:

- **Discover and load state.** `scripts/audit-state.mjs status` lists the
  documents and splits them into those that need judgment (new, changed, or
  affected by a changed rule) and those whose earlier findings carry forward.
- **State the budget.** The skill says how many agent calls the run will make
  before it makes any, and compares the actual number at the end. A large run
  is put to you first.
- **Deterministic pass.** `scripts/audit-deterministic.mjs` decides every
  deterministic check and writes the findings, the defect classes and the map
  of the set. What it decides is settled: no later step checks it again.
- **Cross-document checks**, before any per-file judgment.
- **Per-file judgment**, in batches of six files by default and ten at most.
  Each batch answers in one fixed JSON form, which the skill validates.
- **Fix**, only with `--fix`. A defect class with a fix command is fixed by
  that one command and checked again by the same script. Findings that need
  judgment are never fixed automatically.
- **Report and record.** The report is written, and the state is saved so the
  next run over an unchanged set makes no agent call.

Three rules shape the result:

- A defect that occurs across the set is one finding with a list of where it
  occurs, not one finding for each place.
- A check that could not run is reported as skipped, with the reason.
- An accepted decision record is not edited. An accuracy finding against one
  is reported as a candidate for a superseding record, and style findings
  against it are left out.

| Option | Meaning |
| --- | --- |
| `--path <path>...` | Required. The files or directories to audit |
| `--checks id,...` | Run only these checks |
| `--full` | Ignore the recorded state and judge every file again |
| `--mif-level 1\|2\|3` | The target of the level-gap check. Default 3. Advisory only |
| `--batch-size N` | Files in each per-file judgment call. Default 6, at most 10 |
| `--fix` | Apply mechanical fixes |
| `--file-issues` | File confirmed high-severity findings as GitHub issues |
| `--report-dir <dir>` | Where the report and the state are kept |
| `--site-base`, `--astro-config`, `--docs-root`, `--readme-as-index`, `--md-links-rewritten` | How the link check models the site's routes |
| `--ledger <file>` | The provenance ledger to check provenance drift against |

## When it is beneficial

Reach for `audit-docs` when a set of MIF documents needs review as a set:
before a release of the documentation, after a restructuring, or when
documents written at different times may now disagree. The deterministic
checks alone cost no agent call, so a run limited to them with `--checks` is
cheap enough to repeat.

Do **not** reach for it to decide whether one document conforms; that is
[mif-validate](../mif-validate/), which gives a pass or fail verdict. Do not
reach for it from the `mif-mcp` server: the skill is one of the four the
server does not serve, because it depends on the plugin's scripts.

## Example

Check the schema conformance and the links of a documentation tree, with no
agent call:

```text
audit-docs --path docs/ --checks frontmatter-schema,link-integrity
```

Audit the same tree in full and apply the mechanical fixes:

```text
audit-docs --path docs/ --fix --mif-level 2
```

## Provenance & citations

- **The check registry, the tiers, the options and the report order:** the
  skill's own `SKILL.md`,
  <https://github.com/modeled-information-format/mif-docs-plugin/tree/main/skills/audit-docs>.
- **The scripts the skill runs:** `scripts/audit-deterministic.mjs` and
  `scripts/audit-state.mjs` in the same repository.
- **Skill provenance:** authored for the `audit-docs` skill of mif-docs,
  <https://github.com/modeled-information-format/mif-docs-plugin>.
- **MIF conformance:** projects to canonical JSON-LD under the MIF
  specification, <https://mif-spec.dev>, proven lossless by
  [mif-validate](../mif-validate/).
- **Index:** one entry in the [skills by purpose](../../skills-by-purpose/)
  catalog, in the Authoring helpers group alongside
  [mif-validate](../mif-validate/) and [mif-provenance](../mif-provenance/).
