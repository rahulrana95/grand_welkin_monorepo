import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { validateDocs } from "./check-docs.mjs";
import { scanDiffLines } from "./check-guardrails.mjs";
import { classifyAffectedLanes } from "./check-affected.mjs";

function makeTempRepo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gw-pregate-test-"));
  for (const [relPath, content] of Object.entries(files)) {
    const abs = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
  }
  return dir;
}

describe("check-docs: validateDocs", () => {
  it("positive: passes when all required governance docs, ADR links, and ROADMAP rows are valid", () => {
    const dir = makeTempRepo({
      "AGENTS.md": "# Agents\n## Hard Rules\n",
      "START-HERE.md": "# Start Here\n",
      "docs/PORTFOLIO.md": "# Portfolio\n",
      "docs/known-failure-patterns.md": "# Known Failure Patterns\n",
      "docs/adr/0001-sample.md": "# ADR 0001\n",
      "docs/adr/README.md": "# ADRs\n[`0001-sample.md`](0001-sample.md)\n",
      ".github/pull_request_template.md": "Roadmap: <ID> <Status> <branch>\n",
      "ROADMAP.md": [
        "# Roadmap",
        "| ID | Lane | Priority | Status | Title | Blocker / Notes | ETA |",
        "|---|---|---|---|---|---|---|",
        "| `INFRA-001` | Platform | P1 | In progress | Spine | — | 2026-12-27 |",
      ].join("\n"),
    });

    const result = validateDocs(dir);
    assert.equal(result.ok, true, `Expected ok, got errors: ${result.errors.join("; ")}`);
    assert.equal(result.errors.length, 0);
  });

  it("negative: fails when required governance file or ADR index entry is missing", () => {
    const dir = makeTempRepo({
      "AGENTS.md": "# Agents\n",
      "docs/adr/0001-unindexed.md": "# ADR 0001\n",
      "docs/adr/README.md": "# ADRs\n",
      "ROADMAP.md": "# Roadmap\n| ID | Lane |\n",
    });

    const result = validateDocs(dir);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("START-HERE.md")));
    assert.ok(result.errors.some((e) => e.includes("0001-unindexed.md")));
  });

  it("negative: fails on duplicate ROADMAP row IDs or invalid status", () => {
    const dir = makeTempRepo({
      "AGENTS.md": "# Agents\n",
      "START-HERE.md": "# Start Here\n",
      "docs/PORTFOLIO.md": "# Portfolio\n",
      "docs/known-failure-patterns.md": "# Failures\n",
      "docs/adr/README.md": "# ADRs\n",
      ".github/pull_request_template.md": "# PR\n",
      "ROADMAP.md": [
        "# Roadmap",
        "| ID | Lane | Priority | Status | Title | Blocker / Notes | ETA |",
        "|---|---|---|---|---|---|---|",
        "| `WB-001` | WelkinBliss | P1 | Todo | First | — | 2027-01-01 |",
        "| `WB-001` | WelkinBliss | P1 | BogusStatus | Dup | — | 2027-01-02 |",
      ].join("\n"),
    });

    const result = validateDocs(dir);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("Duplicate ROADMAP ID")));
    assert.ok(result.errors.some((e) => e.includes("Invalid status")));
  });

  it("break-it: handles empty files and 500-row ROADMAP without crashing", () => {
    const rows = Array.from({ length: 500 }, (_, i) => {
      const id = `INFRA-${String(i + 1).padStart(3, "0")}`;
      return `| \`${id}\` | Platform | P2 | Todo | Task ${i} | — | 2027-01-01 |`;
    });
    const dir = makeTempRepo({
      "AGENTS.md": "",
      "START-HERE.md": "# Start\n",
      "docs/PORTFOLIO.md": "# Portfolio\n",
      "docs/known-failure-patterns.md": "# Failures\n",
      "docs/adr/README.md": "# ADRs\n",
      ".github/pull_request_template.md": "# PR\n",
      "ROADMAP.md": [
        "# Roadmap",
        "| ID | Lane | Priority | Status | Title | Blocker / Notes | ETA |",
        "|---|---|---|---|---|---|---|",
        ...rows,
      ].join("\n"),
    });

    const result = validateDocs(dir);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("AGENTS.md") && e.includes("empty")));
  });
});

describe("check-guardrails: scanDiffLines", () => {
  it("positive: passes clean code additions and ignores removed lines and markdown prose", () => {
    const diff = [
      "diff --git a/apps/web/lib/helper.ts b/apps/web/lib/helper.ts",
      "+++ b/apps/web/lib/helper.ts",
      "@@ -1,2 +1,3 @@",
      "-// " + "@ts-" + "ignore old line removed",
      "+export function add(a: number, b: number): number {",
      "+  return a + b;",
      "+}",
      "diff --git a/AGENTS.md b/AGENTS.md",
      "+++ b/AGENTS.md",
      "@@ -1,1 +1,2 @@",
      "+Never use " + "@ts-" + "ignore or .sk" + "ip in tests.",
    ].join("\n");

    const violations = scanDiffLines(diff);
    assert.deepEqual(violations, []);
  });

  it("negative: flags skipped tests, ts suppressions, eslint disable, deferred markers, and private keys in added code", () => {
    const diff = [
      "diff --git a/apps/web/app/page.test.ts b/apps/web/app/page.test.ts",
      "+++ b/apps/web/app/page.test.ts",
      "@@ -1,1 +1,5 @@",
      "+it." + "sk" + "ip('broken', () => {});",
      "+// " + "@ts-" + "ignore",
      "+// eslint-" + "disable-next-line no-console",
      "+// " + "TO" + "DO: fix later",
      "+const key = '-----BEGIN RSA " + "PRIVATE KEY-----';",
    ].join("\n");

    const violations = scanDiffLines(diff);
    assert.equal(violations.length, 5);
    assert.ok(violations.some((v) => v.rule === "no-skipped-tests"));
    assert.ok(violations.some((v) => v.rule === "no-ts-suppression"));
    assert.ok(violations.some((v) => v.rule === "no-lint-suppression"));
    assert.ok(violations.some((v) => v.rule === "no-todo-markers"));
    assert.ok(violations.some((v) => v.rule === "no-private-key"));
  });

  it("break-it: handles malformed diff headers, binary hunks, and very long lines safely", () => {
    const longLine = "+" + "a".repeat(25_000);
    const diff = [
      "Binary files a/img.png and b/img.png differ",
      "diff --git a/scripts/foo.mjs b/scripts/foo.mjs",
      "+++ b/scripts/foo.mjs",
      longLine,
    ].join("\n");

    const violations = scanDiffLines(diff);
    assert.deepEqual(violations, []);
  });
});

describe("check-affected: classifyAffectedLanes", () => {
  it("positive: maps single-lane and shared-lib edits to the exact affected lanes", () => {
    assert.deepEqual(
      classifyAffectedLanes(["voicenote-ai/backend/src/server.mjs"]),
      ["voicenote-ai"],
    );
    assert.deepEqual(
      classifyAffectedLanes(["apps/grandwelkin/index.html"]),
      ["grandwelkin"],
    );
    assert.deepEqual(
      classifyAffectedLanes(["libs/ui/src/tokens.css"]),
      ["welkinbliss-admin", "welkinbliss-web"],
    );
    assert.deepEqual(
      classifyAffectedLanes(["proto/voicenote/v1/voicenote.proto"]),
      ["proto", "voicenote-ai"],
    );
  });

  it("negative: returns empty array for docs-only changes including per-app markdown", () => {
    assert.deepEqual(
      classifyAffectedLanes([
        "AGENTS.md",
        "ROADMAP.md",
        "docs/PORTFOLIO.md",
        "apps/web/PROJECT.md",
        "voicenote-ai/AGENTS.md",
      ]),
      [],
    );
  });

  it("break-it: handles empty input, duplicate paths, and nested paths deterministically", () => {
    assert.deepEqual(classifyAffectedLanes([]), []);
    assert.deepEqual(
      classifyAffectedLanes([
        "scripts/check-docs.mjs",
        "scripts/check-docs.mjs",
        "libs/db/src/client.ts",
      ]),
      ["scripts", "welkinbliss-admin", "welkinbliss-web"],
    );
  });
});
