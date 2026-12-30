---
id: 00000000-0000-4000-8000-000000000001
type: procedural
created: '2026-12-30T10:00:00Z'
modified: '2026-12-30T10:00:00Z'
namespace: procedural/operations
temporal:
  '@type': TemporalMetadata
  recordedAt: '2026-12-30T10:00:00Z'
entity:
  name: Handle a cancelled bike booking
  entity_type: process-document
---

# Handle a cancelled bike booking

> **Draft.** Based on the notes only. Nobody who does the work has confirmed it yet.

## Purpose and scope

It starts when a customer cancels, and ends when the customer has the answer. Priya is
responsible for this process.

## Process at a glance

```mermaid
flowchart TD
    A[Front desk finds the booking] --> B{Pick-up more than 48 hours away?}
    B -->|Yes| C[Front desk refunds the full price]
    B -->|No| D[Shift manager decides on a refund]
    C --> E[Front desk sets the bikes free and e-mails the customer]
    D --> E
```

## Roles

| Role | What it may decide |
| --- | --- |
| Front desk | Nothing |
| Shift manager | A refund of up to 50 percent |
| Mechanic | Nothing |

## Before you start

- **What starts it:** the customer cancels by e-mail.

## Steps

1. **Front desk** finds the booking in RentBook and applies decision 1.
2. **Front desk** refunds the full price the same day, if decision 1 says so.
3. **Shift manager** makes decision 2.
4. **Front desk** sets the bikes free in RentBook and e-mails the customer.
5. **Front desk** tells the mechanic if a child seat is mounted.
6. **Mechanic** takes the child seat off.

## Decisions

1. Is the pick-up more than 48 hours away? Yes: step 2. No: step 3.
2. Is the reason an illness or a train strike? Yes: a refund of up to 50 percent. No: none.

## Exceptions

**Open point 1:** nobody has said who decides when the shift manager is away.

## Records

Cancellations stay in RentBook for 2 years.

## Open points

| No. | Place | Question |
| --- | --- | --- |
| 1 | Exceptions | Who decides when the shift manager is away? |
