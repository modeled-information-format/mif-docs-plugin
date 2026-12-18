#!/usr/bin/env node
// sync-skill-references.mjs -- keep each skill's copies of the shared docs/
// pages it links to (`skills/<name>/references/<file>.md`) in step with their
// source, so a skill still reads whole when it is served as one folder
// (the `mif-mcp` server vendors `skills/<name>/**` and nothing else).
//
//   node scripts/sync-skill-references.mjs            write missing/stale copies
//   node scripts/sync-skill-references.mjs --check    write nothing; exit 1 and
//                                                     list every problem
//
// Options:
//   --check        Report only. Problems: a copy that is missing or stale, a
//                  file under skills/*/references/ nothing accounts for, a
//                  link in any markdown file of a skill that leaves the
//                  skill's folder, a references/ link with no registered
//                  source. Line endings are not compared.
//   --root <dir>   Repository root to work on (default: this script's repo).
//
// Exit: 0 in step; 1 problems found; 2 usage error.
// Which page goes where, and how a copy is rendered: scripts/lib/skill-references.mjs.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { check, sync, SYNC_COMMAND } from "./lib/skill-references.mjs";

const NAME = "sync-skill-references";

function parseArgs(argv) {
  const flags = { check: false, root: join(dirname(fileURLToPath(import.meta.url)), "..") };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") flags.check = true;
    else if (a === "--root") {
      if (i + 1 >= argv.length || argv[i + 1].startsWith("--")) {
        console.error(`${NAME}: --root requires a value`);
        process.exit(2);
      }
      flags.root = argv[++i];
    } else {
      console.error(`${NAME}: unknown argument "${a}"`);
      process.exit(2);
    }
  }
  return flags;
}

const flags = parseArgs(process.argv.slice(2));

try {
  let written = [];
  let total;
  if (!flags.check) ({ written, total } = sync(flags.root));
  for (const path of written) console.log(`wrote ${path}`);

  // After a write, only what a write cannot fix remains (an unexpected file,
  // a link that leaves the folder, an unregistered reference).
  const problems = check(flags.root);
  if (problems.length > 0) {
    for (const p of problems) console.error(`${p.kind}: ${p.path} -- ${p.detail}`);
    const drift = problems.some((p) => p.kind === "missing" || p.kind === "stale");
    console.error(
      `${NAME}: ${problems.length} problem(s).` + (drift ? ` Run \`${SYNC_COMMAND}\` and commit the result.` : ""),
    );
    process.exit(1);
  }
  console.log(
    flags.check
      ? `OK -- every skill reference copy is in step with its source.`
      : `OK -- ${total} skill reference copies in step (${written.length} written).`,
  );
} catch (err) {
  console.error(`${NAME}: ${err.message}`);
  process.exit(1);
}
