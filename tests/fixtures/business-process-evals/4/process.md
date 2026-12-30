---
id: 00000000-0000-4000-8000-000000000004
type: procedural
created: '2026-12-30T10:00:00Z'
modified: '2026-12-30T10:00:00Z'
namespace: procedural/operations
temporal:
  '@type': TemporalMetadata
  recordedAt: '2026-12-30T10:00:00Z'
entity:
  name: Refund a customer after a complaint
  entity_type: process-document
---

# Refund a customer after a complaint

> **Draft.** Based on the notes only. Nobody who does the work has confirmed it yet.

## Steps

1. **Agent** reads the complaint and checks the order.
2. **Team lead** or **Finance** approves the refund, as decision 1 says.
3. **Agent** tells the customer the result.

## Decisions

1. Does the amount go above the limit for team leads? Yes: Finance. No: team lead.
   **Open point 1:** the sources give three limits. Lena says 200 dollars, Omar says 250, and
   the handbook from 2022 says 150.

## Open points

| No. | Place | Question |
| --- | --- | --- |
| 1 | Decision 1 | Which limit applies to team leads? |
