---
id: 12c4bdeb-e36a-5687-9588-abad9a8d2c9f
type: episodic
created: '2026-06-30T00:00:00Z'
modified: '2026-12-24T13:45:00.000Z'
namespace: changelog/mif-docs
title: Changelog
tags:
  - changelog
  - release-notes
  - mif-docs
temporal:
  '@type': TemporalMetadata
  validFrom: '2026-06-30T00:00:00Z'
  recordedAt: '2026-06-30T00:00:00Z'
ontology:
  '@type': OntologyReference
  id: mif-docs
  version: 1.0.0
  uri: https://mif-spec.dev/ontologies/mif-docs
provenance:
  '@type': Provenance
  sourceType: agent_inferred
  trustLevel: user_stated
  agent: claude-code/claude-fable-5
  wasAttributedTo:
    '@id': https://github.com/modeled-information-format
    '@type': prov:Agent
  wasGeneratedBy:
    '@id': urn:mif:activity:claude-code-session:f684bec3-ab49-43f8-acf1-3c12faad6484
    '@type': prov:Activity
  wasDerivedFrom:
    - '@id': urn:mif:release:mif-docs-v0.1.0
      '@type': prov:Entity
  agentVersion: 2.1.226
citations:
  - '@type': Citation
    citationType: specification
    citationRole: methodology
    title: 'Keep a Changelog 1.1.0 — the changelog format this file follows'
    url: https://keepachangelog.com/en/1.1.0/
    accessed: '2026-06-30'
  - '@type': Citation
    citationType: specification
    citationRole: methodology
    title: 'Semantic Versioning 2.0.0 — the version scheme this project adheres to'
    url: https://semver.org/spec/v2.0.0.html
    accessed: '2026-06-30'
entity:
  name: mif-docs
  entity_type: changelog
extensions:
  x-changelog-format: keep-a-changelog-1.1.0
---

# Changelog

All notable changes to **mif-docs**, the documentation skill suite, are documented here.
The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Skills**: `business-process`, which writes a business process document or a
  standard operating procedure (SOP). It marks what the source does not say as an
  open point and does not invent it. Its templates name the document type
  `process-document`, which comes with the next release of the ontologies. The catalog
  pages now count 48 skills, 39 of them genre skills.
- **Scripts**: `check-evals`, which runs the `deterministic_checks` of one eval of
  a skill against the files that a run produced.
- **Docs**: `docs/how-to/get-the-skills-through-mif-mcp.md`, a how-to for
  getting the skills in any Model Context Protocol (MCP) client from the
  `mif-mcp` server, which has delivered them over the MCP skills extension
  since its 0.17.0.
- **Docs**: `docs/reference/skills/audit-docs.md`, the reference page for the
  `audit-docs` skill, which had none. The catalog pages now count 47 skills:
  38 genre skills, 8 substrate skills and `doc-set-planner`.
- **Repository**: `CONTRIBUTING.md`, `.editorconfig` and `.markdownlint.json`
  (the last two copied unchanged from the org's `.github` repository), and a
  `style-gate` workflow that runs the org style check on pull requests.
- **CI**: `npm run check-installed-copy`, which installs the npm packages the
  way an installed copy of the plugin gets them: `npm ci --ignore-scripts` in
  a new folder that holds only `package.json` and the lockfile, with no
  `.npmrc` and an empty cache, stopped after 60 seconds. The `validate` job
  and the release workflow's gate step run it. It also fails on what makes
  that install be skipped or refused: `overrides` in `package.json`, a
  `lockfileVersion` other than 2 or 3, a dependency that is not a registry
  package, a tarball link that is not `https`, a lockfile entry with no exact
  version, a difference between the two files, and a `bun.lock`, `bun.lockb`,
  `yarn.lock` or `pnpm-lock.yaml` beside `package.json`. It reads
  `npm-shrinkwrap.json` in place of `package-lock.json` when there is one, as
  npm does. `npm ci` in
  a checkout reads the project and user `.npmrc`, so a peer conflict hidden by
  `legacy-peer-deps` passed every gate there (#314) and would have left each
  installed copy with no `node_modules` and the guard blocking writes.

### Changed

- **`hydrate-schema`**: the MIF pin moves from 1.8.0 to **1.9.0**, and
  `schema/VENDOR.lock` records the 1.9.0 digests. The record schema now checks
  `validFrom` and `validUntil` in the `metadata` of a relationship: each is a
  date-time with a zone, or null. A document with another form there, such as
  the bare date `2026-01-01`, is no longer valid. The ontology schema can hold
  more about relationships.
- **`hydrate-schema`**: the MIF pin moves from 1.7.0 to **1.8.0**, and
  `schema/VENDOR.lock` records the 1.8.0 digests. Only the ontology schema
  changed: a relationship can have `phrases`. No document becomes valid or
  invalid.
- **`hydrate-schema`**: the MIF pin moves from 1.5.0 to **1.7.0**, and
  `schema/VENDOR.lock` records the 1.7.0 digests. The record schema only adds
  optional fields under `provenance`: `wasRevisionOf`, `invalidatedAtTime` and
  `statements`. A document stays valid unless it already uses one of these names
  in another form.
- **Docs**: the README and the site describe mif-docs as a documentation skill
  suite with two delivery paths: the plugin, with the install
  commands for Claude Code, GitHub Copilot CLI and Codex, and the `mif-mcp`
  server for any MCP client. The guard and provenance capture are stated as
  hooks documented for Claude Code. `mif-mcp` is no longer called an
  optional add-on with six tools: it has fourteen, and it delivers the skills.
  The pages name the marketplace's `mif-mcp` plugin as a way to register the
  server, and say to install it or the mif-docs plugin, not both.
  They say once that the plugin path is being replaced by the `mif-mcp` path,
  as the org marketplace's catalog does, and that the plugin is still needed
  for the four skills the server does not serve and for the guard and
  provenance hooks.
- **Skills**: `feature-spec` and the `doc-set-planner` `ai-spec` recipe and
  eval no longer use the term "AI-ready", which the org style standard bans.
  The recipe's id and file name are unchanged.
- **Docs**: the `mif-to-pdf` skill and its reference page no longer say that
  Puppeteer downloads its browser when the packages are installed. An
  installed copy's packages are installed with scripts off, so the browser is
  not downloaded there. Unless a matching one is already in Puppeteer's
  per-user cache or `PUPPETEER_EXECUTABLE_PATH` names one, each `mermaid`
  fence renders as source text until `npx puppeteer browsers install chrome`
  is run in the installed folder. `docs/reference/skills-by-purpose.md` no
  longer says `mif-to-pdf` needs no headless browser.
- **`doctor`**: reads `mif-mcp --version`, which the server has had since
  mif-rs 0.16.0, and reports a `mif-mcp` older than 0.17.0, or one that prints
  no version, as unable to serve the skills. It no longer calls the two tools
  optional or says `mif-mcp` has no version output by design.
- **Site**: the six pages that moved (the five decision records and the
  install how-to) answer at their old addresses with a redirect.
- **Docs**: `docs/how-to/install-the-optional-mif-mcp-server.md` is now
  `docs/how-to/install-mif-mcp-and-mif-cli.md`. Its page on the site moved with
  it; the old address redirects.
- **Docs**: the five decision records are named `ADR-NNN-kebab-title.md`
  (`docs/adr/ADR-001-…` to `ADR-005-…`) and are cited as ADR-001 to ADR-005.
  Their pages on the site moved from `/adr/0001-…/` to `/adr/adr-001-…/`.
- **`check-doc-links`**: a decision record named `ADR-NNN-kebab-title.md` is
  accepted, and its route is the lower-cased file name, as the site serves it.
- **Site**: `mif-brand.css` is the org's canonical stylesheet, with a
  `mif-brand.css.lock` beside it; the home page's hero image takes its colors
  from the stylesheet, so it follows the light theme; the "MIF ecosystem"
  sidebar group lists the org's current sites.
- **Lint**: the markdownlint rules are the org's canonical ones. The repo's own
  100-character line limit (MD013) is no longer enforced.

### Fixed

- **Skills**: `mif-frontmatter` no longer lists `citations` and `relationships`
  as Level 3 fields. No level requires them, and `mif-validate --level` never
  did. It now names `temporal.validFrom`, which Level 3 does require, and has an
  example for each level. A test holds the table and the examples to the
  validator. Two new evals cover a Level 3 document without citations and a
  Level 1 document with one. The reference page, the how-to and the explanation
  say the same.
- **Evals**: every eval of every skill now has `deterministic_checks`; 22 skills
  had none, and `mif-corpus` and `mif-provenance` lacked them in part. A test
  holds each check to a good sample that it accepts and a planted mistake that it
  rejects, and some checks to right answers in other words
  (`tests/fixtures/evals/`). This showed 17 checks in ten skills to be
  wrong, and they are corrected: some could never pass, some could hardly fail,
  and some rejected a correct answer only because a line broke. Two prompts of
  `svg-charts` now name the file to write, so that a check can open it, and one
  prompt of `humanities-mla` now names a defect that its expected output asks for.
- **`validate-ontology`**: passes, and runs in CI and before a release. It failed
  with 60 problems, and no workflow ran it (#323). It accepts the nine core
  relationship types of MIF, checks the ontology against the hydrated schema
  version, and covers every template and every page in `docs/`. The `audit-docs`
  check `ontology-reference` uses the same rules, so it no longer reports
  `relates-to` and `derived-from`. Both now report a document that names a newer
  version of the ontology than the pinned one. If the cached ontology is not the
  pinned file, `validate-ontology` fails and `audit-docs` skips the check.
- **`hydrate-ontology`**: reads the ontology from the commit that
  `ontologies/pin.json` names and refuses other bytes than its sha256. The pinned `mif-docs` 1.2.0 defines the
  document types of all templates; the 19 templates whose type is new there name
  that version.

## [0.12.1] - 2026-12-18

### Fixed

- **Engine** (`scripts/lib/projection.mjs`): a document saved with Windows
  (`\r\n`) line endings projects to the same JSON-LD as the same document
  saved with `\n`. Its `content` kept the `\r\n` before, so the two copies
  differed there, and differed from what mif-rs 0.18.1 gives. A leading UTF-8
  byte order mark is no longer part of the document: such a file was reported
  as having no frontmatter block, and the guard and the audit did not see it
  as a MIF document. A bare `\r` is still not a line ending. The new
  `normalizeText` is that reading of a text.
- **Stamping** (`mif-provenance`): a stamped document keeps its leading byte
  order mark and its `\r\n` line endings. The lines stamping wrote ended in
  `\n` whatever the file used, so a `\r\n` document came back with both.
- **`check-doc-links`**: a `link:` in the frontmatter of a document saved with
  a byte order mark is checked; the frontmatter was read as body before.
- **Audit** (`audit-deterministic`): the headings of a `\r\n` document are
  seen; none were, so it had no title to fall back on.
- **`mif-provenance verify`**: a document with no `id` is reported as drift
  rather than ending the command with an exception.

## [0.12.0] - 2026-12-18

### Added

- **`sync-skill-references`** (`scripts/sync-skill-references.mjs`): copies
  each shared `docs/` page a skill links to into that skill's own
  `references/` folder, so the skill still reads whole when it is served as
  one folder by the `mif-mcp` server. `docs/` stays the source. The copy drops
  the MIF frontmatter, names its source, and turns site-relative links into
  the published page's address. `npm run check-skill-references` fails CI on a
  copy that is missing, stale or unexpected, and on a link in any markdown
  file of a skill that leaves the skill's folder.

### Changed

- **Diagram-producing skills** and **`mif-frontmatter`**: the links to the
  diagram color reference and the documentation taxonomy now point at the copy
  in the skill's own `references/` folder.
- **`doc-set-planner`**: says which link-completeness check to run when the
  skill is served by the `mif-mcp` server, where there is no
  `planner-check` script: the `check_document_set` tool, on the written
  documents.

## [0.11.1] - 2026-12-18

### Changed

- **`mif-corpus`** and the corpus guides: where the vector store is since
  mif-rs 0.16.0 (one for each working directory, in the user's data folder),
  how to keep using a `.mif/vectors.db` from an earlier release, and what the
  problems `earlier-store-unused` and `missing-parent-dir` mean.
- **`mif-validate`**: says which gate to run when the skill is served by the
  `mif-mcp` server, where there are no node scripts: `validate_mif_document`
  and the server's other tools. The node commands are unchanged for the plugin.

## [0.11.0] - 2026-12-16

### Added

- **Diagram color reference** (`docs/reference/diagram-color.md`): the shared
  rule that color in a diagram carries information, with a role palette, a
  legend, dashed-versus-solid borders for built versus to be built, and Mermaid
  recipes.
- **`--semantic-color` argument**, on by default, in 19 diagram-producing
  skills; `--no-semantic-color` turns it off for one run.

### Changed

- **`svg-charts`**: an explicit `--colors` list is kept and its meaning is
  stated in a legend; otherwise the role palette is the default.

## [0.10.4] - 2026-12-15

### Changed

- **`hydrate-schema`**: the MIF pin moves from 1.4.2 to **1.5.0**.
  `schema/VENDOR.lock` records the 1.5.0 digests, which equal the ones mif-rs
  0.15.0 vendors. In MIF 1.5.0 an ontology reference's `version` may be the
  word `latest`, the version of the definition loaded for that id, so
  `mif-validate` and the guard hook accept `version: latest`.

## [0.10.3] - 2026-11-25

### Changed

- **`mif-validate`, guard hook**: an empty schema cache is filled on first
  use. The cache is not part of a release, so every fresh install started
  without it, and `mif-validate` and the fail-closed guard hook failed until
  `npm run hydrate-schema` was run by hand. The validator now runs it once
  itself and says so on stderr. If the fetch fails it exits 3 with the reason,
  as before. `MIF_DOCS_NO_AUTO_HYDRATE=1` forbids the network call.
- **`hydrate-schema`**: `schema/VENDOR.lock` pins a sha256 for each schema
  file. A download for the pinned version is checked against those digests
  before anything is cached, and a file that does not match is refused. The
  digests equal the ones mif-rs vendors for MIF 1.4.2. Cache files are written
  through a temp file and a rename, so a concurrent validator never reads a
  half-written schema.

## [0.10.2] - 2026-11-25

### Fixed

- **Install**: Claude Code now installs the plugin's npm packages. The root
  `package.json` set npm `overrides` (the katex and smol-toml security pins),
  which Claude Code does not apply, so it skipped the package install and a
  fresh install could not run `mif-validate` or the guard hook until `npm ci`
  was run by hand. Only the markdown lint tooling needed the pins, so it
  moves, with them, to `tools/lint/package.json`; `npm run lint:md` installs
  and runs it from there. The resolved versions are unchanged. The braces
  scan waiver in `osv-scanner.toml` moves there too, beside the only root-level
  lockfile that still resolves braces.

### Documentation

- **README**: says an installed copy needs `npm run hydrate-schema` once, and
  adds an Update section covering a command-line install and a claude.ai
  account marketplace.
- **Release runbook**: section 7 checks that `plugin-catalog-update-hub` is
  enabled before waiting on its PR (GitHub disables it after 60 days without
  activity, and a disabled hub drops the release's dispatch silently), and a
  new section 7a says how each kind of installed copy reaches a release and
  that the root `package.json` must carry no `overrides`.

## [0.10.1] - 2026-11-25

### Fixed

- **`doc-set-planner`, `mif-corpus`**: the existing-coverage check compares
  a hit's cosine similarity with its 0.55 threshold, not the raw `score`.
  From mif-rs 0.13.0, `search` ranks in hybrid mode by default and `score` is
  a rank-fusion value that never exceeds about 0.033, so the check would
  never have fired. The skills now read the match's `cosine` field when it
  has one, fall back to `score` on mif-rs 0.12.0 and earlier, and use
  `--mode semantic` on the CLI. `mif-corpus` gains a "Reading search scores"
  section, and the corpus how-to and reference pages say what `score` means
  in each release and mode.

## [0.10.0] - 2026-10-08

Aligns mif-docs with MIF specification **1.4.2** (the coordinated release of
the 1.4.x line; its schemas are byte-identical to 1.4.1's).

### Changed

- **MIF pin**: `MIF_SPEC_VERSION` and `schema/VENDOR.lock` move from 1.4.1 to
  **1.4.2**, the coordinated MIF release published with artifacts.
- **Schema pin**: `hydrate-schema` fetches the pinned MIF release's mirror
  (`MIF_SPEC_VERSION`, 1.4.2, in `scripts/hydrate-schema.mjs`) instead of the
  floating `latest`, so a new MIF release no longer changes what CI validates
  against. `node scripts/hydrate-schema.mjs latest` still fetches the newest
  release, and `index.json` is fetched only then.
- **Ids (breaking for content)**: MIF 1.4.0 requires a concept `@id` of
  `urn:mif:<uuid>`. Every template and doc `id`, and every `urn:mif:`
  reference to one (relationship targets, provenance `wasDerivedFrom`), moves
  from its slug to `uuid5(uuid5(NAMESPACE_URL, "https://mif-spec.dev"), slug)`,
  the derivation MIF's migration script and mif-rs use; so do the `id:`
  examples in the tutorials, how-to and evals, and the `x-related-adr` /
  `x-c4-companion` cross-references. Reserved `urn:mif:activity:` and other
  non-concept provenance ids are unchanged.
- **`mif-frontmatter`**: `id` MUST be a UUID; the skill says how to mint or
  derive one.
- **`mif-validate`**: says a per-document pass meets the L1 document floor, and
  that MIF 1.4.0+ Level 1 also requires an OKF bundle.
- **`schema/profiles/level-1.json`**: description matches 1.4.0's L1 core
  (UUID `@id`; `conceptType` or the deprecated `memoryType`).

### Security

- **Deps**: `osv-scanner.toml` (root and `site/`) records the four advisories
  left after the Dependabot updates, none with a fix in range: katex, braces,
  smol-toml, and postcss-selector-parser, each build-time or dev-only.
- **Deps**: npm `overrides` now force the patched releases, replacing three of
  those waivers: katex `^0.18.2` (GHSA-238p-pmpm-9mq7, root and `site/`),
  smol-toml `^1.9.0` (GHSA-r4xh-jqrq-34v2, root), and postcss-selector-parser
  `^7.1.6` (GHSA-rj75-hqrm-r3gf, `site/`). Only the braces waiver
  (GHSA-vfj7-8cjw-p6xm, no fixed release) remains in either config.

### Fixed

- **`hydrate-schema`**: `latest` resolves through `index.json`'s
  `aliases.latest` (the field the catalog publishes), not a nonexistent
  top-level `latest`.
- **`mif-validate`/`mif-convert`/`mif-to-pdf`**: accept a document typed only
  by the deprecated `memoryType`, which MIF 1.4.0's schema allows; the
  projection passes `memoryType` through and synthesizes no `conceptType`.

## [0.9.6] - 2026-08-10

### Changed

- Dependabot bump: `js-yaml` 5.2.2 → 5.2.3 (#222).

### Fixed

- `mif-to-pdf`'s table renderer placed rows with per-row space checks only,
  so a table starting near the bottom of a page stranded its header row (or
  header plus a lone data row) before the remaining rows (#224, #225). Row
  heights are now precomputed: a table that fits a full page starts on a
  fresh one; a taller-than-one-page table requires header plus first data
  row to fit before starting, breaks between rows, and repeats its header
  on each continuation page. The post-table gap widened to a full line so
  the following block no longer crowds the bottom border. Both stranding
  cases are covered by regression tests proven to fail against the
  unpatched renderer.

### Security

- Resolved the osv-scanner High/Medium advisories that had `sca` failing on
  `main` and every PR since they published (#226), bumping each dependency
  within its existing semver range — lockfile-only, no manifest changes:
  `dompurify` 3.4.12 → 3.4.13 (GHSA-55q2-fjhq-7xh7, both lockfiles),
  `js-yaml` 4.3.0 → 4.3.1 (GHSA-5p4m-2wfm-xmqj, `site/`), and `nanoid`
  3.3.16 → 3.3.18 (GHSA-2v37-7h3g-55p8, `site/`).
- Dependabot security-group bumps of `mermaid` in both lockfiles (#217,
  #218).

## [0.9.5] - 2026-08-05

### Fixed

- `scripts/hydrate-ontology.mjs` assumed a per-ontology subdirectory layout
  (`ontologies/<name>/<name>.ontology.yaml`) for both remote sources and the
  sibling-checkout fallback (#212), but the `ontologies` repo vendors flat
  (`ontologies/<name>.ontology.yaml`); all three source paths corrected.
- `scripts/lib/doc-links.mjs`'s route model gained two opt-in options
  (default `false`, no behavior change for any existing caller) closing two
  real gaps (#213): `readmeAsIndex` models a content-collection config that
  re-slugs a subdirectory `README.md` to its directory's own route (what
  actually broke research-harness-template#834 — a mechanical `--write` fix
  that turned a correct link into a broken one, self-consistently, because
  the route it computed for `README.md` itself was already wrong);
  `mdLinksRewritten` models a site wiring a build-time remark/rehype plugin
  (e.g. `astro-rehype-relative-markdown-links`) that resolves file-relative
  `.md`/`.mdx` links itself, so `md-suffix-links` no longer false-positives
  for such a site. Both flags thread through `check-doc-links.mjs`,
  `audit-deterministic.mjs` (including its generated `md-suffix-links`
  `fix_command`), and the `audit-docs` skill.
- `readmeAsIndex` (#213, above) incorrectly applied to a docs-ROOT
  `README.md` too, treating it as the site index and colliding it with
  `index.md`/`.mdx`. The convention that motivated the option
  (research-harness-template's own `generateId`) only re-slugs a
  *subdirectory* `README.md`; a root-level one gets its own ordinary route,
  never the site root (the real built site serves it at `/readme/` — its own
  slugifier lowercases the segment, so an uppercase root `README.md` is
  reported by `checkKebabCase` as a non-kebab path rather than routed on a
  guess). `routeForDocFile`/`checkKebabCase` now match that scoping exactly.

## [0.9.4] - 2026-08-04

### Added

- The `validate-plugin` gate now inspects `commands/**/*.md` and
  `agents/**/*.md` frontmatter (#186) with dedicated ajv schemas
  (`COMMAND_FRONTMATTER_SCHEMA`, `AGENT_FRONTMATTER_SCHEMA`), enforces
  agent `name`/basename agreement, and accepts a plugin-root override
  (CLI argument or `VALIDATE_PLUGIN_ROOT`, both empty-safe) so tests can
  target fixture trees.

### Fixed

- `MARKETPLACE_SCHEMA` accepts the string-shorthand plugin `source` form
  (#183) alongside the discriminated object form, matching every real
  marketplace manifest in the org.
- Malformed `plugin.json` or `marketplace.json` now surface as structured
  validation errors with exit 1 (#182) instead of crashing the
  `validate-plugin` gate with a bare parse stack trace.
- Closed the gate-coverage gap between the content-based ADR carve-out and
  the directory-scoped `adr-smadr` CI job (#209): `scripts/lib/corpus.mjs`
  now fails closed on a `type: adr` document the `adr-smadr` job cannot see
  (outside `docs/adr/`, or nested below it — the job's `'*.md'` pattern is
  non-recursive), instead of silently dropping it from the `mif-validate`
  corpus and leaving it validated by nothing.
- Made the repo's own five ADRs (`docs/adr/0001`-`0005`) conform to the
  `adr` genre skill they ship with (#203): each now carries `type: adr`,
  a lifecycle `status:`, and the full structured-MADR frontmatter, so
  audit-v2's immutable-ADR policy and the `structured-madr` oracle
  routing engage on them. `scripts/lib/corpus.mjs` gained a content-based
  ADR carve-out (`listAdrDocs`) that keeps `type: adr` documents out of
  the `mif-validate` corpus, and the `adr-smadr` CI job now validates
  `docs/adr/` in both `smadr` (strict) and `mif` (level 3) modes.

## [0.9.3] - 2026-08-04

### Added

- Added the audit-v2 deterministic tooling (#201): a parameterized
  route-aware link checker (`check-doc-links.mjs` gained
  `--docs-root`/`--base`/`--astro-config`/`--json`/`--allow-non-kebab`/
  `--write`), the pinned `mif-docs/audit-findings@1` payload schema
  (`lib/audit-findings.mjs`), incremental audit state
  (`audit-state.mjs` + `lib/audit-state.mjs`), a git-based temporal
  oracle with shallow-clone detection (`lib/temporal-git.mjs`), a shared
  provenance classifier (`lib/provenance-classify.mjs`), and the zero-LLM
  corpus runner (`audit-deterministic.mjs`) emitting findings, defect
  classes, and a corpus map.
- Added eight rewritten `audit-docs` evals pinning the redesign's cost
  invariants: zero Agent calls for deterministic-only and unchanged-corpus
  runs, the `C + B` budget plan, defect-class-not-per-file reporting,
  immutable-doc suppression, and the malformed-batch-output
  re-ask/fallback contract.

### Changed

- Rewrote the `audit-docs` skill onto the #201 tooling with a
  deterministic-first, batched, incremental architecture. The 17-check
  registry was tiered by where each check is decided: eight deterministic
  checks moved into the zero-Agent-cost runner; the three cross-document
  checks moved ahead of all per-file work as guaranteed bounded Agent
  calls; the seven judgment checks moved into batched, schema-validated
  Agent calls (default six files per call) gated to files changed since
  the last recorded audit. The per-run Agent-call plan became `C + B`
  (in-scope cross-document count plus the real batch-partition count),
  with zero calls for unchanged corpora. Defect-class reporting replaced
  per-file re-narration; immutable records stopped receiving voice/format
  nits, with accuracy findings on them reportable only as supersession
  candidates. `--batch-size` was redefined as files per judgment call
  (previously a reporting cadence); `--full`, `--site-base`,
  `--astro-config`, `--docs-root`, and `--ledger` were added; `--fix`
  gained the scripted, oracle-verified defect-class pass. Motivated by
  the 2026-07-30 audit run (125 files, ~750 findings, a 266KB report,
  zero acted-on outcomes, the three cross-document checks never reached).
- Barred per-file audit Agent calls from carrying an unjustified `opus`
  model override; calls inherit the session model unless a stated reason
  requires otherwise (#195).

## [0.9.2] - 2026-07-30

### Changed

- Replaced the Workflow-based `audit-docs` (`commands/audit-docs.md` +
  `workflows/audit-docs.js`) with a plain Skill
  (`skills/audit-docs/SKILL.md`) implementing the same 17-check registry.
  The Workflow-based version had two production failures: a naming
  collision where the workflow shadowed the hand-authored command,
  making `--help`/`argument-hint` unreachable (#191); and a more severe
  unbounded-fan-out bug in its Verify phase (one opus agent per
  individual finding, no dedup or cap), which hit the Workflow tool's
  1000-agent ceiling and burned roughly 51M tokens in one run against a
  73-file corpus. The new skill runs entirely as bounded, in-conversation
  `Agent` calls -- one per file, plus at most 3 for cross-document
  checks -- with no background orchestration and no per-finding fan-out
  possible by construction.

## [0.9.1] - 2026-07-29

### Added

- `/audit-docs --help`/`-h`: prints full usage text (every check id grouped
  by tier, defaults, examples) and exits before touching plugin paths,
  elicitation, or the Workflow.
- `/audit-docs`'s `argument-hint` now includes `[--help]`, and the
  `--checks` doc text points at the full check-id list in the `--help`
  block instead of a bare `id,id,...` placeholder.

### Fixed

- `/audit-docs`'s `--checks`/`--fix` help text used the non-existent id
  `coverage-gap` in three places instead of the real registry id
  `coverage-gaps`.
- `--mif-level`'s help text incorrectly implied it also targets the
  `frontmatter-schema` check and that check's violations are advisory;
  `frontmatter-schema` always validates at level 1 and its violations are
  real findings, not advisory — only `mif-level-gap` is advisory and level-
  configurable.
- The haiku-tier check list was documented as uniformly "deterministic
  tools" — `structural-formatting` and `temporal-metadata` are plain LLM
  judgment routed to haiku for cost, not tool-verified; now documented as
  a separate sub-group.

## [0.9.0] - 2026-07-29

### Added

- `/audit-docs` slash command backed by a dynamic Workflow
  (`workflows/audit-docs.js`) that audits MIF documents for frontmatter,
  provenance, temporal, relationship, citation, taxonomy-alignment,
  editorial-voice, genre-conformance, accuracy, duplication-drift, and
  coverage-gap findings across an extensible, model-routed check registry.
  Supports configurable batch size, a runtime elicitation step for
  project-specific custom checks, an opt-in `--fix` mode scoped to
  mechanically-safe findings, and opt-in GitHub issue filing for confirmed
  high-severity findings.

## [0.8.0] - 2026-07-28

### Added

- A canonical `docs/explanation/documentation-taxonomy.md` explaining the
  three MIF `conceptType` buckets (semantic/episodic/procedural), grounded
  in this plugin's own genre catalog, plus a new `SessionStart` hook
  (`hooks/taxonomy-session-start.mjs`) that injects a short pointer to it
  on every session start (#172).
- `scripts/check-doc-links.mjs`, a CI gate that fails when a `docs/` page
  links to another `docs/` page whose target doesn't resolve to a real
  site route — closes the gap left by #10, whose link-resolution half
  never shipped (#173, #176).
- `rust-rfc`: an authoring-strategy note and the grade-down principle,
  matching the pattern already present in 26 sibling genre skills (#179).

### Fixed

- `docs/reference/genre-and-cli-catalog.md` and two linked pages listed
  the `changelog` genre's `conceptType` as `semantic`; `skills/changelog/SKILL.md`
  has always documented it as `episodic` (#171).
- `hydrate-schema.mjs` rewrote `schema/VENDOR.lock`'s `hydratedAt` — and
  touched every cached schema file — on every run, even when the resolved
  version and fetched content were byte-identical to what was already on
  disk; a repeat run against an unchanged upstream schema is now a true
  no-op (#175).
- `site/`'s pinned Astro 6 dependency tree carried 7 known vulnerabilities
  (3 high) across `astro`, `postcss`, `sharp`, `svgo`, and `dompurify`;
  upgraded to Astro 7.1.5 / Starlight 0.41.5, which resolves all of them
  transitively (#174).
- `mif-guard`'s generic non-conformance block message hardcoded the MIF
  `type` enum in its remediation text; a blocked write is now told the
  schema's actual allowed values, read live from the hydrated schema, so
  the guidance can't drift from the canonical enum (#177).
- `MARKETPLACE_SCHEMA`'s `source` property had lost its `required: ["source"]`
  constraint (the `source` key is the plugin-source type discriminator,
  not a self-reference) — a `source` of `{}` was passing validation (#178).
- `tests/mif-to-pdf.test.mjs`: a "tightened" URL-piece filter was a
  provable no-op (the y-band it added was derived from the same set it
  filtered, so every candidate satisfied it by construction), and a
  renamed constant referenced the wrong token variable in its own comment
  (#181).

### Changed

- `validate-plugin.mjs` now pre-compiles its AJV validators once at
  module load instead of on every `check()` call, and its five inline
  schemas moved to `scripts/lib/plugin-schemas.mjs` (#178).

## [0.7.2] - 2026-07-19

### Fixed

- `mif-provenance`'s `SessionStart` hook resolves its git dir from the
  session's own launch cwd; when that cwd is not itself inside a git
  repository (a bare multi-repo workspace root, clones under `repos/`,
  worktrees under `worktrees/`), `session_start` was silently never
  recorded for that session, in any repository it went on to touch. The
  `PostToolUse` capture hook now synthesizes the missing `session_start`
  line into the touched file's own repository ledger on first qualifying
  touch, tagged `synthesizedFrom` so `status` and other consumers can tell
  it apart from a real `SessionStart`-witnessed line (#148, #150).
- The `#90` hook-wiring warning's suggested `mif-provenance status` command
  is now prefixed with `CLAUDE_PLUGIN_ROOT`; the bare relative path could
  not resolve from the consuming project's own cwd, where the message is
  actually read (#157).
- `mif-guard`'s inner validator spawn now retries a transient launch
  failure instead of blocking the write outright; under concurrent
  full-suite test runs `spawnSync` could itself transiently fail to start
  the validator subprocess (#146, #149).
- Removed a garbled, duplicated clause from `mif-guard`'s generic
  non-conformance block message (#151, #152).
- `mif-to-pdf`: `wrapTokens` (shared by `drawTable`, `drawParagraphRuns`,
  and `drawBlockquote`) only ever broke lines between tokens; a single
  token wider than the available width overprinted the next column instead
  of being character-broken (#154, #156).
- `mif-to-pdf`: unencodable Unicode characters (e.g. an arrow, U+2192) now
  transliterate or degrade instead of crashing the whole PDF render —
  `pdf-lib`'s `StandardFonts` embed a WinAnsi-encoded font whose
  256-codepoint repertoire cannot represent them (#153, #158).

## [0.7.1] - 2026-07-17

### Fixed

- `mif-provenance status` now distinguishes a deliberately-disabled stamp
  (`mifProvenance.stamp` resolves to `"off"` with capture on) from actually-
  broken hook wiring: a missing `session_start` line is working-as-designed
  in the former case and now reports non-alarmingly with exit 0, instead of
  the broken-hooks restart message and exit 1 both cases previously shared
  (#121, #144).
- `mif-to-pdf`'s naive PDF text extraction lost line and table-row
  boundaries in multi-line code blocks and table rows: `pdf-lib`'s
  `drawText` splits on `\n` and discards the character itself, so no line
  separator ever reached the extracted content. A new `drawLineBreak` pushes
  a low-level invisible-newline content-stream operator after every drawn
  code-block line and table row, so naive extractors that concatenate shown
  strings in stream order now see the same line/row boundaries a real
  reader would (#145).

## [0.7.0] - 2026-07-16

### Added

- `mif-to-pdf`: a ```` ```mermaid ```` fence now renders as a real diagram
  image instead of legible source text. A live Mermaid layout engine (a
  headless Chromium launched via `@mermaid-js/mermaid-cli` + Puppeteer, one
  browser per document, shared across every diagram in it, launched only
  when a document actually contains a mermaid fence) renders the diagram to
  PNG and embeds it exactly as any other figure. On any render failure
  (malformed Mermaid syntax, a rendering-engine error) the fence falls back
  to the previous legible-source-text rendering rather than aborting the
  whole document. `quadrantChart`'s label overflow (Mermaid's own quadrant
  renderer does not wrap long labels) is worked around with an explicit
  `mermaidConfig.quadrantChart.chartWidth/chartHeight`, verified against a
  real 48-character label that was previously clipped mid-word.

  This is a real new dependency, not a drop-in: Puppeteer downloads its own
  Chromium binary at install time (a few hundred MB, one time, regardless
  of whether a given document uses mermaid). No network calls happen at
  conversion time — rendering is fully local — but every install of this
  plugin now carries that binary.

## [0.6.3] - 2026-07-15

### Fixed

- `mif-to-pdf`: every drawn word/line was positioned with its own absolute
  coordinates and no space character in its actual text content — visually
  correct, but a naive text extractor (copy-paste in most PDF viewers,
  `pdftotext` without `-layout`, screen readers, most real-world PDF-to-text
  pipelines) reads the raw content stream in order with no geometric
  reconstruction, so the entire document's text ran together with zero
  separation between every single word (confirmed on a real document:
  `mif-to-pdfrich-renderingfixtureSectionOne...`). This affected every
  rendered PDF, not just fenced code blocks. Fixed at the single shared
  text-drawing chokepoint (`drawTextTracked`), which now appends a space to
  every drawn string — free of visual side effects, since position is
  always set absolutely per call, never advanced from the previous one.
  Word-level smashing is now fixed everywhere; line/row *boundaries* (a
  multi-line code block, a multi-row table) still naive-extract as one
  continuous space-separated run rather than distinct lines — a `\n`
  character does not survive pdf-lib's `drawText` into the shown content
  (verified empirically), so preserving that needs a larger change than
  this bugfix's scope; tracked as a follow-up.

## [0.6.2] - 2026-07-15

### Fixed

- `mif-to-pdf`: fenced code blocks had no handling at all and fell through
  to the paragraph renderer, flattening into one unreadable line with
  literal ` ``` ` markers — this broke every `mermaid` fence, the default
  embedded-chart convention most genres use. Now renders as a legible
  monospace block labeled with its language tag, preserving each line's
  exact spacing as long as it fits the page width (an overlong line falls
  back to word-wrapping, which loses that alignment). Mermaid source still
  renders as text, not a graphic. Blockquotes leaked their literal `>`
  marker as visible text; now render with it stripped (indented, with a
  left rule) — including a fenced code block immediately inside a
  blockquote, which is unwrapped into its own code block rather than left
  as literal quoted text with the fence markers still leaking.
- `mif-to-pdf`: the frontmatter title was drawn twice — once as a synthetic
  heading, and again wherever the body's own leading H1 restated it, which
  every genre this suite produces does by convention. Now suppressed when
  the body's first block is a level-1 heading that actually restates the
  title (an exact match, or a short prefix followed by the title verbatim —
  so a genre-prefixed heading like `ADR-0007: <title>` is still recognized);
  an unrelated leading H1 no longer suppresses the real title. An earlier
  version of this fix used a plain substring match in either direction,
  which silently dropped any short/acronym title that happened to be a
  substring of an unrelated leading H1 (e.g. title "API" swallowed by a
  heading "Rapid Deployment") — caught in review before merge.

## [0.6.1] - 2026-07-15

### Fixed

- `mif-to-pdf` (#137): the converter shipped in 0.6.0 word-wrapped `content`
  as an undifferentiated text blob (headings/bold/lists/tables/links all
  rendered as literal markdown syntax), silently dropped every referenced
  figure, and carried metadata as one opaque JSON blob in the XMP packet.
  Now renders real markdown formatting (headings, bold, inline code, flat
  bullet lists, tables, clickable link annotations), embeds PNG/JPG/SVG
  figures (SVG via a minimal vector renderer scoped to `svg-charts`'s own
  output shape), and emits real Dublin Core properties plus a fully typed
  `mif:` RDF/XML tree in the XMP packet, alongside the retained raw-JSON
  `mif:rawDocument` losslessness guarantee. Also fixes a table-row-loss
  regression, a font-resource-duplication issue (~80 duplicate entries for
  3 real fonts), a CodeQL-flagged incomplete-sanitization pattern, and an
  SVG parser quote-style desync between its two parsing passes.

## [0.6.0] - 2026-07-15

### Added

- `mif-to-pdf` (#122): a substrate helper that converts a MIF JSON-LD
  document to PDF, embedding every frontmatter field (`id`/`type`/`created`,
  `namespace`/`modified`/`temporal`, `provenance`/`citations`/
  `relationships`) into the produced PDF's own metadata — the standard Info
  dictionary (best-effort mapped) plus a custom XMP packet carrying the full
  document losslessly. Input is JSON-LD only; a Markdown source is converted
  first with the existing `mif-convert`/`mif-validate` tooling rather than a
  second, duplicate frontmatter parser. Built on `pdf-lib`.

## [0.5.0] - 2026-07-15

### Added

- `business-plan` (#120): a full investor- and lender-ready business plan
  genre — Executive Summary through Appendix, SBA/SCORE convention plus
  Lean Canvas problem-solution framing, a mandatory Financial Plan &
  Projections section (3-statement projection with disclosed assumptions).
- `svg-charts` (#120): a substrate helper that generates a standalone
  `.svg` chart file (and its `<img>` embed line) for chart needs beyond
  Mermaid's documented range — more than roughly five pie/bar segments,
  custom per-series colors, log scales, or multi-series combo charts.
  Never emits inline `<svg>` markup, since GitHub strips it from rendered
  markdown.

## [0.4.3] - 2026-07-12

### Fixed

- The mediated auto-stamp path in the `PostToolUse` hook (#108) no longer
  silently swallows a stamp decline (`unwitnessed`, `not-conformant`,
  `would-regress`, `unwritable`) or a thrown error — both now surface via
  `additionalContext`, the same fail-loud-never-fail-closed posture the #90
  `session_start`-missing warning already established. Previously a decline
  or error inside `stamp === "auto"` was indistinguishable, from inside the
  session, from capture being broken outright.

## [0.4.2] - 2026-07-12

### Added

- `mif-provenance status` (#90/#92): a self-check verb answering "is capture
  actually active for THIS session right now" — reports the resolved
  `mifProvenance.capture`/`stamp` config and, when capture is on, whether the
  session ledger has witnessed a `session_start` line for this session.
  Enabling capture mid-session, or updating this plugin mid-session, is not
  guaranteed to wire hooks into an already-running session's dispatch, and
  both the config resolver and the capture hooks are deliberately silent
  either way; `status` is the fail-loud check.
- A fail-loud warning surfaced via the `PostToolUse` hook's `additionalContext`
  (#90/#93) when a capture/stamp event fires for a session with no witnessed
  `session_start` line — never blocking the write, only saying so.
- `status` now also hashes this plugin's own `hooks.json` at every
  `session_start` and compares it against the current on-disk copy (#90/#104).
  Confirmed by direct repro: a hook command appended to an already-registered
  `PostToolUse` matcher is never dispatched until the session restarts, with
  no `/reload-plugins` needed to observe the gap — exactly what happens when
  this plugin itself is updated mid-session. A mismatch means the running
  session may still be dispatching a stale hook set.
- `docs/how-to/witness-document-provenance.md` (#90/#94) documents the
  restart-required caveat after enabling capture or updating this plugin.

### Fixed

- A test-isolation leak in `provenance-capture.test.mjs`'s 50ms-budget test
  (#102): it resolved provenance config without an `env` override, which fell
  through to the real `process.env` and could leak real personal
  `mifProvenance` settings past the isolated fixture on any machine with
  `$CLAUDE_CONFIG_DIR` set.
- `status` treats an unreadable `hooks.json` (when a hash was recorded at
  `session_start` but the current file can't be read at all) as an
  environment error, never a false-healthy verdict.

## [0.4.1] - 2026-07-11

### Fixed

- `loadValidator()` (#88) let a raw `ENOENT` bubble out when `schema/.cache/<version>/mif.schema.json`
  was never hydrated locally (a freshly installed plugin instance, or a
  partial/interrupted hydrate that left the directory but not the file),
  which `mif-validate.mjs` folded into the same failures list as a genuine
  schema-conformance violation. The fail-closed guard then told the model
  to fix its frontmatter, with a fallback suggestion of `npm ci` that does
  not fix a missing hydrated cache, leaving no way to self-serve past the
  block. `mif-validate` now exits `3` for this specific case (documented in
  the CLI exit-code reference table), and `hooks/mif-guard.mjs` gives the
  actual remedy (`npm run hydrate-schema`) while still keeping a general
  `npm ci` fallback hint for unrelated tooling failures.

## [0.4.0] - 2026-07-11

### Added

- **`mif-provenance`**, the fifth authoring helper: witnessed provenance —
  frontmatter built from a private, hook-observed session log rather than
  from what the model claims about itself. Off by default; an explicit
  refusal at any settings scope always wins, and a broken configuration can
  only ever disable, never enable.
- Three capture hooks (`hooks/provenance-{session-start,post-tool-use,
  session-end}.mjs`) writing an append-only, never-committed local ledger.
- The `stamp` and `verify` verbs (`scripts/mif-provenance.mjs`): `stamp`
  writes only witnessed fields with a fixed `trustLevel: user_stated`
  ceiling (never `confidence`), declining any document the ledger didn't
  witness; `verify` deterministically reports match or drift and never
  restamps.
- A witnessed-vs-asserted coverage report
  (`scripts/provenance-corpus-check.mjs`) that runs idempotently in CI.
- Two new user-facing docs: a how-to walking the full journey — opt in, watch
  witnessed provenance appear, approve a stamp, check a document you don't
  trust — and an explanation of why a witness beats a claim, what the honest
  trust ceiling means, and the privacy guarantees (nothing leaves your
  machine, document content and credentials are never recorded).

## [0.3.2] - 2026-07-10

### Added

- Registered the mif-rs `mif-mcp` server in `.mcp.json` as an optional
  enhancement: six semantic MCP tools when the binary is on `PATH`, full plugin
  function without it. `validate-plugin` now checks the `.mcp.json` shape, and a
  how-to documents attested install and verification.
- New `mif-corpus` substrate skill: semantic ingest, free-text search,
  find-similar cross-link candidates, and corpus statistics over a gitignored
  `.mif/vectors.db` store, backed by the optional mif-rs tools (mif-mcp MCP
  server or mif-cli), with a corpus-layer reference page and an
  ingest-and-search how-to.
- Engine-convergence groundwork (ADR-0004): the node engine is authoritative;
  a non-required nightly `engine-parity` workflow compares it against a
  pinned, attestation-verified mif-rs `mif-cli` release over the CI-gated
  corpus, with a committed expected-disagreement ledger (currently one entry
  class, mif-rs#38; the remaining capability gaps mif-rs#39-#41 are tracked
  separately, not yet ledger entries) and a fail-closed
  stale/orphaned-expectation check.

### Changed

- `doc-set-planner` is now corpus-aware when the optional mif-rs tooling is
  present: the Plan step searches the corpus per planned member and surfaces
  existing-coverage decisions, and the Reconcile step offers find-similar
  results as candidate `relationships[]` targets. Recipe decomposition, the
  cross-link contract, and the deterministic `planner-check` gate are
  unchanged with or without the corpus.
- Broadened the install how-to to cover both optional mif-rs binaries:
  `mif-cli` (the mif-corpus skill's CLI fallback) now gets the same attested
  download-verify-install walkthrough as `mif-mcp`, the getting-started
  tutorial points at the semantic layer as a next step, and the corpus how-to
  links the install guide from its prerequisites.

### Fixed

- `mif-validate`'s `toJsonld()` projection only recognized the bare `id`/`type`
  frontmatter alias pair, rejecting documents authored with the equally
  canonical JSON-LD-native `@id`/`conceptType` keys directly in frontmatter.
  `mif-guard.mjs`'s genre-signal regex already accepted these documents, so
  the guard blocked them with a misleading "frontmatter missing required
  field: id" instead of validating them — this affected every document
  produced by a consumer's own native MIF pipeline (rather than a mif-docs
  genre template) that used `@id`/`conceptType` directly, most visibly the
  research-harness's own canonical Level-3 reports. `toJsonld()` now falls
  back to `conceptType`, never `@type`, for the semantic subtype (`@type` is
  always the fixed literal `Concept`); both keys present and disagreeing is
  now a fail-closed error rather than a silent last-write-wins pick. (#49,
  #51)
- `mif-guard.mjs`'s genre-signal regex and `projection.mjs`'s key-recognition
  logic were two independently-maintained lists that could silently drift: a
  future authoring-convention key added to one had no structural guarantee of
  reaching the other. `projection.mjs` now exports
  `MIF_IDENTITY_SIGNAL_KEYS` (`@id`, `conceptType`) from a small,
  dependency-free module, and `mif-guard.mjs` imports and derives its
  bare-key detection regex from it, combined with its own genre-specific keys
  (`diataxis_type`, `x-ontology`, `ontology`). A structural regression test
  asserts the guard's source actually imports and uses the shared list rather
  than a hardcoded copy. (#50, #54)

## [0.3.1] - 2026-07-01

### Changed

- Hardened `evals/evals.json` across all 23 pre-existing doc-genre skills:
  converted LLM-only expectations into `deterministic_checks`, and retargeted
  prompts to write to a named output file instead of `transcript.md`
  (deterministic coverage rose from 0% to roughly 63%).
- Applied 10 skill-instruction fixes verified by the autoresearch improvement
  loop against the hardened evals: `arc42-arch-doc` and `diataxis-tutorial`
  (removed a self-referential banned-word bug), `c4-model-diagram` (mermaid
  outer-fence widening guidance), `diataxis-how-to` (restored a
  relocate-don't-delete rule for genre drift), `ears-acceptance-criteria` and
  `feature-spec` (commit to a plausible component name and flag it as an
  assumption), `mif-frontmatter` (surfaces the `type` enum whenever the L1
  floor is discussed), `mif-validate` (states determinism/lossless-round-trip
  guarantees in its answers), `python-pep` and `rust-rfc` (Status
  single-state clarity; review-must-include-corrected-text rule).
- Fixed 20 further eval-suite defects found by three rounds of GitHub Copilot
  review: fragile shell-command-based counting checks replaced with regex,
  case-sensitive EARS pattern checks made case-insensitive across five
  skills, an overly literal phrase check broadened, seven `Step N` checks
  word-boundaried against `Step N0` false positives, a `Status:` check
  tightened to `Draft`-only for a brand-new-PEP scenario, an unanchored
  "must start with" check anchored to the file start, and a synopsis check
  loosened from requiring a code fence to accepting any form.

## [0.3.0] - 2026-07-01

### Added

- 17 new genre skills completing the genre-consolidation migration from
  `research-harness-template` (research-harness-template#228): `academic`,
  `systematic-review`, `computing-paper`, `humanities-mla`,
  `humanities-chicago`, `clinical-submission`, `nist-sp`,
  `regulatory-disclosure`, `compliance-audit`, `security-pentest`,
  `legal-memo`, `market-research-report`, `sustainability-report`,
  `trend-analysis`, `competitive-quadrant`, `briefing`, `exec-summary`. Each
  ships `good-l1.md` (L1), `good.md` (L3), `bad.md`, `evals/evals.json`, and
  its own `docs/reference/skills/<name>.md` deep-dive page, and is registered
  in `tests/level-targets.json`, `docs/reference/genre-and-cli-catalog.md`,
  `docs/reference/skills-by-purpose.md` (four new purpose groups: Scholarly &
  scientific writing, Regulated & compliance reports, Research & market
  intelligence, Business communication), `README.md`, `docs/architecture/`
  counts, and `doc-set-planner`'s standalone-genre list. The suite now ships
  37 genre skills (up from 20).

## [0.2.0] - 2026-06-30

### Added

- New `engineering` genre skill: an engineering decision / evaluation report
  (Problem/Context, Options Considered, a mandatory Trade-offs comparison
  table, Decision, Implementation Notes, Consequences), with an additive
  optional ANSI/NISO Z39.18 technical-report front/back-matter overlay. Ships
  `good-l1.md` (L1), `good.md` (L3), `bad.md`, and `evals/evals.json`,
  registered in `tests/level-targets.json`. First genre migrated as part of the
  `research-harness-template` genre-consolidation pilot
  (research-harness-template#228): the harness's `packs/reports/engineering`
  pack retires in favor of this skill.

## [0.1.2] - 2026-06-30

### Fixed

- The fail-closed `mif-guard` hook no longer blocks a markdown file whose only
  `type:` is nested under another key. The genre-signal detection now anchors
  `type`, `ontology`, and `diataxis_type` to the top level of the frontmatter, so
  an auto-memory file carrying `metadata.type: reference` is left alone while real
  MIF genre documents are still validated and non-conformant ones are still
  blocked. Adds a regression test and fixture.

## [0.1.1] - 2026-06-30

### Added

- Fail-closed `PostToolUse` MIF guard hook (`hooks/mif-guard.mjs`) on Write,
  Edit, and MultiEdit: runs `mif-validate --level 1` on genre-doc outputs and
  exits 2 to block the write when the file is non-conformant. Skips plain
  markdown and structured-MADR `adr` docs. Ships with `tests/mif-guard.test.mjs`
  and corresponding fixtures wired as `npm run test:hook` in CI.
- Comprehensive self-documentation: the suite now documents itself as a MIF
  L1-L3 doc set — tutorial, how-tos, reference, explanation, arc42 + C4
  architecture docs, three ADRs, two SRE runbooks, and this CHANGELOG — all
  validated by `mif-validate` and `lint:md` in CI. Adds a brand social-preview
  image (`.github/social-preview.svg` / `.png`) and a documentation index in
  `README.md`.

### Changed

- License switched from Apache-2.0 to MIT; `plugin.json`, `marketplace.json`,
  `package.json`, and `README.md` updated accordingly.

## [0.1.0] - 2026-06-30

### Added

- Initial public release of the mif-docs plugin
  (`modeled-information-format/mif-docs-plugin`), distributed under the Apache-2.0
  license through the org marketplace `claude-code-plugins` (relicensed to MIT in
  0.1.1).
- **19 genre skills**, one per document genre: `diataxis-tutorial`,
  `diataxis-how-to`, `diataxis-reference`, `diataxis-explanation`,
  `arc42-arch-doc`, `c4-model-diagram`, `google-design-doc`, `adr`, `rust-rfc`,
  `python-pep`, `changelog`, `sre-runbook`, `playbook`, `prd`, `feature-spec`,
  `ai-architecture-doc`, `kiro-requirements`, `kiro-design`, and `kiro-tasks`.
- **3 shared substrate skills**: `mif-frontmatter` (authors MIF Level 1-3
  frontmatter), `ears-acceptance-criteria` (EARS-notation acceptance criteria),
  and `mif-validate` (the deterministic conformance gate).
- **`doc-set-planner`** engine that decomposes a broad subject into a
  coordinated set of MIF documents and reconciles the cross-document
  relationship graph, shipping with 4 recipes: `diataxis`, `ai-spec`, `kiro`,
  and `architecture`.
- Deterministic MIF conformance via `mif-validate`: it projects YAML
  frontmatter to JSON-LD and validates with `ajv` + `ajv-formats` against the
  canonical schema at `https://mif-spec.dev/schema/`, enforces the L1/L2/L3
  required-field floor, and verifies the markdown to JSON-LD round-trip is
  lossless. No LLM sits in the conformance path, so identical input plus an
  identical resolved schema yields an identical verdict.
- Fail-closed PostToolUse MIF guard hook: `hooks/hooks.json` registers
  `hooks/mif-guard.mjs` on Write, Edit, and MultiEdit; a genre document that
  fails `mif-validate --level 1` makes the hook exit 2 and blocks the write.
- Attested release pipeline producing a reproducible `git archive` tarball
  (`mif-docs-plugin-v0.1.0.tar.gz`), SLSA build provenance via
  `actions/attest-build-provenance`, and a fail-closed
  `gh attestation verify --signer-workflow` check run before upload.
- Registration in the `claude-code-plugins` marketplace with fail-closed catalog
  admission that verifies the release attestation before the plugin is listed.
