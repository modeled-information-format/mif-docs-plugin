// skill-references.mjs -- the model behind scripts/sync-skill-references.mjs.
//
// A skill is also served on its own, one folder at a time (the `mif-mcp`
// server vendors `skills/<name>/**` and nothing else), so a SKILL.md link
// that leaves its folder points at nothing there. A shared document a skill
// needs is therefore COPIED into `skills/<name>/references/`, and docs/ stays
// the single source: this module renders each copy from its source and says
// which copies are missing, stale, or unexpected.
//
// Deterministic by construction: the result depends only on file contents
// under `root` (no clock, no randomness, no network, sorted directory walks).
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import {
  isInternalTarget,
  maskCode,
  readSiteBaseFromAstroConfig,
  routeForDocFile,
  splitFrontmatter,
} from "./doc-links.mjs";

// Copy file name -> the docs/ page it is generated from. A SKILL.md opts in
// by linking to `references/<name>`; nothing here lists the skills.
export const SOURCES = Object.freeze({
  "diagram-color.md": "docs/reference/diagram-color.md",
  "documentation-taxonomy.md": "docs/explanation/documentation-taxonomy.md",
});

export const SCRIPT = "scripts/sync-skill-references.mjs";
export const SYNC_COMMAND = "npm run sync-skill-references";
export const ASTRO_CONFIG = "site/astro.config.mjs";

// `site: "https://host"` and `base: "/path"` from the Astro config, read with
// a regex and never executed (same reasoning as readSiteBaseFromAstroConfig).
export function readSite(root) {
  const configPath = join(root, ASTRO_CONFIG);
  const src = readFileSync(configPath, "utf8");
  const m = src.match(/^\s*site:\s*["'](https:\/\/[^"'\s]+?)\/*["']/m);
  if (!m) throw new Error(`no site: "https://..." found in ${ASTRO_CONFIG}`);
  const base = readSiteBaseFromAstroConfig(configPath).replace(/\/+$/, "");
  return { origin: m[1], siteBase: base.startsWith("/") ? base : `/${base}` };
}

// Every link target in a markdown body, with its position in `body`. Code
// (fenced and inline) is masked first so an illustrative `[a](b)` is not a
// link. `kind` is "inline" for [text](target), "image" for ![alt](target),
// "def" for a reference definition `[label]: target`.
function findLinks(body) {
  const masked = maskCode(body);
  const found = [];
  for (const m of masked.matchAll(/(!?)\[[^\]]*\]\(([^)\s]+)\)/gd)) {
    const [start, end] = m.indices[2];
    found.push({ kind: m[1] ? "image" : "inline", target: m[2], start, end });
  }
  for (const m of masked.matchAll(/^[ \t]{0,3}\[[^\]]+\]:[ \t]*<?([^\s>]+)>?/gmd)) {
    const [start, end] = m.indices[1];
    found.push({ kind: "def", target: m[1], start, end });
  }
  return found.sort((a, b) => a.start - b.start);
}

// Render the in-skill copy of one docs/ page.
//
//  - The MIF frontmatter is dropped. The copy is a rendering of a MIF unit,
//    not a second unit: keeping the block would publish the same `id` twice
//    (a corpus ingest or `check_document_set` then reports a duplicate id),
//    would carry provenance and relationships that describe the docs/ page,
//    and would put a second validated-document to keep in step under every
//    gate that keys on a genre signal.
//  - A notice after the title names the source and the command.
//  - A site-relative link, dead inside a skill folder, becomes the published
//    page's absolute URL. It is written as a reference link (`[text][site-1]`
//    plus a definition at the end) so the long URL does not push a prose line
//    past the lint width; definition lines are exempt from it.
export function renderCopy({ source, text, origin, siteBase }) {
  const { body: rawBody } = splitFrontmatter(text.replace(/\r\n/g, "\n"));
  const body = rawBody.replace(/^\n+/, "");
  const route = routeForDocFile(source, { siteBase });
  const pageUrl = `${origin}${route}`;

  const labels = new Map(); // absolute URL -> label, in order of first use
  let out = "";
  let cursor = 0;
  for (const link of findLinks(body)) {
    if (!isInternalTarget(link.target)) continue;
    if (link.kind === "image") {
      throw new Error(
        `${source}: image "${link.target}" is site-relative; a skill copy cannot carry it -- ` +
          `use an absolute URL in the source`,
      );
    }
    const url = new URL(link.target, pageUrl).href;
    if (link.kind === "def") {
      out += body.slice(cursor, link.start) + url;
      cursor = link.end;
      continue;
    }
    if (!labels.has(url)) labels.set(url, `site-${labels.size + 1}`);
    // `(target)` -> `[label]`: start - 1 is the "(", end is the ")".
    out += `${body.slice(cursor, link.start - 1)}[${labels.get(url)}]`;
    cursor = link.end + 1;
  }
  out += body.slice(cursor);

  const notice = [
    `This file is generated from \`${source}\` by`,
    `\`${SCRIPT}\`. Do not edit it by hand: change the`,
    `source, then run \`${SYNC_COMMAND}\`. The published page is`,
    `<${pageUrl}>.`,
  ].join("\n");
  const lines = out.replace(/\s+$/, "").split("\n");
  const h1 = lines.findIndex((l) => /^# \S/.test(l));
  if (h1 === -1) lines.unshift(notice, "");
  else lines.splice(h1 + 1, 0, "", notice);

  let result = lines.join("\n");
  if (labels.size > 0) {
    result += `\n\n${[...labels].map(([url, label]) => `[${label}]: ${url}`).join("\n")}`;
  }
  return `${result}\n`;
}

function listSkills(root) {
  const dir = join(root, "skills");
  if (!existsSync(dir)) throw new Error(`no skills/ directory under ${root}`);
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, "SKILL.md")))
    .map((e) => e.name)
    .sort();
}

function walkFiles(dir, rel = "") {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walkFiles(join(dir, e.name), childRel));
    else out.push(childRel);
  }
  return out;
}

// What the tree should hold: one copy per (skill, linked reference), plus the
// problems that no copy can fix -- a SKILL.md link that leaves its folder, or
// a `references/` link with no registered source.
export function plan(root) {
  const { origin, siteBase } = readSite(root);
  const rendered = new Map(); // copy name -> text
  const expected = new Map(); // repo-relative copy path -> text
  const problems = [];

  for (const skill of listSkills(root)) {
    const skillMd = `skills/${skill}/SKILL.md`;
    const { body } = splitFrontmatter(readFileSync(join(root, skillMd), "utf8"));
    for (const { target } of findLinks(body)) {
      if (!isInternalTarget(target)) continue;
      const path = posix.normalize(target.split(/[?#]/)[0]);
      if (path === ".." || path.startsWith("../") || path.startsWith("/")) {
        problems.push({
          kind: "outside",
          path: skillMd,
          detail: `links to "${target}", outside the skill's own folder`,
        });
        continue;
      }
      const m = path.match(/^references\/(.+)$/);
      if (!m) continue;
      const name = m[1];
      const source = SOURCES[name];
      if (!source) {
        problems.push({
          kind: "unregistered",
          path: skillMd,
          detail: `links to "${target}", which has no source in SOURCES (scripts/lib/skill-references.mjs)`,
        });
        continue;
      }
      if (!rendered.has(name)) {
        const sourcePath = join(root, source);
        if (!existsSync(sourcePath)) throw new Error(`source document missing: ${source}`);
        rendered.set(name, renderCopy({ source, text: readFileSync(sourcePath, "utf8"), origin, siteBase }));
      }
      expected.set(`skills/${skill}/references/${name}`, rendered.get(name));
    }
  }
  return { expected, problems };
}

// Compare the tree with the plan. Each problem is {kind, path, detail}; kind
// is one of missing | stale | unexpected | outside | unregistered.
export function check(root) {
  const { expected, problems } = plan(root);
  const out = [...problems];
  for (const [path, text] of expected) {
    const full = join(root, path);
    if (!existsSync(full) || !statSync(full).isFile()) {
      out.push({ kind: "missing", path, detail: "copy does not exist" });
    } else if (readFileSync(full, "utf8") !== text) {
      out.push({ kind: "stale", path, detail: "copy differs from what its source renders to" });
    }
  }
  for (const skill of listSkills(root)) {
    const dir = join(root, "skills", skill, "references");
    if (!existsSync(dir)) continue;
    for (const rel of walkFiles(dir)) {
      const path = `skills/${skill}/references/${rel}`;
      if (!expected.has(path)) {
        out.push({ kind: "unexpected", path, detail: "no SKILL.md link and registered source account for this file" });
      }
    }
  }
  return out.sort((a, b) => (a.path === b.path ? (a.kind < b.kind ? -1 : 1) : a.path < b.path ? -1 : 1));
}

// Write every missing or stale copy. Never deletes: an unexpected file is
// reported by check() for a person to remove.
export function sync(root) {
  const { expected } = plan(root);
  const written = [];
  for (const [path, text] of expected) {
    const full = join(root, path);
    if (existsSync(full) && readFileSync(full, "utf8") === text) continue;
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, text);
    written.push(path);
  }
  return { written, total: expected.size };
}
