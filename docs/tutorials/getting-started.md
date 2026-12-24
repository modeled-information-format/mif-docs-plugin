---
id: febcf412-08e4-5822-b8a4-00a3e805fa30
type: procedural
created: '2026-06-30T10:00:00Z'
modified: '2026-07-28T22:30:12.036Z'
namespace: tutorials/getting-started
title: Get Started with mif-docs
tags:
  - tutorial
  - mif-docs
  - getting-started
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-06-30T00:00:00Z'
  ttl: P6M
  recordedAt: '2026-07-05T19:00:00Z'
relationships:
  - type: relates-to
    target: urn:mif:13ddfe21-b287-5589-82d9-d9eb8f954f8a
  - type: relates-to
    target: urn:mif:e5405fda-1bbc-52a0-b0e5-598397048d63
  - type: relates-to
    target: urn:mif:576d7894-9f72-5f32-af25-a27706e5f8a4
  - type: relates-to
    target: urn:mif:83ad8db9-625b-5714-9c40-3cdbb1e7d5a0
  - type: relates-to
    target: urn:mif:d0a5927e-bee7-5329-968b-3f52e09415ef
  - type: relates-to
    target: urn:mif:a98891ee-c607-5dd9-8de4-13baac87616e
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
    - '@id': https://github.com/modeled-information-format/mif-docs-plugin
      '@type': prov:Entity
    - '@id': https://diataxis.fr/tutorials/
      '@type': prov:Entity
  agentVersion: 2.1.220
citations:
  - '@type': Citation
    citationType: documentation
    citationRole: methodology
    title: 'Diátaxis — Tutorials: the learning-oriented quadrant this getting-started follows'
    url: https://diataxis.fr/tutorials/
    accessed: '2026-06-30'
  - '@type': Citation
    citationType: repository
    citationRole: source
    title: 'modeled-information-format/mif-docs-plugin — the README and scripts this tutorial walks through'
    url: https://github.com/modeled-information-format/mif-docs-plugin
entity:
  name: Get Started with mif-docs
  entity_type: tutorial
extensions:
  x-diataxis-quadrant: tutorial
---

# Get Started with mif-docs

mif-docs is a documentation skill suite, and there are two ways to get its
skills: the plugin, which installs in Claude Code, GitHub Copilot CLI and
Codex, and the `mif-mcp` server for any Model Context Protocol (MCP) client.
The plugin path is being replaced by the `mif-mcp` path. Today the plugin is
still needed for four skills the server does not serve (`audit-docs`,
`mif-provenance`, `mif-to-pdf` and `svg-charts`) and for the guard and
provenance hooks. This tutorial takes the plugin path, in Claude Code, because
it ends at the guard. For the other, follow
[Get the skills through mif-mcp](../../how-to/get-the-skills-through-mif-mcp/).

By the end of this tutorial you will have installed the **mif-docs** plugin,
authored your first Modeled Information Format (MIF) document, and watched the plugin's own validator accept
it and its fail-closed guard let it through. No prior MIF knowledge is assumed —
you learn by doing, and you finish with one document that demonstrably passes.

## Prerequisites

- Claude Code installed, with the `claude` command on your `PATH`. The plugin
  also installs in GitHub Copilot CLI and Codex (the commands are under Step
  1), but Step 4 of this tutorial needs Claude Code: the guard is a hook
  documented for Claude Code only.
- Node.js 20+ installed (`node --version` prints a version) — the validator runs
  on Node.

## Step 1 — Install the plugin from the org marketplace

Add the marketplace, then install the plugin:

```bash
claude plugin marketplace add modeled-information-format/claude-code-plugins
claude plugin install mif-docs@modeled-information-format
```

The same marketplace serves two other tools. In GitHub Copilot CLI:

```bash
copilot plugin marketplace add modeled-information-format/claude-code-plugins
copilot plugin install mif-docs@modeled-information-format
```

In Codex:

```bash
codex plugin marketplace add modeled-information-format/claude-code-plugins
codex plugin add mif-docs@modeled-information-format
```

You now have **mif-docs** available, which ships 38 genre skills, eight
substrate skills, and the `doc-set-planner`: 47 in all. In Claude Code the install also
registers the PostToolUse guard you will meet in Step 4.

## Step 2 — Author your first MIF document

Create a file `my-first-howto.md` with this content. It is a tiny, real how-to —
a genre document with the MIF frontmatter floor on top:

```markdown
---
id: 2b053e96-5148-5691-a726-e0a8b01d54c0
type: procedural
created: 2026-06-30T10:00:00Z
---

# How to Clear the Build Cache

Remove stale build artifacts so the next build starts clean.

## Step 1 — Delete the cache directory

Run `rm -rf ./.cache` from the project root. The directory is recreated on the
next build.
```

The three frontmatter fields — `id`, `type`, and `created` — are the MIF Level 1
floor. `type: procedural` is the conceptType every how-to and tutorial carries.

## Step 3 — Validate it and watch mif-validate pass

Run the plugin's deterministic validator against your file:

```bash
node scripts/mif-validate.mjs my-first-howto.md --level 1
```

You should see a final line reading `RESULT: VALID at MIF L1`, noting that the
document is schema-conformant and its round-trip is lossless. There is no
language model in that verdict — it is the canonical schema plus a lossless
markdown↔JSON-LD round-trip. Identical input yields an identical answer every time.

## Step 4 — See the guard accept it

The plugin registers a PostToolUse hook that re-validates any genre document the
moment it is written or edited. A document that fails `mif-validate --level 1`
makes the guard exit 2 and **blocks** the write. Because the document you just
authored is conformant, the guard lets it through silently — no error, the file
is saved. That silence is the success signal: the gate ran and accepted your work.

## Conclusion

You installed mif-docs, authored a conformant MIF how-to, saw the deterministic
validator pass it, and confirmed the fail-closed guard accepts it. To turn this
into a repeatable workflow — validating any document and converting it to
JSON-LD — follow the how-to guide. To look up every genre, recipe, and script,
consult the catalog reference. To understand *why* each document is both a human
artifact and a machine unit, read the explanation. And when you want semantic
search over the documents you produce — "which doc covers X?", cross-link
candidates — install the mif-rs tools and meet the `mif-corpus`
skill. When you want to know that a document's `provenance` block reflects
what actually happened rather than what the model claims, see [Witness your
documents' provenance](../../how-to/witness-document-provenance/). Each next step
is recorded as a typed `relates-to` edge in this tutorial's `relationships[]`.
