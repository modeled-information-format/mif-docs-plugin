---
id: a940570a-028c-4f5a-8a11-c6d4e99a77ec
type: semantic
created: '2026-12-16T12:00:00Z'
modified: '2026-12-16T12:00:00Z'
namespace: reference/diagrams
title: Diagram color reference
tags:
  - reference
  - mif-docs
  - diagrams
  - color
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-12-16T00:00:00Z'
  recordedAt: '2026-12-16T12:00:00Z'
  ttl: P1Y
provenance:
  '@type': Provenance
  sourceType: agent_inferred
  trustLevel: user_stated
  agent: claude-code/claude-sonnet-5-5
citations:
  - '@type': Citation
    citationType: specification
    citationRole: methodology
    title: Diátaxis — Reference
    url: https://diataxis.fr/reference/
    accessed: '2026-12-16'
  - '@type': Citation
    citationType: documentation
    citationRole: source
    title: Mermaid flowchart styling and classDef
    url: https://mermaid.js.org/syntax/flowchart.html#styling-and-classes
    accessed: '2026-12-16'
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.0.0
  uri: https://mif-spec.dev/ontologies/mif-docs
entity:
  name: Diagram color reference
  entity_type: reference-document
---

# Diagram color reference

The one rule every diagram-producing skill in this plugin follows: color in a
diagram carries information. Skills point here instead of restating it.

## The flag

| Argument | Effect |
| --- | --- |
| `--semantic-color` | Apply this reference to every diagram the skill writes. **On by default.** |
| `--no-semantic-color` | Turn it off for one run. The skill then draws with the renderer's default theme and says so. |

## Rules

1. **One dimension per diagram.** A diagram colors one thing, such as the role
   of each element, its status, or its tier. Name the dimension in the legend.
2. **One meaning per color.** A color never stands for two things in one
   document, and a meaning never takes two colors.
3. **Legend before the first figure.** A short table of color, class name, and
   meaning appears once, before the first diagram that uses it.
4. **Color is never the only cue.** Pair it with a second cue: a dashed border
   for "to be built" and a solid border for "exists today", a label, or a shape.
5. **Pale fill, strong stroke, dark text.** Fill from the pale column, stroke
   from the strong column, text `#1E1E1E`. At most seven hues in a document.
6. **Declare only the classes a diagram uses.**

## Role palette

| Class | Role | Fill | Stroke |
| --- | --- | --- | --- |
| `src` | Source or input | `#DCE5FB` | `#2F5FD0` |
| `idx` | Index, store, or derived data | `#D5EEF1` | `#0F7B8A` |
| `mech` | Mechanism or processing step | `#E9E0FF` | `#7048C8` |
| `gate` | Gate, filter, or decision | `#FFF0C7` | `#B87400` |
| `rel` | Release or publication | `#FFE1D6` | `#E04A1A` |
| `ext` | External system | `#EEEEEE` | `#6B6B6B` |
| `out` | Output or result | `#DFF3E3` | `#1F7A3A` |

## Mermaid recipe

```text
classDef src fill:#DCE5FB,stroke:#2F5FD0,color:#1E1E1E
classDef srcN fill:#DCE5FB,stroke:#2F5FD0,color:#1E1E1E,stroke-dasharray:5 3
A[Input]:::src
B[Not built yet]:::srcN
```

- A dashed variant of any class (`stroke-dasharray:5 3`) means "to be built".
- Style a subgraph with `style NAME fill:...,stroke:...`.
- An ER diagram entity takes a class with `TABLE:::cls`.
- `graph` is a reserved word in Mermaid; never use it as a class name.
- A diagram type with no class support (`pie`, `xychart-beta`, `quadrantChart`)
  takes its color from the theme or from per-series values; keep the same role
  hues for the same meanings and state the mapping in the legend.

## Charts and SVG

`svg-charts` applies the same palette by default. An explicit `--colors`
list from the calling document's brand overrides the palette, and the legend
then states what each brand color means.

## C4 diagrams

C4 element kinds already differ by shape and label. Color the dimension the
document cares about (for example, owned by us, external, to be built) with
`UpdateElementStyle` and a legend, using the roles above.
