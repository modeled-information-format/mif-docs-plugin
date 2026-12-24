---
id: bcb731a5-1b66-5990-af7a-f68629fe3be1
type: procedural
created: '2026-06-30T10:00:00Z'
modified: '2026-12-24T13:45:00.000Z'
namespace: runbook/mif-docs-release
title: 'mif-docs: Cut an Attested Release'
tags:
  - runbook
  - release
  - slsa
  - attestation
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
  trustLevel: user_stated
  agent: claude-code/claude-sonnet-5
  wasAttributedTo:
    '@id': https://github.com/modeled-information-format
    '@type': prov:Agent
  wasGeneratedBy:
    '@id': urn:mif:activity:claude-code-session:4e347ba7-847b-4614-985d-a4daba31a6e4
    '@type': prov:Activity
  wasDerivedFrom:
    - '@id': urn:mif:a955b16b-f8bc-5676-abce-5c0ae60d9f10
      '@type': prov:Entity
    - '@id': urn:mif:source:release.yml
      '@type': prov:Entity
  agentVersion: 2.1.220
citations:
  - '@type': Citation
    citationType: tool
    citationRole: methodology
    title: 'gh attestation verify — fail-closed workstation verification of release provenance'
    url: https://cli.github.com/manual/gh_attestation_verify
  - '@type': Citation
    citationType: tool
    citationRole: source
    title: 'actions/attest-build-provenance — generates the SLSA build provenance this runbook verifies'
    url: https://github.com/actions/attest-build-provenance
  - '@type': Citation
    citationType: specification
    citationRole: background
    title: 'SLSA — Supply-chain Levels for Software Artifacts'
    url: https://slsa.dev/
    accessed: '2026-06-30'
relationships:
  - type: relates-to
    target: urn:mif:a955b16b-f8bc-5676-abce-5c0ae60d9f10
  - type: relates-to
    target: urn:mif:13ddfe21-b287-5589-82d9-d9eb8f954f8a
entity:
  name: mif-docs Cut an Attested Release
  entity_type: runbook
extensions:
  x-runbook-type: tactical
  x-related-adr: a955b16b-f8bc-5676-abce-5c0ae60d9f10
---

# mif-docs: Cut an Attested Release

## 1. Overview

This runbook is the tactical procedure for cutting an attested `v`-release of the
**mif-docs** plugin from the `modeled-information-format/mif-docs-plugin` repo. A
release is "attested" when `.github/workflows/release.yml` builds a reproducible
`git archive` tarball, generates SLSA build provenance, and **fail-closed
verifies** that provenance with `gh attestation verify --signer-workflow`
*before* uploading `mif-docs-plugin-<tag>.tar.gz`. It covers the full path from a
green `main` to a marketplace pin update.

It does **not** cover authoring docs or changing gates — for that, see the
attested-delivery decision record (`adr-0003-attested-delivery`) and the
validate/author how-to (`how-to-validate-and-author`). This runbook assumes the
gates are already wired and you simply need to ship.

## 2. Prerequisites & Access

Confirm these before you start; sorting out access mid-cut wastes a release
window.

- `gh` CLI authenticated as a **user account** (a PAT, not a bot) with write
  access to `modeled-information-format/mif-docs-plugin`. The human/PAT identity
  is load-bearing in section 5 — a bot-created release does not fire the
  `release: published` event that triggers the workflow.
- Push access to `main` (for the version bump) and permission to create releases.
- Local checkout of `mif-docs-plugin` on an up-to-date `main`.
- A workstation with `gh attestation verify` available (gh 2.40+).

## 3. Pre-flight: confirm CI is green and bump the version

1. **Confirm CI green on `main`.** Do not cut from a red tree.

   ```bash
   gh run list --repo modeled-information-format/mif-docs-plugin \
     --branch main --workflow ci.yml --limit 1
   ```

   Expected: the latest `ci.yml` run is `completed` / `success`
   (`pin-check` + `actionlint`, `validate`, `adr-smadr` all green). If it is
   failing, stop and fix CI first — an attested release of a broken tree is still
   broken.

2. **Bump the plugin version.** Edit `plugin.json` so `version` is the new
   release (e.g. `0.1.0` → `0.2.0`), commit on a branch, and merge to `main` the
   normal way. The tag you cut in section 5 must match this version.

   ```bash
   gh release list --repo modeled-information-format/mif-docs-plugin --limit 3
   ```

   Expected: the new version is **not** already an existing release tag. Re-using
   a tag will not re-attest a prior artifact — pick the next unused `vX.Y.Z`.

## 4. Dry-run the release workflow

Before cutting anything immutable, prove the pipeline is green end to end.
`workflow_dispatch` runs `release.yml` in **dry-run** mode — it builds, attests,
and verifies but does **not** upload.

```bash
gh workflow run release.yml --repo modeled-information-format/mif-docs-plugin --ref main
gh run watch --repo modeled-information-format/mif-docs-plugin \
  "$(gh run list --repo modeled-information-format/mif-docs-plugin \
      --workflow release.yml --limit 1 --json databaseId -q '.[0].databaseId')"
```

Expected result: the run reaches `success` with the **build → attest → verify**
steps all green. If `verify` fails here, the signer-workflow identity or the
attestation is wrong — fix it now, while nothing has been published. Do not
proceed to the real cut until the dry-run is clean.

## 5. Cut the release (this triggers the attested upload)

Create the GitHub Release at the target commit **as a user/PAT, not a bot**. The
`release: published` event is what triggers `release.yml` to run for real: gate →
reproducible tarball → SLSA attest → fail-closed verify → upload
`mif-docs-plugin-<tag>.tar.gz`.

```bash
# Replace v0.2.0 with your bumped version; --target pins the exact commit.
gh release create v0.2.0 \
  --repo modeled-information-format/mif-docs-plugin \
  --target main \
  --title "mif-docs v0.2.0" \
  --notes "Attested release. Artifact verified fail-closed before upload."
```

Expected result: the publish triggers a `release.yml` run on the `release`
event. Watch it to completion:

```bash
gh run watch --repo modeled-information-format/mif-docs-plugin \
  "$(gh run list --repo modeled-information-format/mif-docs-plugin \
      --workflow release.yml --event release --limit 1 \
      --json databaseId -q '.[0].databaseId')"
```

When it is green, the release has `mif-docs-plugin-v0.2.0.tar.gz` attached. The
same run also tags `mif-docs--v0.2.0` at this commit (read from `plugin.json`'s
`name`/`version`) — that is the tag shape Claude Code's dependency resolver
looks for when another plugin declares a semver range on `mif-docs` (e.g.
`"version": "^0.2.0"`), rather than the bare `v0.2.0` tag above.

## 6. Verify the artifact from a workstation

Independently verify the uploaded artifact's attestation — do not trust the run's
own green check alone.

```bash
gh release download v0.2.0 \
  --repo modeled-information-format/mif-docs-plugin \
  --pattern 'mif-docs-plugin-v0.2.0.tar.gz'

gh attestation verify mif-docs-plugin-v0.2.0.tar.gz \
  --repo modeled-information-format/mif-docs-plugin \
  --signer-workflow modeled-information-format/mif-docs-plugin/.github/workflows/release.yml
```

Also confirm the dependency-resolution alias tag landed:

```bash
git ls-remote --tags https://github.com/modeled-information-format/mif-docs-plugin.git \
  | grep 'refs/tags/mif-docs--v0.2.0'
```

Expected result for the alias-tag check: a line containing
`refs/tags/mif-docs--v0.2.0`. Empty output means the tagging step in
`release.yml` failed or didn't run — check the run's logs.

Expected result: `gh attestation verify` prints a success line confirming the
provenance was issued by the `release.yml` signer workflow for this repo. A
non-zero exit means the artifact is **not** trustworthy — go to section 8.

## 7. Marketplace registration — automatic, verify it actually landed

**This step is automated as of the six-app / `plugin-catalog-update-hub`
rollout — do not open the marketplace PR by hand.** `release.yml`'s
`notify-catalog-hub` job (needs `attest-release`, runs only on a real
`release` event, never on the section-4 dry-run) fires a `plugin-released`
`repository_dispatch` at `modeled-information-format/.github`, naming
`claude-code-plugins` as the marketplace to re-check. The central
`plugin-catalog-update-hub` workflow there re-pins `mif-docs`'s marketplace
entry to the new attested release (tag + commit sha, per the org's sha-pin
policy) and opens a zero-touch, pre-approved, auto-merge PR — the same PR
shape `git log --grep 're-pin mif-docs'` in `claude-code-plugins` shows for
every prior release.

Verify it actually happened rather than assuming the dispatch landed:

```bash
gh pr list --repo modeled-information-format/claude-code-plugins \
  --search "re-pin mif-docs in:title" --state all --limit 3 \
  --json number,title,state,autoMergeRequest
```

Expected result: a `chore(catalog): re-pin mif-docs to v0.2.0`-shaped PR,
either already `MERGED` (auto-merge cleared it) or `OPEN` with
`autoMergeRequest` non-`null` in the JSON output and its checks running. If
a check on that PR fails for a reason unrelated to the re-pin itself (e.g.
a pre-existing dependency vulnerability in that repo's own site), fix it
there — auto-merge will not clear a red required check on its own, and the
PR will sit stuck indefinitely without the failure being obviously
connected to this release. Also note that pushing a fix commit to the
auto-generated branch dismisses the hub's own pre-approval (standard
branch-protection behavior on new commits) — merge with `--admin` rather
than waiting for a fresh approval that has to come from a human anyway.

**Check the hub is enabled first.** GitHub disables a workflow in a repository
that has had no activity for 60 days, and releases of this plugin can be
further apart than that. A disabled hub accepts the dispatch and runs nothing,
so `notify-catalog-hub` still reports success and no PR ever appears (this
happened for v0.10.1, which was pinned by hand).

```bash
gh api repos/modeled-information-format/.github/actions/workflows \
  -q '.workflows[] | select(.path | test("plugin-catalog-update-hub")) | .state'
```

Expected result: `active`. If it prints `disabled_inactivity`, enable it and
then use the fallback below, since the dispatch that was sent is gone:

```bash
gh workflow enable plugin-catalog-update-hub.yml \
  --repo modeled-information-format/.github
```

**Fallback — only if 20+ minutes pass with no PR appearing at all** (the
dispatch failed, the hub was disabled, or the hub run itself errored): trigger
it by hand —

```bash
gh workflow run plugin-catalog-update-hub.yml \
  --repo modeled-information-format/.github --field repo=modeled-information-format/claude-code-plugins
```

— or, as a last resort, edit the marketplace entry for `mif-docs` directly
(pin **both** the tag and its commit sha — `git rev-parse v0.2.0` gets the
sha) and open the PR by hand. `catalog-admission` re-verifies the release
attestation fail-closed either way; once merged,
`claude plugin install mif-docs@modeled-information-format` resolves to the
new version.

### 7a. How installed copies reach the new release

Merging the marketplace pin does not change any installed copy. Each kind of
install moves separately:

- **Command-line install** — the user runs
  `claude plugin marketplace update modeled-information-format` and then
  `claude plugin update mif-docs@modeled-information-format`.
- **Claude desktop or web app, from a claude.ai account marketplace** — the
  account's sync copies the plugin to each machine. It moves to the new
  release when that marketplace is refreshed in the app's plugin settings.
  Nothing run on a workstation forces it.

Either way, the installed copy needs no manual step. The schema is fetched
and not shipped, and `mif-validate` downloads it on first use, checked against
the sha256 digests in `schema/VENDOR.lock`. Those digests are part of the
release, so run `npm run hydrate-schema` online before cutting one and commit
any change it makes to `schema/VENDOR.lock`.

Claude Code installs the plugin's npm packages itself, but only while the
root `package.json` carries no npm `overrides`: it does not apply them, and
skips the package install entirely when they are present. Keep
overrides in `tools/lint/package.json`, where the lint tooling lives, and
confirm before cutting a release:

```bash
node -e 'process.exit("overrides" in require("./package.json") ? 1 : 0)'
```

Expected result: exit status 0.

Claude Code also does not run that install in the repository. The package
manager runs in a folder that holds only a copy of `package.json` and
`package-lock.json`, with scripts off and a frozen lockfile, so it reads no
`.npmrc`. It accepts registry packages only, and it is stopped after 60
seconds. `npm ci` in a checkout can pass where that install fails. A failed
install leaves the installed copy with no `node_modules`: `mif-validate`
cannot run and the guard blocks writes. Make the same install before cutting
a release (it needs the network; the `validate` job in CI and the gate step
of the release workflow run it too):

```bash
npm run check-installed-copy
```

Expected result: a last line such as
`check-installed-copy: OK -- added 205 packages in 5s (took 5.6 s of the 60 s limit)`,
and exit status 0. Read the margin: an install that nears the limit here
will pass it on a slower machine. The command fails when:

- the install takes longer than 60 seconds;
- `package.json` has `overrides`;
- the lockfile's `lockfileVersion` is not 2 or 3;
- a dependency is not a registry package (git, GitHub, file, link, workspace
  or a remote archive), a tarball link is not `https`, or a lockfile entry
  has no exact version;
- `package.json` and the lockfile do not list the same dependencies;
- a lockfile of another package manager (`bun.lock`, `bun.lockb`,
  `yarn.lock`, `pnpm-lock.yaml`) sits beside `package.json`.

When `npm-shrinkwrap.json` exists, npm reads it in place of
`package-lock.json`, and so does the command.

Confirm a command-line install with:

```bash
claude plugin list | grep -A1 'mif-docs@modeled-information-format'
```

Expected result: a `Version:` line showing the release just cut.

## 8. Detection, symptoms & rollback

**Symptom: a tag was published but no artifact appeared.** The attestation step
failed — the verify gate is fail-closed, so a failed attest/verify uploads
nothing. The published tag with an empty release is the tell.

```bash
gh run list --repo modeled-information-format/mif-docs-plugin \
  --workflow release.yml --event release --limit 1
gh run view --repo modeled-information-format/mif-docs-plugin \
  "$(gh run list --repo modeled-information-format/mif-docs-plugin \
      --workflow release.yml --event release --limit 1 \
      --json databaseId -q '.[0].databaseId')" --log-failed
```

Read the failed step: a red **verify** step means the signer-workflow path or the
attestation did not match; a red **attest** step means provenance generation
failed.

**Rollback.** A published release with no verified artifact is not a usable
release — retract it rather than leaving a half-cut tag:

```bash
gh release delete v0.2.0 --repo modeled-information-format/mif-docs-plugin --cleanup-tag
```

Then fix the root cause, re-run the section 4 dry-run until green, and re-cut from
section 5. Do **not** update the marketplace pin (section 7) until section 6
verification passes from a workstation — an unverified artifact must never be the
pinned target.

<!--
MIF Level 3 (highest this genre supports). The frontmatter lets a machine
consumer act on this runbook without parsing the prose:

- `temporal.validFrom` + `ttl: P6M` — answer "is this runbook still fresh?" A CI
  freshness gate flags it for review six months after `validFrom`, so the
  release procedure is re-checked against the live workflow before it drifts.
- `ontology` (`runbook` v1.0.0) — type the document as an operational runbook so
  tooling applies the right schema and expectations.
- `provenance` (`sourceType: user_explicit`, `trustLevel: verified`) — a verified,
  human-authored procedure outranks an inferred draft.
- `relationships[]` — without reading the body, a dependency walker sees this
  runbook `relates-to` the attested-delivery decision (`adr-0003-attested-delivery`)
  it operationalises and the validate/author how-to (`how-to-validate-and-author`)
  that precedes a cut.

The document still reads as a human runbook and projects losslessly to JSON-LD
and back.
-->
