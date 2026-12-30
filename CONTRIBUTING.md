# Contributing to mif-docs

mif-docs is a documentation skill suite over the Modeled Information Format
(MIF). This page says how to propose a change and which checks it must pass.

## Before you start

Open an issue to discuss a new skill, a change to what a skill produces, or a
change to the validation engine. A fix to a typo or a broken link needs no
issue.

## Make the change

1. Fork the repository and create a branch from `main`.
2. Install the tools: `npm ci`, then `npm run hydrate-schema` and
   `npm run hydrate-ontology`.
3. Make the change. A skill lives in `skills/<name>/`, with its `SKILL.md`,
   its templates and its evals. The suite's own documentation lives in `docs/`,
   and every page there is a MIF document.
4. If you add or change an eval, update `tests/fixtures/evals/<skill>.yaml`. Each
   eval has a good sample there, and each of its `deterministic_checks` at least
   one planted mistake: a text to replace, or a file to delete or create. Under
   `accept`, add a right answer that a check could wrongly reject. Run
   `node --test tests/check-evals.test.mjs`.
5. Add a line under `[Unreleased]` in `CHANGELOG.md`.
6. Open a pull request against `main`.

Never commit to `main` directly. Pin every GitHub Action to a full commit SHA.

## Checks

Run these before you open the pull request. CI runs the same ones.

```bash
npm run validate-plugin          # manifests, every SKILL.md and its evals
npm run mif-validate -- path/to/doc.md --level 1
node scripts/check-exemplars.mjs # every genre's exemplars at their levels
node scripts/check-doc-links.mjs # internal links in docs/
npm run validate-ontology        # every type and relationship a document names
npm run check-skill-references   # copies of docs/ pages inside skills
npm run test:hook                # the node test suite
npm run lint:md                  # markdownlint
```

After changing a dependency in `package.json` or `package-lock.json`, also
run `npm run check-installed-copy`: it installs the packages the way an
installed copy gets them, from those two files alone with no `.npmrc` and
scripts off, which `npm ci` in a checkout does not prove.

After editing a `docs/` page that skills copy into their `references/` folder,
run `npm run sync-skill-references`.

## Style

The org style standard is
[STYLE-GUIDE.md](https://github.com/modeled-information-format/.github/blob/main/STYLE-GUIDE.md).
The `style-gate` check enforces part of it on every pull request. Decision
records go in `docs/adr/` as `ADR-NNN-kebab-title.md`, in Structured MADR
format.

## Security

Report a vulnerability as [SECURITY.md](SECURITY.md) says, not in a public
issue.

## License

Contributions are licensed under the [MIT License](LICENSE).
