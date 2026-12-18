// skill-references.mjs -- the model behind scripts/sync-skill-references.mjs.
//
// A skill is also served on its own, one folder at a time (the `mif-mcp`
// server vendors `skills/<name>/**` and nothing else), so a link that leaves
// the skill's folder points at nothing there. A shared document a skill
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
  stripJsComments,
} from "./doc-links.mjs";

// Copy file name -> the docs/ page it is generated from. A skill opts in by
// linking to `references/<name>`; nothing here lists the skills.
export const SOURCES = Object.freeze({
  "diagram-color.md": "docs/reference/diagram-color.md",
  "documentation-taxonomy.md": "docs/explanation/documentation-taxonomy.md",
});

export const SCRIPT = "scripts/sync-skill-references.mjs";
export const SYNC_COMMAND = "npm run sync-skill-references";
export const ASTRO_CONFIG = "site/astro.config.mjs";

// Line endings are normalised on every read: a CRLF checkout (Windows,
// core.autocrlf) holds the same content, and this gate is about content.
const lf = (text) => text.replace(/\r\n?/g, "\n");
const readText = (path) => lf(readFileSync(path, "utf8"));

// `site: "https://host"` and `base: "/path"` from the Astro config, read with
// a regex and never executed. Both are read AFTER comments are stripped, so a
// commented-out value never wins over the real one.
export function readSite(root) {
  const configPath = join(root, ASTRO_CONFIG);
  const code = stripJsComments(readFileSync(configPath, "utf8"));
  const m = code.match(/\bsite:\s*["'](https:\/\/[^"'\s]+?)\/*["']/);
  if (!m) throw new Error(`no site: "https://..." found in ${ASTRO_CONFIG}`);
  const base = readSiteBaseFromAstroConfig(configPath).replace(/\/+$/, "");
  return { origin: m[1], siteBase: base.startsWith("/") ? base : `/${base}` };
}

// ---------------------------------------------------------------------------
// Link scanning
// ---------------------------------------------------------------------------

const LIST_ITEM = /^[ \t]{0,3}(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/;

// Mask indented code blocks (four or more spaces, or a tab, after a blank
// line) the same length-preserving way maskCode() masks fences. Inside a list
// an indented line is far more often a continuation paragraph than code, so
// it is left as text there: reading code as text can only over-report a link,
// never hide one.
function maskIndentedCode(content) {
  const lines = content.split("\n");
  let prevBlank = true;
  let inCode = false;
  let inList = false;
  return lines
    .map((line) => {
      const blank = line.trim() === "";
      const indented = /^(?: {4}|\t| {1,3}\t)/.test(line);
      if (blank) {
        prevBlank = true;
        return line;
      }
      if (LIST_ITEM.test(line)) inList = true;
      else if (!indented) inList = false;
      inCode = indented && !inList && (inCode || prevBlank);
      prevBlank = false;
      return inCode ? " ".repeat(line.length) : line;
    })
    .join("\n");
}

function mask(body) {
  return maskIndentedCode(maskCode(body));
}

const isEscaped = (s, i) => {
  let n = 0;
  for (let k = i - 1; k >= 0 && s[k] === "\\"; k--) n++;
  return n % 2 === 1;
};

// Spaces and tabs, and at most one line ending (CommonMark's rule inside a
// link's parentheses).
function skipSpace(s, i) {
  let newlines = 0;
  while (i < s.length) {
    if (s[i] === " " || s[i] === "\t") i++;
    else if (s[i] === "\n" && newlines === 0) {
      newlines++;
      i++;
    } else break;
  }
  return i;
}

// The "[" that opens the link text closed by the "]" at `close`, allowing
// nested brackets. -1 when there is none in the same paragraph.
function openingBracket(s, close) {
  let depth = 0;
  for (let i = close; i >= 0; i--) {
    if (s[i] === "\n" && s[i - 1] === "\n") return -1;
    if (isEscaped(s, i)) continue;
    if (s[i] === "]") depth++;
    else if (s[i] === "[" && --depth === 0) return i;
  }
  return -1;
}

// Parse `(destination "title")` starting at the "(" at `open`. The
// destination is bare (balanced parentheses allowed) or in angle brackets;
// the title is in "..." or '...' or (...). Null when it is not a link tail.
function parseTail(s, open) {
  const i = skipSpace(s, open + 1);
  let destEnd;
  if (s[i] === "<") {
    let k = i + 1;
    while (k < s.length && s[k] !== ">" && s[k] !== "<" && s[k] !== "\n") k += s[k] === "\\" ? 2 : 1;
    if (s[k] !== ">") return null;
    destEnd = k + 1;
  } else {
    let depth = 0;
    let k = i;
    while (k < s.length && !/\s/.test(s[k])) {
      if (s[k] === "\\") {
        k += 2;
        continue;
      }
      if (s[k] === "(") depth++;
      else if (s[k] === ")") {
        if (depth === 0) break;
        depth--;
      }
      k++;
    }
    if (depth !== 0) return null;
    destEnd = k;
  }
  const dest = [i, destEnd];
  let title = null;
  let k = skipSpace(s, destEnd);
  if (k > destEnd && (s[k] === '"' || s[k] === "'" || s[k] === "(")) {
    const closer = s[k] === "(" ? ")" : s[k];
    let m = k + 1;
    while (m < s.length && s[m] !== closer) m += s[m] === "\\" ? 2 : 1;
    if (m >= s.length) return null;
    title = [k, m + 1];
    k = skipSpace(s, m + 1);
  }
  if (s[k] !== ")") return null;
  return { dest, title, end: k + 1 };
}

// A destination as written -> the target it names: angle brackets removed,
// backslash escapes undone.
function destinationTarget(raw) {
  const inner = raw.startsWith("<") && raw.endsWith(">") ? raw.slice(1, -1) : raw;
  return inner.replace(/\\([!-/:-@[-`{-~])/g, "$1");
}

// Every link in a markdown body. Code (fenced, inline, and indented) is
// masked first, so an illustrative `[a](b)` is not a link. Each entry:
//   kind    "inline" [text](dest "title") | "image" ![alt](dest)
//           | "def" [label]: dest | "html" an href= or src= attribute
//   target  the target named (unescaped, without angle brackets)
//   span    [start, end) of what a rewrite replaces: the whole "(...)" tail
//           of an inline link, the destination of a def, the attribute value
//   title   the title as written, delimiters included, or null (inline only)
//   label   the definition's label (def only)
// A footnote definition (`[^1]: text`) is not a link definition.
export function findLinks(body) {
  const masked = mask(body);
  const found = [];

  for (let p = masked.indexOf("]("); p !== -1; p = masked.indexOf("](", p + 1)) {
    if (isEscaped(masked, p)) continue;
    const open = openingBracket(masked, p);
    if (open === -1) continue;
    const tail = parseTail(masked, p + 1);
    if (!tail) continue;
    const image = masked[open - 1] === "!" && !isEscaped(masked, open - 1);
    found.push({
      kind: image ? "image" : "inline",
      target: destinationTarget(body.slice(...tail.dest)),
      span: [p + 1, tail.end],
      title: tail.title ? body.slice(...tail.title) : null,
    });
  }

  const defRe = /^ {0,3}\[((?:[^\][\\\n]|\\.)+)\]:[ \t]*(?:\n[ \t]*)?(<[^<>\n]*>|[^\s<]\S*)/gmd;
  for (const m of masked.matchAll(defRe)) {
    if (m[1].startsWith("^")) continue;
    const span = m.indices[2];
    found.push({ kind: "def", target: destinationTarget(body.slice(...span)), span, label: m[1], title: null });
  }

  const htmlRe = /<[A-Za-z][^<>]*?\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/gd;
  for (const m of masked.matchAll(htmlRe)) {
    const g = m[1] !== undefined ? 1 : m[2] !== undefined ? 2 : 3;
    const span = m.indices[g];
    found.push({ kind: "html", target: body.slice(...span).trim(), span, title: null });
  }

  return found.sort((a, b) => a.span[0] - b.span[0]);
}

// ---------------------------------------------------------------------------
// Rendering a copy
// ---------------------------------------------------------------------------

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
//    page's absolute URL. An inline link is written as a reference link
//    (`[text][site-1]` plus a definition at the end, which carries the title
//    if there was one) so the long URL does not push a prose line past the
//    lint width; definition lines are exempt from it. A reference definition
//    has its destination rewritten in place.
//  - What cannot be rewritten safely is refused, never left dead: a
//    site-relative image, and a site-relative href/src in raw HTML.
export function renderCopy({ source, text, origin, siteBase }) {
  const { body: rawBody } = splitFrontmatter(lf(text));
  const body = rawBody.replace(/^\n+/, "");
  const route = routeForDocFile(source, { siteBase });
  const pageUrl = `${origin}${route}`;
  const links = findLinks(body);

  // Labels the source already defines are never reused.
  const taken = new Set(links.filter((l) => l.kind === "def").map((l) => l.label.trim().toLowerCase()));
  const labels = new Map(); // "url\0title" -> {label, url, title}, in order of first use
  let next = 1;
  const labelFor = (url, title) => {
    const key = `${url}\0${title ?? ""}`;
    if (!labels.has(key)) {
      while (taken.has(`site-${next}`)) next++;
      labels.set(key, { label: `site-${next++}`, url, title });
    }
    return labels.get(key).label;
  };

  let out = "";
  let cursor = 0;
  for (const link of links) {
    if (!isInternalTarget(link.target)) continue;
    if (link.kind === "image" || link.kind === "html") {
      const what = link.kind === "image" ? "image" : "HTML href/src";
      throw new Error(
        `${source}: ${what} "${link.target}" is site-relative; a skill copy cannot carry it -- ` +
          `use an absolute URL${link.kind === "html" ? " or a markdown link" : ""} in the source`,
      );
    }
    const url = new URL(link.target, pageUrl).href;
    const replacement = link.kind === "def" ? url : `[${labelFor(url, link.title)}]`;
    out += body.slice(cursor, link.span[0]) + replacement;
    cursor = link.span[1];
  }
  out += body.slice(cursor);

  const notice = [
    `This file is generated from \`${source}\` by`,
    `\`${SCRIPT}\`. Do not edit it by hand: change the`,
    `source, then run \`${SYNC_COMMAND}\`. The published page is`,
    `<${pageUrl}>.`,
  ].join("\n");
  out = out.replace(/\s+$/, "");
  const lines = out.split("\n");
  // The H1 is looked for with code masked, so a `# comment` line inside a
  // code block is never taken for the title.
  const h1 = mask(out)
    .split("\n")
    .findIndex((l) => /^ {0,3}# \S/.test(l));
  if (h1 === -1) lines.unshift(notice, "");
  else lines.splice(h1 + 1, 0, "", notice);

  let result = lines.join("\n");
  if (labels.size > 0) {
    const defs = [...labels.values()].map((d) => `[${d.label}]: ${d.url}${d.title ? ` ${d.title}` : ""}`);
    result += `\n\n${defs.join("\n")}`;
  }
  return `${result}\n`;
}

// ---------------------------------------------------------------------------
// Plan, check, sync
// ---------------------------------------------------------------------------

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

// Where a link target lands, relative to the skill folder: a path inside it,
// or null when it leaves the folder (a `..` climb past it, or a root-relative
// `/path`).
function withinSkill(fileRel, target) {
  const path = target.split(/[?#]/)[0];
  if (path.startsWith("/")) return null;
  const resolved = posix.normalize(posix.join(posix.dirname(fileRel), path));
  return resolved === ".." || resolved.startsWith("../") ? null : resolved;
}

// What the tree should hold: one copy per (skill, linked reference), plus the
// problems that no copy can fix -- a link that leaves the skill's folder, or
// a `references/` link with no registered source. Every markdown file in the
// skill folder is scanned -- SKILL.md, the exemplars under templates/, the
// copies themselves -- with no exemption: no exemplar links out of its skill
// today, and one that did would be a dead link when the skill is served.
export function plan(root) {
  const { origin, siteBase } = readSite(root);
  const rendered = new Map(); // copy name -> text
  const expected = new Map(); // repo-relative copy path -> text
  const problems = [];

  for (const skill of listSkills(root)) {
    const skillDir = join(root, "skills", skill);
    for (const fileRel of walkFiles(skillDir).filter((f) => /\.mdx?$/i.test(f))) {
      const file = `skills/${skill}/${fileRel}`;
      const { body } = splitFrontmatter(readText(join(skillDir, fileRel)));
      for (const { target } of findLinks(body)) {
        if (!isInternalTarget(target)) continue;
        const inside = withinSkill(fileRel, target);
        if (inside === null) {
          problems.push({
            kind: "outside",
            path: file,
            detail: `links to "${target}", outside the skill's own folder`,
          });
          continue;
        }
        const m = inside.match(/^references\/(.+)$/);
        if (!m || fileRel.startsWith("references/")) continue;
        const name = m[1];
        const source = SOURCES[name];
        if (!source) {
          problems.push({
            kind: "unregistered",
            path: file,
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
  }
  return { expected, problems };
}

// Compare the tree with the plan. Each problem is {kind, path, detail}; kind
// is one of missing | stale | unexpected | outside | unregistered. Copies are
// compared with line endings normalised.
export function check(root) {
  const { expected, problems } = plan(root);
  const out = [];
  const seen = new Set();
  for (const p of problems) {
    const key = `${p.kind}\0${p.path}\0${p.detail}`;
    if (!seen.has(key)) out.push(p);
    seen.add(key);
  }
  for (const [path, text] of expected) {
    const full = join(root, path);
    if (!existsSync(full) || !statSync(full).isFile()) {
      out.push({ kind: "missing", path, detail: "copy does not exist" });
    } else if (readText(full) !== text) {
      out.push({ kind: "stale", path, detail: "copy differs from what its source renders to" });
    }
  }
  for (const skill of listSkills(root)) {
    const dir = join(root, "skills", skill, "references");
    if (!existsSync(dir)) continue;
    for (const rel of walkFiles(dir)) {
      const path = `skills/${skill}/references/${rel}`;
      if (!expected.has(path)) {
        out.push({ kind: "unexpected", path, detail: "no link in the skill and registered source account for this file" });
      }
    }
  }
  return out.sort((a, b) => (a.path === b.path ? (a.kind < b.kind ? -1 : 1) : a.path < b.path ? -1 : 1));
}

// Write every missing or stale copy (LF line endings). Never deletes: an
// unexpected file is reported by check() for a person to remove.
export function sync(root) {
  const { expected } = plan(root);
  const written = [];
  for (const [path, text] of expected) {
    const full = join(root, path);
    if (existsSync(full) && readText(full) === text) continue;
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, text);
    written.push(path);
  }
  return { written, total: expected.size };
}
