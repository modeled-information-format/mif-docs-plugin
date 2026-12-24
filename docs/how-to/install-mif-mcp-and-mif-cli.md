---
id: e5405fda-1bbc-52a0-b0e5-598397048d63
type: procedural
created: '2026-07-05T12:00:00Z'
modified: '2026-12-23T00:00:00.000Z'
namespace: how-to/tooling
title: How to Install mif-mcp and mif-cli
tags:
  - how-to
  - mif-docs
  - mcp
  - mif-cli
  - mif-rs
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-07-05T00:00:00Z'
  recordedAt: '2026-07-09T00:00:00Z'
  ttl: P1Y
relationships:
  - type: relates-to
    target: urn:mif:13ddfe21-b287-5589-82d9-d9eb8f954f8a
  - type: relates-to
    target: urn:mif:ab686156-bb99-5f84-8b9b-80f14eecca93
  - type: relates-to
    target: urn:mif:a566b5e9-3243-57da-b8bb-83bad1993f75
  - type: relates-to
    target: urn:mif:d0a5927e-bee7-5329-968b-3f52e09415ef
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
    title: 'modeled-information-format/mif-rs — the Rust implementation shipping the mif-mcp and mif-cli binaries this guide installs'
    url: https://github.com/modeled-information-format/mif-rs
  - '@type': Citation
    citationType: specification
    citationRole: background
    title: 'Model Context Protocol — the protocol mif-mcp speaks over stdio'
    url: https://modelcontextprotocol.io/
    accessed: '2026-07-05'
entity:
  name: Install mif-mcp and mif-cli
  entity_type: how-to-guide
extensions:
  x-diataxis-quadrant: how-to
---

# How to Install mif-mcp and mif-cli

Install the two binaries of the
[mif-rs](https://github.com/modeled-information-format/mif-rs) Rust
implementation and verify them before use.

- `mif-mcp` is a Model Context Protocol (MCP) server. It delivers the mif-docs
  skills over the MCP skills extension and has fourteen tools. To use it as
  your way of getting the skills, follow
  [Get the skills through mif-mcp](../get-the-skills-through-mif-mcp/) after
  this guide.
- `mif-cli` is the command line for the same engine (`validate`,
  `ontology resolve`, `ingest`, `search`, `find-similar`, `corpus-stats` and
  more). The `mif-corpus` skill uses it when no MCP server is connected.

Install either or both; the corpus how-to works with `mif-cli` alone.

## What depends on them

Nothing in the mif-docs plugin depends on either binary. The plugin's gates,
hooks and node scripts run on the Node engine, and neither
`hooks/mif-guard.mjs` nor CI calls `mif-mcp` or `mif-cli` (ADR-004 keeps the
Node engine authoritative). The plugin registers `mif-mcp` in its `.mcp.json`;
with the binary absent that server does not start, and the plugin works as
before. With `mif-mcp` 0.17.0 or later present, the server also serves 43 of
the plugin's skills.

What does need them: the semantic index and search of the `mif-corpus` skill,
and the skills themselves in an MCP client that has no plugin.

## Prerequisites

- One of: the `gh` CLI (to download and verify release binaries), or a Rust
  toolchain (to build from crates.io).

## Install from an attested release (recommended)

Download the binaries for your platform from the mif-rs releases and verify
their SLSA build provenance before trusting them:

```bash
gh release download --repo modeled-information-format/mif-rs \
  --pattern 'mif-mcp-*-macos-arm64' --pattern 'mif-cli-*-macos-arm64'

gh attestation verify mif-mcp-0.18.1-macos-arm64 \
  --repo modeled-information-format/mif-rs \
  --signer-workflow modeled-information-format/mif-rs/.github/workflows/release.yml
gh attestation verify mif-cli-0.18.1-macos-arm64 \
  --repo modeled-information-format/mif-rs \
  --signer-workflow modeled-information-format/mif-rs/.github/workflows/release.yml

install -m 0755 mif-mcp-0.18.1-macos-arm64 ~/.local/bin/mif-mcp
install -m 0755 mif-cli-0.18.1-macos-arm64 ~/.local/bin/mif-cli
```

Substitute your platform (`linux-amd64`, `linux-arm64`, `macos-amd64`,
`macos-arm64`, `windows-amd64.exe`) and the current release version. The
skills are served from `mif-mcp` 0.17.0 on.

The verify step is fail-closed and pins the signer: the attestation must have
been produced by the mif-rs release workflow itself, not merely by some
workflow in the repository. If verification fails for an artifact, do not
install it.

## Install with cargo

```bash
cargo install mif-cli mif-mcp
```

Either route places the binaries on your `PATH`. An MCP client launches
`mif-mcp` over stdio by that command name, as the plugin's `.mcp.json` entry
does, and the `mif-corpus` skill invokes `mif-cli` the same way.

## Confirm the tools work

For `mif-cli`, run it directly:

```bash
mif-cli --version
mif-cli corpus-stats
```

In a directory where nothing was ingested yet, `corpus-stats` reports a
problem that says so: the tool works, and the first `ingest` creates the
store. If it reports `earlier-store-unused` instead, the directory has a
`.mif/vectors.db` from a release before 0.16.0; add
`--db-path .mif/vectors.db` to use it.

For `mif-mcp`, print its version, then restart your MCP client so it starts
the server again:

```bash
mif-mcp --version
```

In Claude Code with the plugin installed, that means restarting the session,
so the plugin's `.mcp.json` registration reconnects. Then ask the client to
list the server's tools: the fourteen `mif-mcp` tools appear when the binary
resolves. Failures from either tool render as RFC 9457
`application/problem+json` envelopes with `suggested_fix` hints.

From a checkout of the plugin you can also run its advisory check, which
reports the same PATH resolution, flags a version behind the latest mif-rs
release, and says when the `mif-mcp` it finds is older than 0.17.0 and so
cannot serve skills, without restarting anything:

```bash
npm run doctor
```

This never fails: it is a report, not a gate, since no gate depends on either
binary (ADR-004).

## Result

The two binaries are installed and verified. To get the skills from `mif-mcp`
in an MCP client, continue with
[Get the skills through mif-mcp](../get-the-skills-through-mif-mcp/). To put
the semantic index to work over a documentation set, see the
ingest-and-search how-to and the corpus-layer reference linked in this guide's
`relationships[]`.
