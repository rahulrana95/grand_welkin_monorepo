import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO_ROOT, parseBaseArg, getUnifiedDiff } from "./lib/git.mjs";

const CODE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".go",
  ".py",
  ".java",
  ".swift",
  ".kt",
  ".sql",
  ".sh",
  ".yml",
  ".yaml",
]);

const BANNED_RULES = [
  {
    rule: "no-skipped-tests",
    pattern: new RegExp(`\\b(it|test|describe)\\.(${"sk" + "ip"}|${"on" + "ly"}|${"fix" + "me"})\\s*\\(`),
    message: "Do not skip, isolate, or mute tests (Hard Rule 4).",
  },
  {
    rule: "no-ts-suppression",
    pattern: new RegExp(`@ts-(${"ig" + "nore"}|${"expect-" + "error"})`),
    message: "TypeScript suppression comments are banned (Hard Rule 4).",
  },
  {
    rule: "no-lint-suppression",
    pattern: new RegExp(`eslint-${"dis" + "able"}`),
    message: "ESLint disable comments are banned (Hard Rule 4).",
  },
  {
    rule: "no-todo-markers",
    pattern: new RegExp(`\\b(${"TO" + "DO"}|${"FIX" + "ME"}|${"XX" + "X"}|${"HA" + "CK"})\\b\\s*:`),
    message: "Deferred work markers are banned in code; add a ROADMAP row instead.",
  },
  {
    rule: "no-update-snapshots-all",
    pattern: new RegExp(`--update-${"snapshots"}=all`),
    message: "Bulk snapshot regeneration is banned (Hard Rule 3 & 4).",
  },
  {
    rule: "no-private-key",
    pattern: new RegExp(`-----BEGIN (?:RSA |EC |OPENSSH )?${"PRIVATE KEY"}-----`),
    message: "Private key material detected in diff (Hard Rule 6).",
  },
];

export function scanDiffLines(diffText) {
  const violations = [];
  let currentFile = "";
  let currentLine = 0;

  for (const rawLine of diffText.split("\n")) {
    if (rawLine.startsWith("+++ b/")) {
      currentFile = rawLine.slice("+++ b/".length).trim();
      currentLine = 0;
      continue;
    }
    if (rawLine.startsWith("+++ /dev/null")) {
      currentFile = "";
      continue;
    }
    const hunkMatch = rawLine.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunkMatch) {
      currentLine = Number(hunkMatch[1]) - 1;
      continue;
    }
    if (!currentFile) continue;

    const ext = path.extname(currentFile).toLowerCase();
    if (!CODE_EXTENSIONS.has(ext)) continue;

    if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
      currentLine += 1;
      const content = rawLine.slice(1);
      for (const { rule, pattern, message } of BANNED_RULES) {
        if (pattern.test(content)) {
          violations.push({
            file: currentFile,
            line: currentLine,
            rule,
            message,
          });
        }
      }
    } else if (!rawLine.startsWith("-")) {
      currentLine += 1;
    }
  }

  return violations;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const base = parseBaseArg(process.argv.slice(2));
  const diff = getUnifiedDiff(base, REPO_ROOT);
  const violations = scanDiffLines(diff);

  if (violations.length > 0) {
    console.error(`check:guardrails FAILED (${violations.length} violation(s)):`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.message}`);
    }
    process.exit(1);
  }
  console.log(`check:guardrails PASSED (base: ${base})`);
}
