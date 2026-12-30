<p align="center">
  <img src=".github/social-preview.png" width="860"
       alt="mif-docs Documentation Suite, built on MIF: one skill per document genre, every
            doc read by both a person and a parser. The chevron-M mark and wordmark on a dark
            field; three pillars (nineteen document genres; one artifact, two readers; proven
            conformant) beside a Diataxis quadrant of four genre cards — tutorial, how-to,
            reference, explanation — each a machine-cyan typed structure carrying a human-amber
            meaning dot, all resting on a single machine-cyan MIF L1-to-L3 floor.">
</p>

# mif-docs

[![CI](https://github.com/modeled-information-format/mif-docs-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/modeled-information-format/mif-docs-plugin/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-mif--docs-5c4a32.svg)](https://modeled-information-format.github.io/mif-docs-plugin/)

mif-docs is a **documentation skill suite**. It ships **one skill per concrete
document genre**, each adopting the primary industry pattern for its genre over a
**Modeled Information Format (MIF) Level-1 floor that climbs to L2/L3 when the
drafting context supplies the detail**.

Every document the suite produces is *both* a human-readable artifact in its
native genre *and* a MIF-conformant unit: structured frontmatter that projects to
the canonical JSON-LD and validates fail-closed against
`https://mif-spec.dev/schema/`.

## Get the skills

The skills are delivered two ways.

| Delivery path | Works in | What you get |
| --- | --- | --- |
| [The plugin](#as-a-plugin) | Claude Code, GitHub Copilot CLI and Codex | All 48 skills and the node scripts. The fail-closed guard and provenance capture are hooks, documented for Claude Code |
| [The `mif-mcp` server](#through-the-mif-mcp-server) | Any Model Context Protocol (MCP) client that supports the MCP skills extension | 43 skills and the server's fourteen tools |

The plugin path is being replaced by the `mif-mcp` path. The org marketplace
lists the mif-docs plugin as legacy: it is being replaced by the `mif-mcp`
plugin, which delivers these skills from the `mif-mcp` server, and it stays
listed until that plugin covers what it does. Today the plugin is still needed
for four skills the server does not serve (`audit-docs`, `mif-provenance`,
`mif-to-pdf` and `svg-charts`) and for the guard and provenance hooks. Both
paths are documented here.

The two overlap. The mif-docs plugin registers the `mif-mcp` server itself, so
with the plugin installed and `mif-mcp` 0.17.0 or later on `PATH`, the server
also serves 43 of the same skills. The marketplace's `mif-mcp` plugin
registers the same server: install one of the two plugins, not both.

### As a plugin

The `modeled-information-format` plugin marketplace lists mif-docs for three
tools. Add the marketplace, then install the plugin.

Claude Code:

```bash
claude plugin marketplace add modeled-information-format/claude-code-plugins
claude plugin install mif-docs@modeled-information-format
```

GitHub Copilot CLI:

```bash
copilot plugin marketplace add modeled-information-format/claude-code-plugins
copilot plugin install mif-docs@modeled-information-format
```

Codex:

```bash
codex plugin marketplace add modeled-information-format/claude-code-plugins
codex plugin add mif-docs@modeled-information-format
```

Each install makes the skills available. The plugin's hooks are another
matter: the fail-closed guard and provenance capture are registered in
`hooks/hooks.json` against Claude Code's hook events, and are documented for
Claude Code only. In GitHub Copilot CLI or Codex, do not count on the guard:
run `mif-validate` on each document yourself.

The rest of this section describes the install in Claude Code. Nothing else
needs running there: Claude Code installs the plugin's npm packages
with it. The canonical MIF schema is fetched, not shipped: the first time
`mif-validate` or the fail-closed guard hook runs, it downloads the pinned
schema from `mif-spec.dev` and checks every file against the sha256 recorded
in `schema/VENDOR.lock` before caching it. That first use needs network
access. On a machine without it, set `MIF_DOCS_NO_AUTO_HYDRATE=1` to stop the
attempt and run `npm run hydrate-schema` in the installed copy when online
(`claude plugin list --json` shows its path).

Releases before v0.10.3 do not fetch the schema themselves; run
`npm run hydrate-schema` in the installed copy once. On v0.10.1 and earlier
the packages are not installed either (that release's `package.json` set npm
`overrides`, which Claude Code does not apply); run `npm ci` there first.

### Through the mif-mcp server

[`mif-mcp`](https://github.com/modeled-information-format/mif-rs/tree/main/crates/mif-mcp)
is the MCP server of the [mif-rs](https://github.com/modeled-information-format/mif-rs)
project. Since version 0.17.0 it delivers the mif-docs skills over the MCP
skills extension (`io.modelcontextprotocol/skills`), so a client needs no
plugin to use them. Install the binary:

```bash
cargo install mif-mcp
```

Then register the server with your client, in one of two ways.

From the marketplace, with the `mif-mcp` plugin. It registers the server and
ships no skills of its own. In Claude Code:

```bash
claude plugin marketplace add modeled-information-format/claude-code-plugins
claude plugin install mif-mcp@modeled-information-format
```

The marketplace's catalogs list `mif-mcp` for GitHub Copilot CLI and Codex as
well; the command forms are those under [As a plugin](#as-a-plugin), with
`mif-mcp` in place of `mif-docs`. Do not install it beside the mif-docs
plugin: each registers the same server, so both together start it twice.

By hand, in any other MCP client. One that reads the `mcpServers` JSON form
takes this entry:

```json
{"mcpServers": {"mif-mcp": {"command": "mif-mcp", "args": ["--project", "/path/to/project"]}}}
```

[Get the skills through mif-mcp](docs/how-to/get-the-skills-through-mif-mcp.md)
has the steps and what the server does not carry.
[Install mif-mcp and mif-cli](docs/how-to/install-mif-mcp-and-mif-cli.md) has
the attested release binaries and how to verify them.

### Update

A command-line install of the plugin follows the marketplace's pinned release.
In Claude Code:

```bash
claude plugin marketplace update modeled-information-format
claude plugin update mif-docs@modeled-information-format
```

In the Claude desktop and web apps, a plugin added from a claude.ai account
marketplace is copied to each machine by the account's own sync. It moves to
a new release when that marketplace is refreshed in the app's plugin settings,
not when the commands above are run.

The `mif-mcp` server embeds the skills of one mif-docs release, which it names
in its server description. It moves to a newer one when you install a newer
`mif-mcp`.

The plugin release is attested with SLSA build provenance — verify the artifact before
trusting it:

```bash
gh attestation verify mif-docs-plugin-v0.1.0.tar.gz \
  --repo modeled-information-format/mif-docs-plugin \
  --signer-workflow modeled-information-format/mif-docs-plugin/.github/workflows/release.yml
```

## What's inside

| Layer | Skills |
| --- | --- |
| **Genre skills** | `diataxis-tutorial`, `diataxis-how-to`, `diataxis-reference`, `diataxis-explanation`, `arc42-arch-doc`, `c4-model-diagram`, `google-design-doc`, `engineering`, `adr`, `rust-rfc`, `python-pep`, `changelog`, `sre-runbook`, `playbook`, `business-process`, `prd`, `feature-spec`, `ai-architecture-doc`, `kiro-requirements`, `kiro-design`, `kiro-tasks`, `academic`, `systematic-review`, `computing-paper`, `humanities-mla`, `humanities-chicago`, `clinical-submission`, `nist-sp`, `regulatory-disclosure`, `compliance-audit`, `security-pentest`, `legal-memo`, `market-research-report`, `business-plan`, `sustainability-report`, `trend-analysis`, `competitive-quadrant`, `briefing`, `exec-summary` |
| **Shared substrate** | `mif-frontmatter` (L1–L3 authoring), `ears-acceptance-criteria`, `mif-validate` (deterministic canonical-schema gate), `mif-corpus` (semantic index over MIF docs via the mif-rs tools), `mif-provenance` (witnessed, hook-observed provenance stamping and verification), `svg-charts` (standalone SVG chart files for cases beyond Mermaid's range), `mif-to-pdf` (converts a MIF JSON-LD document to PDF, embedding every frontmatter field as PDF metadata), `audit-docs` (audits a set of MIF documents: script checks first, then bounded cross-document and per-file review) |
| **Orchestration** | `doc-set-planner` (engine) + the `diataxis` / `ai-spec` / `kiro` / `architecture` recipes |

## Documentation

The suite documents itself with its own genre skills — every doc below is a
MIF-conformant artifact validated by `mif-validate` (ADRs by the structured-madr
Action), organized in the Diataxis quadrants:

- **Tutorial** — [Getting started](docs/tutorials/getting-started.md)
- **How-to** — [Validate and author a document](docs/how-to/validate-and-author-a-document.md) ·
  [Get the skills through mif-mcp](docs/how-to/get-the-skills-through-mif-mcp.md) ·
  [Install mif-mcp and mif-cli](docs/how-to/install-mif-mcp-and-mif-cli.md) ·
  [Ingest and search a doc corpus](docs/how-to/ingest-and-search-a-doc-corpus.md) ·
  [Witness your documents' provenance](docs/how-to/witness-document-provenance.md)
- **Reference** — [Genre & CLI catalog](docs/reference/genre-and-cli-catalog.md)
- **Explanation** — [One artifact, two readers](docs/explanation/one-artifact-two-readers.md) ·
  [Understanding witnessed provenance](docs/explanation/witnessed-provenance.md) ·
  [The documentation taxonomy](docs/explanation/documentation-taxonomy.md)
- **Architecture** — [arc42](docs/architecture/arc42.md) · [C4 model](docs/architecture/c4.md)
- **Decisions** — [Architecture Decision Records](docs/adr/)
- **Runbooks** — [Cut an attested release](docs/runbooks/cut-an-attested-release.md) ·
  [Hydrate schema & ontology](docs/runbooks/hydrate-schema-and-ontology.md)
- **[Changelog](CHANGELOG.md)**

## MIF conformance

`mif-validate` is deterministic: it parses a document's YAML frontmatter, projects
it to the MIF JSON-LD object, and validates with `ajv` (+ `ajv-formats`) against
the **canonical** schema at `mif-spec.dev` — no LLM judgment in the conformance
path. Level floors (`--level 1|2|3`) layer an original required-field overlay over
the canonical core. Identical input + identical resolved schema → identical
verdict.

The bundled schema is a refreshable **cache**, never the authority: it
auto-hydrates from `mif-spec.dev/schema` and records the resolved version in
`schema/VENDOR.lock`. Offline, it falls back to the last hydrated copy and warns.

### Fail-closed guard (the conformance is enforced, not trusted)

The plugin promises MIF output, so it enforces it. `hooks/hooks.json` registers a
`PostToolUse` hook (`hooks/mif-guard.mjs`) on `Write`, `Edit`, and `MultiEdit`.
When a genre document is written, the guard runs `mif-validate --level 1` on it
and, if it is not conformant, **exits 2 to block** and feeds the failure back so
the document must be fixed before work continues. There is no fail-open path: a
genre doc that cannot be proven conformant is blocked.

A file is guarded only when it is markdown whose frontmatter carries a
document-genre signal (a MIF `type`/`ontology`/`entity_type` block, or the legacy
`diataxis_type` marker). Plain markdown with no genre frontmatter is left alone,
and `type: adr` documents are skipped here because the `adr` genre is
structured-MADR and validated by the structured-madr action, not `mif-validate`.
The guard's behaviour is proven both ways (passes a conformant doc, blocks a
non-MIF one) by `npm run test:hook`, which CI runs on every push.

## The mif-mcp server

`mif-mcp` serves two things over stdio: the mif-docs skills, and fourteen
tools.

- **Skills.** 43 skills, embedded from one mif-docs release and served over the
  MCP skills extension. Four of the suite's 48 skills are not served, because they
  run this repository's node scripts: `audit-docs`, `mif-provenance`,
  `mif-to-pdf` and `svg-charts`. Install the plugin to use those. A skill that is newer
  than the embedded release, such as `business-process`, follows with a later `mif-mcp`.
- **Tools.** Validation, conversion between Markdown and JSON-LD, ontology
  resolution, a local semantic index with search, and whole-directory jobs:
  `validate_mif_document`, `resolve_ontology_reference`,
  `ingest_mif_document`, `search_documents`, `get_passage`,
  `remove_document`, `find_similar_documents`, `corpus_stats`,
  `roundtrip_mif_document`, `emit_jsonld_document`, `emit_markdown_document`,
  `validate_mif_corpus`, `ingest_mif_corpus` and `check_document_set`. A
  failed call answers with an RFC 9457 problem+json envelope.

The two paths differ in one way that matters. The plugin's guard is a hook,
documented for Claude Code. Nothing checks a document written from a skill the
server delivered: call `validate_mif_document` on it.

The mif-docs plugin also registers `mif-mcp` in `.mcp.json`. A plugin user
with `mif-mcp` 0.17.0 or later on `PATH` therefore has the fourteen tools, and
is served 43 of the plugin's skills a second time by the server. Without the
binary the plugin
loses nothing: every gate, hook and skill in this repository runs on the Node
engine alone, and `hooks/mif-guard.mjs` and CI never depend on `mif-mcp`.
[Install mif-mcp and mif-cli](docs/how-to/install-mif-mcp-and-mif-cli.md) shows
the attested release binaries and how to verify them.

## Quickstart

```bash
npm ci
npm run hydrate-schema          # fetch canonical MIF schema -> schema/.cache
npm run mif-validate -- path/to/doc.md --level 1
npm run validate-plugin         # structural check: plugin/marketplace/.mcp manifests, every SKILL.md and its evals, every command and agent frontmatter
npm run lint:md                 # markdownlint-cli2
npm run sync-skill-references   # after editing a docs/ page that skills copy into their references/ folder
```

## License

MIT.
