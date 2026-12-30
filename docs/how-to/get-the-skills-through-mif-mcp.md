---
id: 30814e4e-6e65-5eac-b457-7c9d0931dad0
type: procedural
created: '2026-12-23T00:00:00Z'
modified: '2026-12-23T00:00:00.000Z'
namespace: how-to/tooling
title: How to Get the Skills Through mif-mcp
tags:
  - how-to
  - mif-docs
  - mcp
  - skills
  - mif-rs
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-12-23T00:00:00Z'
  recordedAt: '2026-12-23T00:00:00Z'
  ttl: P1Y
relationships:
  - type: relates-to
    target: urn:mif:e5405fda-1bbc-52a0-b0e5-598397048d63
  - type: relates-to
    target: urn:mif:13ddfe21-b287-5589-82d9-d9eb8f954f8a
  - type: relates-to
    target: urn:mif:d8972202-0b4d-52ea-89d7-90abe228e820
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.0.0
  uri: https://mif-spec.dev/ontologies/mif-docs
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
    - '@id': https://github.com/modeled-information-format/mif-rs
      '@type': prov:Entity
citations:
  - '@type': Citation
    citationType: repository
    citationRole: source
    title: 'modeled-information-format/mif-rs, crates/mif-mcp/README.md — the tools, the skills the server delivers, the project folder and the arguments this guide states'
    url: https://github.com/modeled-information-format/mif-rs/blob/main/crates/mif-mcp/README.md
    accessed: '2026-12-23'
  - '@type': Citation
    citationType: repository
    citationRole: source
    title: 'modeled-information-format/mif-rs, CHANGELOG.md — release 0.17.0, in which mif-mcp first served the mif-docs skills'
    url: https://github.com/modeled-information-format/mif-rs/blob/main/CHANGELOG.md
    accessed: '2026-12-23'
  - '@type': Citation
    citationType: repository
    citationRole: source
    title: 'modeled-information-format/claude-code-plugins, docs/reference/registered-plugins.md and plugins/mif-mcp/README.md — the marketplace mif-mcp plugin, its install command, and the rule to install one of the two plugins'
    url: https://github.com/modeled-information-format/claude-code-plugins/blob/main/docs/reference/registered-plugins.md
    accessed: '2026-12-23'
  - '@type': Citation
    citationType: specification
    citationRole: background
    title: 'Model Context Protocol — the protocol mif-mcp speaks over stdio'
    url: https://modelcontextprotocol.io/
    accessed: '2026-12-23'
entity:
  name: Get the Skills Through mif-mcp
  entity_type: how-to-guide
extensions:
  x-diataxis-quadrant: how-to
---

# How to Get the Skills Through mif-mcp

Use the mif-docs skills in a Model Context Protocol (MCP) client by connecting
the `mif-mcp` server. The server delivers the skills over the MCP skills
extension (`io.modelcontextprotocol/skills`), so the client needs no plugin.
This is one of the two ways to get the skills. The other is the plugin, which
installs in Claude Code, GitHub Copilot CLI and Codex; the getting-started
tutorial has the commands. The plugin path is being replaced by this one.
Today the plugin is still needed for the four skills listed under
[What the server does not carry](#what-the-server-does-not-carry) and for the
guard and provenance hooks.

## Prerequisites

- An MCP client that supports the skills extension. A client without it still
  gets the server's tools, and sees no skills.
- `mif-mcp` 0.17.0 or later on your `PATH`. See
  [Install mif-mcp and mif-cli](../install-mif-mcp-and-mif-cli/).

## Step 1 — Register the server with your client

There are two ways to register it.

**From the org marketplace.** The marketplace has a `mif-mcp` plugin that
registers the server and ships no skills of its own. In Claude Code:

```bash
claude plugin marketplace add modeled-information-format/claude-code-plugins
claude plugin install mif-mcp@modeled-information-format
```

The marketplace's catalogs list `mif-mcp` for GitHub Copilot CLI and Codex as
well. Install this plugin or the mif-docs plugin, not both: each registers the
same server. The mif-docs plugin on its own already starts `mif-mcp` when the
binary is on `PATH`, and the server then serves its 43 skills beside the
plugin's own files.

**By hand, in any other MCP client.** `mif-mcp` speaks MCP over stdio. Give
your client the command `mif-mcp`. A
client that reads the `mcpServers` JSON form takes this entry:

```json
{"mcpServers": {"mif-mcp": {"command": "mif-mcp", "args": ["--project", "/path/to/project"]}}}
```

`--project` names the folder the server works on. A relative path given to a
tool resolves against it, and a tool that writes a file or ingests refuses a
path outside it. Leave it out when the client starts the server in your
project's folder, as Claude Code does. You may set `MIF_PROJECT_DIR` in place
of the argument.

## Step 2 — Confirm the skills and the tools

Restart the client, or have it reconnect its servers. Then check two things in
the client's own view of the server:

- **Skills.** The server lists 43 skills, one per document genre plus the
  shared helpers such as `mif-frontmatter`, `mif-validate` and
  `doc-set-planner`. Its server description names the mif-docs release they
  were taken from.
- **Tools.** The server lists fourteen tools, among them
  `validate_mif_document`, `emit_jsonld_document` and `check_document_set`.

If the client shows the tools and no skills, it does not support the skills
extension.

## Step 3 — Write a document with a skill

Ask for a document by its genre, as you would with the plugin: a how-to, a
decision record, a runbook. The client reads the skill from the server
(`skills/get`, then each file at `skill://<name>/...`) and follows it. Each
skill carries its templates and the reference pages it links to.

## Step 4 — Validate what was written

Call `validate_mif_document` on the new file. Do this every time. The plugin's
fail-closed guard is a hook of the plugin, and the server has no part in it, so
nothing checks a document written from a served skill unless you call the
tool. A failed check answers with an RFC 9457 problem that names the field at
fault.

To convert the document, use `emit_jsonld_document` and
`emit_markdown_document`. To check that a set of documents links only to its
own members, use `check_document_set`.

## What the server does not carry

Four of the suite's 48 skills are not served, because they run the plugin's
node scripts: `audit-docs`, `mif-provenance`, `mif-to-pdf` and `svg-charts`.
Install the plugin to use them. The server holds the skills of one mif-docs release, so a
skill that is newer than that release is missing too.

To serve your own copy of the skills in place of the embedded ones, start the
server with `--skills-dir DIR`. `--no-skills` serves none.

## Result

Your client has the mif-docs skills and the fourteen `mif-mcp` tools, and you
have a document that `validate_mif_document` accepts. For the full list of
skills, see the skill catalog linked in this guide's `relationships[]`.
