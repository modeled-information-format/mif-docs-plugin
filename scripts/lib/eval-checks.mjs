// eval-checks.mjs — decides the `deterministic_checks` of a skill's
// evals/evals.json against the files that one run of an eval produced. No model
// is involved: the same files always give the same result.
import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const VALIDATOR = fileURLToPath(new URL("../mif-validate.mjs", import.meta.url));

// The patterns in evals.json put their flags in front, as in "(?im)^## Steps".
// JavaScript takes them as an argument.
export function toRegExp(pattern) {
  const flags = /^\(\?([ims]+)\)/.exec(pattern);
  return flags ? new RegExp(pattern.slice(flags[0].length), flags[1]) : new RegExp(pattern);
}

function fieldAt(data, path) {
  let value = data;
  for (const key of path.split(".")) {
    if (value === null || typeof value !== "object" || !Object.hasOwn(value, key)) return undefined;
    value = value[key];
  }
  return value;
}

const JSON_CHECKS = {
  json_valid: () => true,
  json_field_exists: (data, check) => fieldAt(data, need(check, "path")) !== undefined,
  json_field_equals: (data, check) => {
    if (!Object.hasOwn(check, "expected")) throw new Error("the check has no `expected`");
    const value = fieldAt(data, need(check, "path"));
    return value !== undefined && JSON.stringify(value) === JSON.stringify(check.expected);
  },
};

const TEXT_CHECKS = {
  file_contains: (text, check) => text.includes(need(check, "literal")),
  file_not_contains: (text, check) => !text.includes(need(check, "literal")),
  regex_match: (text, check) => toRegExp(need(check, "pattern")).test(text),
  regex_not_match: (text, check) => !toRegExp(need(check, "pattern")).test(text),
};

function need(check, key) {
  if (typeof check[key] !== "string" || check[key] === "") throw new Error(`the check has no \`${key}\``);
  return check[key];
}

// Whether mif-validate accepts the file at a level. Node also exits with 1 when
// the validator itself breaks, so a rejection must be in the validator's words.
function atLevel(path, level) {
  const { status, stderr, error, signal } = spawnSync(process.execPath, [VALIDATOR, path, "--level", String(level)], { encoding: "utf8" });
  if (status === 0) return true;
  if (status === 1 && /RESULT: INVALID|cannot read\/project/.test(stderr)) return false;
  throw new Error(`mif-validate could not decide: ${error?.message ?? signal ?? stderr}`);
}

// Whether one check holds for the files in `folder`. A file that is not there
// fails every check but `file_not_exists`: a run that wrote nothing must not pass
// a check on what the file does not contain. Throws if the check itself is wrong.
export function holds(check, folder) {
  const path = resolve(folder, need(check, "file"));
  const inside = relative(resolve(folder), path);
  if (isAbsolute(inside) || inside === ".." || inside.startsWith(`..${sep}`)) {
    throw new Error(`\`${check.file}\` is outside the folder of the run`);
  }
  const found = statSync(path, { throwIfNoEntry: false });
  const there = found?.isFile() ?? false;
  if (check.type === "file_exists") return there;
  if (check.type === "file_not_exists") return !found;
  if (check.type === "mif_level") {
    if (![1, 2, 3].includes(check.level)) throw new Error("the check has no `level` of 1, 2 or 3");
    return there && atLevel(path, check.level);
  }
  if (Object.hasOwn(TEXT_CHECKS, check.type)) {
    // Run against an empty text too, so that a wrong check is reported in any case.
    const result = TEXT_CHECKS[check.type](there ? readFileSync(path, "utf8") : "", check);
    return there && result;
  }
  if (Object.hasOwn(JSON_CHECKS, check.type)) {
    JSON_CHECKS[check.type]({}, check); // as above
    let data;
    try {
      data = JSON.parse(readFileSync(path, "utf8"));
    } catch {
      return false;
    }
    return JSON_CHECKS[check.type](data, check);
  }
  throw new Error(`unknown type of check: ${check.type}`);
}

export function readEvals(root, skill) {
  return JSON.parse(readFileSync(join(root, "skills", skill, "evals", "evals.json"), "utf8")).evals;
}
