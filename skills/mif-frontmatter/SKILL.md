---
name: mif-frontmatter
description: Author MIF (Modeled Information Format) Level 1-3 frontmatter for any document, climbing from the L1 floor to L2/L3 only when the drafting context supplies real detail. Use whenever a doc needs MIF-conformant YAML frontmatter that projects losslessly to the canonical JSON-LD.
argument-hint: "<path to the document> [--level 1|2|3]"
---

# mif-frontmatter

Shared substrate for every genre skill in this suite. It governs the YAML
frontmatter that makes a document a MIF unit: a block that projects to the
canonical JSON-LD and validates fail-closed against
`https://mif-spec.dev/schema/`.

## The "one artifact, two readers" contract

A MIF doc exists in two interconvertible forms — human-readable **markdown**
(frontmatter + body) and machine-readable **JSON-LD** (the schema-checked
canonical object). Authoring is bidirectional and the round-trip is lossless;
see the `mif-validate` skill for the tooling.

**Whenever a level, floor, or the `type` field itself comes up** — deciding
what level a document can claim, explaining the L1 floor, or drafting
frontmatter — state the `type` enum explicitly (see the L1 row below). It's a
hard constraint on an L1 field, not an implementation detail to leave
implicit, so surface it every time L1 is discussed, not only when actually
writing the YAML. For what distinguishes the three values and how to choose
one before drafting, see
[Documentation Taxonomy](references/documentation-taxonomy.md) —
the canonical source for this enum; don't restate its definitions here.

## Level floors (attempt the highest the context supports)

| Level | Fields the validator requires | Emit when |
| --- | --- | --- |
| **L1 (hard floor)** | `id` (a UUID), `type` (enum: `semantic` \| `episodic` \| `procedural`), `created` (+ body becomes `content`) | **Always.** Below L1 is a skill error. |
| **L2** | L1, and `namespace`, `modified`, `temporal` | topic namespace, last change, and a time fact such as the review cadence known |
| **L3** | L2, and `provenance`, `temporal.validFrom` | where the content comes from, and since when it holds, known |

`citations[]` and `relationships[]` belong to no level. Emit them at any level
as soon as the context names a real source or a real related document, and leave
them out otherwise. A document without them can still be L3, and adding them
does not raise a document to L3. `mif-validate --level` checks exactly the
fields in this table; it checks the other fields only for their form.

### Field projection (markdown frontmatter -> JSON-LD)

- `id` -> `@id` (auto-prefixed `urn:mif:` if not already a URN). MIF 1.4.0+
  requires `@id` to be `urn:mif:<uuid>`, so `id` MUST be a UUID: a slug such
  as `prd-saved-carts` fails the schema. Mint a random UUIDv4 for a new
  document; to derive a stable id from an existing slug, use UUIDv5 in the
  MIF namespace, `uuid5(uuid5(NAMESPACE_URL, "https://mif-spec.dev"), slug)`,
  the same derivation MIF's migration script and mif-rs use. A relationship
  `target` naming another concept by URN uses that concept's
  `urn:mif:<uuid>`; a bundle-relative path (`/semantic/policy.md`) is the
  RECOMMENDED target for a concept in the same bundle.
- `type` -> `conceptType`; MUST be one of `semantic`, `episodic`, `procedural`
  (see [Documentation Taxonomy](references/documentation-taxonomy.md)
  for what each means and how to pick one). `@type` is always `Concept`. The
  document *genre* (adr, tutorial, runbook…) lives in `namespace`/`tags`,
  **not** in `type`.
- `created` -> `created` (ISO-8601 date-time)
- body -> `content`
- every other field passes through verbatim (it must be a valid MIF property or
  an open extension key).

A citation needs all five of these keys, and a relationship both of its own:

```yaml
citations:
  - '@type': Citation
    citationType: specification # or article, book, paper, website, documentation, repository, dataset, tool, other
    citationRole: source # or supports, refutes, background, methodology, extends, derived, example, review
    title: 'RFC 9111: HTTP Caching'
    url: https://www.rfc-editor.org/rfc/rfc9111
relationships:
  - type: relates-to
    target: /semantic/policy.md
```

## Grade-down rule (never fabricate)

Attempt the highest level the drafting context supports, **field by field**. If a
level's required field cannot be populated from real input (no known origin ->
no `provenance`, so no L3; no known start date -> no `temporal.validFrom`, so no
L3; no time fact -> no `temporal`, so no L2). The creation date alone is no such
time fact: repeating it in `temporal` adds nothing. Then **drop to the next lower
level rather than writing a placeholder**. Keep the higher-level fields that are
known: a document with `provenance` and no `namespace` is L1, and its
`provenance` stays. Never emit an empty or unresolved-placeholder MIF
field. This helper *proposes* frontmatter; `mif-validate` *disposes*.

## One example for each level

Each block validates at its level. The L1 and L2 blocks fail at the next one.

L1:

```yaml
---
id: 7b3c1e90-5a2f-4c8d-9e10-2f6a4b8c1d3e
type: semantic
created: 2026-06-29T10:30:00Z
---
```

L2, where the namespace, the last change and a yearly review are known:

```yaml
---
id: 7b3c1e90-5a2f-4c8d-9e10-2f6a4b8c1d3e
type: semantic
created: 2026-06-29T10:30:00Z
namespace: policies/caching
modified: 2026-07-02T09:00:00Z
temporal:
  '@type': TemporalMetadata
  ttl: P1Y
---
```

L3, where the origin and the start date are known too. There is no citation,
because this document has no source to cite:

```yaml
---
id: 7b3c1e90-5a2f-4c8d-9e10-2f6a4b8c1d3e
type: semantic
created: 2026-06-29T10:30:00Z
namespace: policies/caching
modified: 2026-07-02T09:00:00Z
temporal:
  '@type': TemporalMetadata
  validFrom: 2026-07-01T00:00:00Z
  ttl: P1Y
provenance:
  '@type': Provenance
  sourceType: user_explicit
  trustLevel: user_stated
---
```
