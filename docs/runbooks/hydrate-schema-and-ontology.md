---
id: bc3f1a0a-10d8-59ee-830b-0279b1ed897d
type: procedural
created: '2026-06-30T10:00:00Z'
modified: '2026-12-30T00:00:00.000Z'
namespace: runbook/mif-docs-hydration
title: 'mif-docs: Hydrate Schema & Ontology Caches'
tags:
  - runbook
  - schema
  - ontology
  - hydration
  - mif-docs
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.0.0
  uri: https://mif-spec.dev/ontologies/mif-docs
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-06-30T00:00:00Z'
  recordedAt: '2026-06-30T10:00:00Z'
  ttl: P6M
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
    - '@id': urn:mif:13632ae1-eacd-5103-ab53-859403025359
      '@type': prov:Entity
    - '@id': https://mif-spec.dev/schema/
      '@type': prov:Entity
citations:
  - '@type': Citation
    citationType: specification
    citationRole: source
    title: 'MIF canonical JSON Schema — the schema this runbook hydrates into the local cache'
    url: https://mif-spec.dev/schema/
    accessed: '2026-06-30'
  - '@type': Citation
    citationType: repository
    citationRole: source
    title: 'modeled-information-format/ontologies — the sibling repo the ontology cache is hydrated from'
    url: https://github.com/modeled-information-format/ontologies
relationships:
  - type: relates-to
    target: urn:mif:13632ae1-eacd-5103-ab53-859403025359
entity:
  name: mif-docs Hydrate Schema and Ontology Caches
  entity_type: runbook
extensions:
  x-runbook-type: tactical
  x-related-adr: 13632ae1-eacd-5103-ab53-859403025359
---

# mif-docs: Hydrate Schema & Ontology Caches

## 1. Overview

This runbook refreshes the two cached inputs the **mif-docs** plugin validates
against: the canonical **MIF JSON Schema** (pulled from `mif-spec.dev/schema`)
and the **mif-docs ontology** (pulled from a pinned commit of the
`modeled-information-format/ontologies` repo). Both are *caches, never the
authority* — the plugin hydrates them, records the resolved version, and
keeps using the last hydrated copy when offline.

It covers a routine re-hydrate and the validation that proves it took. It does
**not** re-litigate *why* the ontology lives in a separate repo — that is the
decision record `adr-0002-ontologies-separate-repo`. Use this when the schema or
ontology has moved and your local cache is behind.

## 2. Prerequisites & Access

Confirm these before you start.

- Local checkout of the `mif-docs-plugin` repo with `npm ci` already run.
- Network reachability to `https://mif-spec.dev/schema` (for the schema) — see
  section 6 for offline behaviour.
- Network reachability to `https://raw.githubusercontent.com` (for the ontology).
  Without it, a checkout of `modeled-information-format/ontologies` at
  `../ontologies`, relative to the plugin repo, serves if it holds the same bytes.

## 3. When to re-hydrate

Re-hydrate when any of these holds — otherwise the cache is fine and you should
not churn it:

- A **schema version bump** on `mif-spec.dev/schema` (the canonical schema moved
  to a new version).
- The **ontology pin** in `ontologies/pin.json` moved. A change in the
  `ontologies` repo alone changes nothing here.
- `validate-ontology` says that the cached ontology **is not the pinned one**.
- `mif-validate` emits a **schema-resolution warning** (it fell back to a stale
  or missing cache).
- You are about to **cut a release** — its gates have to check against
  fresh copies, not a stale cache (see the release runbook).

## 4. Hydrate the schema

Fetch the pinned MIF release's schema into the local cache and record the
resolved version. The pin is `MIF_SPEC_VERSION` in `scripts/hydrate-schema.mjs`;
a new MIF release changes nothing here until that constant moves. `npm run
hydrate-schema -- latest` fetches the newest release instead.

```bash
npm run hydrate-schema
```

Expected result: the schema is written under `schema/.cache/<version>/` and the
resolved version is recorded in `schema/VENDOR.lock`. Confirm the lock advanced:

```bash
git diff -- schema/VENDOR.lock
```

A changed `VENDOR.lock` (new `resolvedVersion`) confirms the hydrate took. If
`VENDOR.lock` is unchanged, the cache already held the pinned release — that is
fine; a newer MIF release does not show up here until the pin moves.

## 5. Hydrate the ontology

Pull the pinned mif-docs ontology into the local ontology cache. The pin is
`commit` and `sha256` in `ontologies/pin.json`; a change in the `ontologies`
repo changes nothing here until both move. The head of
`scripts/hydrate-ontology.mjs` says how to move them.

```bash
npm run hydrate-ontology
```

Expected result: `hydrated the mif-docs ontology from` and the pinned address. If
the command says that the bytes do not match the pinned sha256, nothing was
cached: `commit` and `sha256` do not belong together, or the sibling checkout is
at another commit.

## 6. Offline behaviour (read vs release)

Hydration is **fail-safe for reads**: if `mif-spec.dev/schema` is unreachable,
`hydrate-schema` (and any validation that triggers it) falls back to the **last
hydrated copy** and emits a warning rather than failing. You can keep validating
docs offline against the cached schema.

This is *only* safe for read/validate. **Before a release, you must re-hydrate
online**. The artifact holds neither cache, so what counts is that the gates ran
against current copies: on a stale fallback they may pass for the wrong version. If you see the fallback
warning during release prep, stop and restore network before continuing.

This fallback works because a failed `hydrate-schema` never rewrites
`schema/VENDOR.lock` — it stays pointed at whatever version was last
successfully hydrated, whose cache is still on disk. `mif-validate` reads
whatever `VENDOR.lock` already points to and never refreshes a cache that is
present.

A plugin instance that has **never** been hydrated (a fresh install) has no
last-known-good copy to fall back to. There, `mif-validate` runs
`hydrate-schema` itself, once, and says so on stderr. The download is checked
against the sha256 digests `VENDOR.lock` pins for its version, and a file
that does not match is refused and not cached. If that fetch fails (no
network, or a digest mismatch), or `MIF_DOCS_NO_AUTO_HYDRATE=1` forbids it,
`mif-validate` reports a distinct error (exit `3`) with the reason, rather
than a schema-resolution warning.

## 7. Verification

Prove the refreshed ontology is internally consistent and the caches resolve.

```bash
npm run validate-ontology
```

Expected result: `validate-ontology` exits 0 — the ontology fits its schema, and
every entity type and relationship that a template or a page names resolves. As an end-to-end check, run `mif-validate` on any
shipped exemplar and confirm there is **no** schema-resolution warning:

```bash
node scripts/mif-validate.mjs skills/sre-runbook/templates/good.md --level 3
```

Expected result: `RESULT: VALID` with `schema: <new-version>` and no fallback
warning, confirming docs now validate against the freshly hydrated schema.

## 8. Detection & symptoms

- **Stale `VENDOR.lock`.** `git diff schema/VENDOR.lock` shows no change after a
  known upstream bump → the hydrate did not reach the new version. Check network
  to `mif-spec.dev/schema`; you are likely on the offline fallback (section 6).
- **Schema-resolution warning from `mif-validate`.** The cache is missing or
  behind → run section 4, then re-verify (section 7).
- **Validation drift** — a doc that passed yesterday now fails (or vice versa)
  with no edit to the doc → the resolved schema/ontology version changed under
  you. Re-hydrate both caches, re-run `validate-ontology`, and re-validate the
  affected docs so the verdict is reproducible against a known version.
- **`hydrate-ontology` cannot find the source** → the network does not reach
  GitHub, and there is no `../ontologies` checkout; restore either and re-run.
- **`validate-ontology` names a type that is not defined** → the document names a
  type that the pinned ontology does not have. Correct the document, or add the
  type in the `ontologies` repo and then move the pin.

<!--
MIF Level 3 (highest this genre supports). The frontmatter lets a machine
consumer act on this runbook without parsing the prose:

- `temporal.validFrom` + `ttl: P6M` — answer "is this runbook still fresh?" A CI
  freshness gate flags it for review six months out, so the hydration steps are
  re-checked against the live scripts before they drift.
- `ontology` (`runbook` v1.0.0) — type the document as an operational runbook so
  tooling applies the right schema and expectations.
- `provenance` (`sourceType: user_explicit`, `trustLevel: verified`) — a verified,
  human-authored procedure outranks an inferred draft.
- `relationships[]` — without reading the body, a dependency walker sees this
  runbook `relates-to` the decision that put the ontology in its own repo
  (`adr-0002-ontologies-separate-repo`), the architectural fact that makes
  hydration necessary in the first place.

The document still reads as a human runbook and projects losslessly to JSON-LD
and back.
-->
