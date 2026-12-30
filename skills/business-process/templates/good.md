---
id: 0231fedb-1954-55e5-8770-a20a83f23ad9
type: procedural
created: '2026-12-30T10:00:00Z'
modified: '2026-12-30T10:00:00Z'
namespace: procedural/operations
title: 'Handle a damaged tool at the tool library'
tags:
  - process
  - tool-library
  - repairs
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-03-01T00:00:00Z'
  recordedAt: '2026-12-30T10:00:00Z'
provenance:
  '@type': Provenance
  sourceType: user_explicit
  trustLevel: user_stated
  wasAttributedTo:
    '@id': urn:mif:team:tool-library-volunteers
    '@type': prov:Agent
relationships:
  - type: relates-to
    target: urn:mif:19081862-8690-5f78-a410-18b0a379001f
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.2.0
  uri: https://mif-spec.dev/ontologies/mif-docs
entity:
  name: Handle a damaged tool at the tool library
  entity_type: process-document
---

# Handle a damaged tool at the tool library

> **Draft.** Based on notes from a talk with two desk volunteers and the workshop lead on
> 28 December 2026. By their account, they have worked this way since 1 March 2026. They have
> not read this document yet.

## Purpose and scope

This process makes sure that a damaged tool is not lent out again before it is safe. It
starts when a borrower brings back a tool with damage, and ends when the tool is back on
the shelf or taken off the list.

It does not cover tools that are late or lost.

The workshop lead is responsible for this process.

## Process at a glance

```mermaid
flowchart TD
    A[Desk volunteer tags the tool] --> B[Workshop lead inspects it]
    B --> C{Repair costs 40 euros or less?}
    C -->|Yes| D[Workshop lead repairs and tests it]
    C -->|No| E[Treasurer decides: repair or replace]
    E -->|Repair| D
    E -->|Replace| F[Desk volunteer takes it off the list]
    D --> G[Desk volunteer puts it back on the shelf]
```

## Roles

| Role | What it does here | What it may decide |
| --- | --- | --- |
| Desk volunteer | Takes the tool back, tags it, and keeps the list up to date | Nothing in this process |
| Workshop lead | Inspects, repairs, and tests the tool | Repairs up to 40 euros |
| Treasurer | Decides on expensive repairs | Repair or replace, above 40 euros |

## Before you start

- **What starts it:** a borrower returns a tool that is damaged, or says that it is.
- **What is needed:** a red tag, and access to the tool list.
- **What it produces:** a tool that is safe to lend, or a tool that is off the list.

## Steps

1. **Desk volunteer** writes the tool's number and the damage on a red tag, and ties it to the
   tool. The tool can no longer be mistaken for one that can be lent.
2. **Desk volunteer** sets the tool to "in repair" on the tool list, and puts it in the red
   box. Nobody can reserve it now.
3. **Workshop lead** inspects the tool and writes the expected repair cost on the tag. The
   workshop lead empties the red box every Tuesday.
4. **Workshop lead** applies [decision 1](#decisions). The tool goes to step 5 or to the
   treasurer.
5. **Workshop lead** repairs the tool, and tests a tool with a mains cable as the SOP "Test a
   power tool after a repair" says. The tag now says "tested", with the date. **Open point 3:**
   nobody has said how other tools are tested.
6. **Desk volunteer** removes the tag, sets the tool to "available" on the list, and puts it on
   the shelf. The process ends here.
7. **Desk volunteer** takes a tool that is replaced off the list. The process ends here.

## Decisions

| Decision | Who | Condition | Then |
| --- | --- | --- | --- |
| 1. Is the repair cheap enough? | Workshop lead | Expected cost is 40 euros or less | Step 5 |
| | | Expected cost is more than 40 euros | Decision 2 |
| 2. Repair or replace? | Treasurer | **Open point 1:** nobody has said how the treasurer decides | Repair: step 5. Replace: step 7 |

## Exceptions

- **The tool gave someone an electric shock.** It is never repaired. The desk volunteer goes
  straight to step 7.
- **The workshop lead is away.** **Open point 2:** nobody has said who inspects the tools
  then. The tools stay in the red box.

## Records

- The tag holds the damage, the expected cost, and the date of the test.
- The tool list holds the state of each tool.
- **Open point 4:** nobody has said how long the tags are kept, and where.

## Open points

| No. | Place | Question |
| --- | --- | --- |
| 1 | Decision 2 | How does the treasurer decide between repair and replacement? |
| 2 | Exceptions | Who inspects the tools when the workshop lead is away? |
| 3 | Step 5 | How are tools without a mains cable tested after a repair? |
| 4 | Records | How long are the tags kept, and where? |
