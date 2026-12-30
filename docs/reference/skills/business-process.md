---
id: 0602253c-0f1c-5247-9cb5-0f7a90c9041f
type: semantic
created: '2026-12-30T12:00:00Z'
modified: '2026-12-30T12:00:00Z'
namespace: reference/skills
title: 'Skill reference: business-process'
tags:
  - reference
  - mif-docs
  - skill
  - process
  - sop
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-12-30T00:00:00Z'
  recordedAt: '2026-12-30T12:00:00Z'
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
    - '@id': urn:mif:skill:business-process
      '@type': prov:Entity
citations:
  - '@type': Citation
    citationType: documentation
    citationRole: methodology
    title: 'EPA QA/G-6 — Guidance for Preparing Standard Operating Procedures (April 2007)'
    url: https://www.epa.gov/sites/default/files/2015-06/documents/g6-final.pdf
    accessed: '2026-12-30'
  - '@type': Citation
    citationType: tool
    citationRole: source
    title: 'mif-docs — business-process skill (SKILL.md)'
    url: https://github.com/modeled-information-format/mif-docs-plugin/tree/main/skills/business-process
relationships:
  - type: relates-to
    target: urn:mif:d8972202-0b4d-52ea-89d7-90abe228e820
  - type: relates-to
    target: urn:mif:372f597f-531c-532b-903f-a0b886d70d6c
  - type: relates-to
    target: urn:mif:3fd7e825-3ebb-524e-a04d-3405076d2c0e
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.0.0
  uri: https://mif-spec.dev/ontologies/mif-docs
entity:
  name: 'Skill reference: business-process'
  entity_type: reference-document
extensions:
  x-skill: business-process
  x-genre-conceptType: procedural
  x-target-level: 3
  x-purpose-group: operations
---

# Skill reference: `business-process`

The `business-process` skill writes a **business process document** or a **standard operating
procedure (SOP)**: a readable description of recurring work that people do.

| Property | Value |
| --- | --- |
| Authors | A process document for several roles, or an SOP for one |
| Purpose group | Operations |
| MIF `conceptType` | `procedural` |
| Document type | `process-document` |
| Target MIF level | 3 |
| Primary source | [EPA QA/G-6, Guidance for Preparing Standard Operating Procedures](https://www.epa.gov/sites/default/files/2015-06/documents/g6-final.pdf) |

## What this document type is

| Form | Subject | Reader |
| --- | --- | --- |
| Process document | Work that several roles hand to each other | Everyone in the process, and whoever is responsible for it |
| SOP | One task of one role, done the same way each time | The person who does the task |

It is not a [runbook](../sre-runbook/), which fixes one alert, or a [playbook](../playbook/),
which coordinates a class of incidents.

## Sections

The headings are the same in both forms: *Purpose and scope*, *Process at a glance* (optional
in an SOP), *Roles*, *Before you start*, *Steps*, *Decisions* (in an SOP, only if there are
any), *Exceptions*, *Records*, and *Open points*.

## Rules

- Each fact comes from the source. What the source does not say is marked in its place as a
  numbered open point, and listed again under *Open points*.
- Where sources disagree, the document gives each version with its source and chooses none.
- Each step of a process document names one role. Each step of an SOP says what the person
  can see when it went right.
- A decision has a condition that two people would apply in the same way.
- The document is a draft until the people who do the work confirm it. An approval or a
  date of effect appears only if the source gives it.

## Files

| File | What it is |
| --- | --- |
| `templates/good-l1.md` | A process document at MIF level 1 |
| `templates/good.md` | The same process document at level 3 |
| `templates/good-sop.md` | An SOP at level 3, linked with the process document |
| `templates/bad.md` | A counter-example: invented rules, steps without a role, vague conditions |
| `evals/evals.json` | Five evaluation cases |

`tests/check-evals.test.mjs` validates each template at its level. It also proves that each
`deterministic_checks` entry passes on a good sample and fails on one with a planted mistake.
To check the files of your own run, use
`node scripts/check-evals.mjs business-process <eval-id> <folder>`.

## Provenance and citations

- **Pattern of the SOP:** EPA QA/G-6 (April 2007), <https://www.epa.gov/sites/default/files/2015-06/documents/g6-final.pdf>.
  It names the purpose, the scope, the steps in order, the qualifications, the equipment, the
  cautions, and the records, and it says that there is no one correct format.
- **Open points:** this skill's own section. No standard asks for it.
- **MIF conformance:** the document projects to canonical JSON-LD under the MIF
  specification, <https://mif-spec.dev>, and `mif-validate` proves that nothing is lost.
- **Index:** this skill is one entry in the [skills by purpose](../../skills-by-purpose/)
  catalog.
