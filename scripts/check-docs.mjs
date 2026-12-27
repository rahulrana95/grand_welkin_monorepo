import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO_ROOT } from "./lib/git.mjs";

const REQUIRED_DOCS = [
  "AGENTS.md",
  "START-HERE.md",
  "ROADMAP.md",
  "docs/PORTFOLIO.md",
  "docs/known-failure-patterns.md",
  "docs/adr/README.md",
  ".github/pull_request_template.md",
];

const VALID_STATUSES = new Set([
  "Todo",
  "In progress",
  "Blocked",
  "Done",
  "Parked",
]);

const VALID_PRIORITIES = new Set(["P0", "P1", "P2", "P3"]);

export function validateDocs(rootDir = REPO_ROOT) {
  const errors = [];

  for (const rel of REQUIRED_DOCS) {
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) {
      errors.push(`Missing required governance doc: ${rel}`);
      continue;
    }
    const content = fs.readFileSync(abs, "utf8").trim();
    if (content.length === 0) {
      errors.push(`Governance doc is empty: ${rel}`);
    }
  }

  const adrDir = path.join(rootDir, "docs", "adr");
  const adrIndexPath = path.join(adrDir, "README.md");
  if (fs.existsSync(adrDir) && fs.existsSync(adrIndexPath)) {
    const indexContent = fs.readFileSync(adrIndexPath, "utf8");
    const adrFiles = fs
      .readdirSync(adrDir)
      .filter((f) => /^\d{4}-.*\.md$/.test(f))
      .sort();
    for (const adrFile of adrFiles) {
      if (!indexContent.includes(adrFile)) {
        errors.push(`ADR file not indexed in docs/adr/README.md: ${adrFile}`);
      }
    }
  }

  const roadmapPath = path.join(rootDir, "ROADMAP.md");
  if (fs.existsSync(roadmapPath)) {
    const lines = fs.readFileSync(roadmapPath, "utf8").split("\n");
    const seenIds = new Set();
    let rowCount = 0;

    for (const line of lines) {
      if (!line.startsWith("| `")) continue;
      const cells = line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim());
      if (cells.length < 7) {
        errors.push(`Malformed ROADMAP row (expected 7 columns): ${line}`);
        continue;
      }
      const [rawId, _lane, priority, status] = cells;
      const id = rawId.replace(/`/g, "");
      if (!/^[A-Z]+-\d+$/.test(id)) {
        errors.push(`Invalid ROADMAP ID format: ${id}`);
      }
      if (seenIds.has(id)) {
        errors.push(`Duplicate ROADMAP ID: ${id}`);
      }
      seenIds.add(id);

      if (!VALID_PRIORITIES.has(priority)) {
        errors.push(`Invalid priority "${priority}" for ROADMAP row ${id}`);
      }
      if (!VALID_STATUSES.has(status)) {
        errors.push(`Invalid status "${status}" for ROADMAP row ${id}`);
      }
      rowCount += 1;
    }

    if (rowCount === 0) {
      errors.push("ROADMAP.md contains zero active backlog rows");
    }
  }

  return { ok: errors.length === 0, errors };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const result = validateDocs(REPO_ROOT);
  if (!result.ok) {
    console.error("check:docs FAILED:");
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log("check:docs PASSED (all governance docs, ADRs, and ROADMAP rows valid)");
}
