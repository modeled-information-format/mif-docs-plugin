---
id: 19081862-8690-5f78-a410-18b0a379001f
type: procedural
created: '2026-12-30T10:00:00Z'
modified: '2026-12-30T10:00:00Z'
namespace: procedural/operations
title: 'SOP: Test a power tool after a repair'
tags:
  - sop
  - tool-library
  - safety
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
    target: urn:mif:0231fedb-1954-55e5-8770-a20a83f23ad9
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.2.0
  uri: https://mif-spec.dev/ontologies/mif-docs
entity:
  name: Test a power tool after a repair
  entity_type: process-document
---

# SOP: Test a power tool after a repair

> **Draft.** Based on notes from a talk with the workshop lead on 28 December 2026, who has
> tested tools this way since 1 March 2026. The workshop lead has not read this document yet.

## Purpose and scope

This procedure shows whether a repaired power tool is safe to lend again. It covers tools
with a mains cable. It does not cover battery tools.

The workshop lead is responsible for this procedure.

## Roles

The **workshop lead** does this test alone. **Open point 1:** nobody has said whether someone
else may do it after training.

## Before you start

- **What starts it:** a repair is finished, and the tool still has its red tag.
- **What is needed:** the appliance tester, safety glasses, and a piece of scrap wood.
- **What it produces:** a tag that says "tested" with the date, or a tool that goes back to
  repair.

## Steps

> **Warning:** Unplug the tool before you touch the cable or the blade.

1. Look at the whole cable and the plug. There is no cut, burn, or loose wire.
2. Connect the tool to the appliance tester and press "Test". The lamp turns green.
3. Put on the safety glasses.
4. Plug the tool into the wall socket and run it without load for 30 seconds. It runs evenly,
   without smoke or smell.
5. Make one cut or hole in the scrap wood. The tool does not slow down or stop.
6. Release the switch. The tool stops within 3 seconds.
7. Unplug the tool.
8. Write "tested" and the date on the red tag. The tool is ready for the desk.

## Decisions

If any result in steps 1 to 6 is different, stop and unplug the tool. Write the number of the
step on the tag, and take the tool back to repair.

## Exceptions

**The appliance tester does not work.** Do not lend the tool. **Open point 2:** nobody has said
where to test in the meantime.

## Records

The red tag holds the result and the date. The workshop lead gives it to the desk with the tool.

## Open points

| No. | Place | Question |
| --- | --- | --- |
| 1 | Roles | May someone else do this test after training? |
| 2 | Exceptions | Where are tools tested while the appliance tester does not work? |
