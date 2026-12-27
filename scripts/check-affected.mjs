import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO_ROOT, parseBaseArg, getChangedFiles } from "./lib/git.mjs";

export function classifyAffectedLanes(changedFiles) {
  const lanes = new Set();

  for (const file of changedFiles) {
    if (file.endsWith(".md")) continue;
    if (file.startsWith("scripts/")) {
      lanes.add("scripts");
    }
    if (file.startsWith("proto/")) {
      lanes.add("proto");
      if (file.startsWith("proto/voicenote/")) {
        lanes.add("voicenote-ai");
      }
    }
    if (file.startsWith("voicenote-ai/")) {
      lanes.add("voicenote-ai");
    }
    if (file.startsWith("apps/web/") || file.startsWith("libs/availability/")) {
      lanes.add("welkinbliss-web");
    }
    if (file.startsWith("apps/admin/") || file.startsWith("libs/images/")) {
      lanes.add("welkinbliss-admin");
    }
    if (file.startsWith("libs/ui/") || file.startsWith("libs/db/") || file.startsWith("supabase/")) {
      lanes.add("welkinbliss-web");
      lanes.add("welkinbliss-admin");
    }
    if (file.startsWith("apps/grandwelkin/") || file.startsWith("apps/grandwelkin-e2e/")) {
      lanes.add("grandwelkin");
    }
  }

  return Array.from(lanes).sort();
}

function hasBinary(bin) {
  const res = spawnSync("which", [bin], { stdio: "ignore" });
  return res.status === 0;
}

function runCommand(cmd, args, cwd = REPO_ROOT, env = process.env) {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, { cwd, env, stdio: "inherit" });
}

function runLaneChecks(lane) {
  switch (lane) {
    case "scripts":
      runCommand("node", ["--test", "scripts/pregate.test.mjs"]);
      return { lane, status: "passed" };

    case "proto":
      if (!hasBinary("buf")) {
        console.warn("  [not verified] buf is not installed in this environment");
        return { lane, status: "not verified (buf unavailable)" };
      }
      runCommand("buf", ["lint"]);
      return { lane, status: "passed" };

    case "voicenote-ai":
      runCommand(
        "node",
        [
          "--test",
          "voicenote-ai/packages/design-tokens/src/tokens.test.mjs",
          "voicenote-ai/backend/src/wave1.test.mjs",
          "voicenote-ai/backend/src/wave2.test.mjs",
          "voicenote-ai/backend/src/wave3.test.mjs",
          "voicenote-ai/backend/src/wave4_5.test.mjs",
          "voicenote-ai/backend/src/wave6_7.test.mjs",
          "voicenote-ai/backend/src/prod_security.test.mjs",
          "voicenote-ai/mobile/mobile.test.mjs",
          "voicenote-ai/eval/eval_gate.test.mjs",
        ],
        REPO_ROOT,
        { ...process.env, NODE_ENV: "test" },
      );
      runCommand("node", ["voicenote-ai/eval/run_eval_gate.mjs"], REPO_ROOT, {
        ...process.env,
        NODE_ENV: "test",
      });
      return { lane, status: "passed" };

    case "welkinbliss-web":
      runCommand("pnpm", ["--filter", "@welkinbliss/web", "typecheck"]);
      runCommand("pnpm", ["--filter", "@welkinbliss/web", "build"]);
      return { lane, status: "passed" };

    case "welkinbliss-admin":
      runCommand("pnpm", ["--filter", "@welkinbliss/admin", "typecheck"]);
      runCommand("pnpm", ["--filter", "@welkinbliss/admin", "build"]);
      return { lane, status: "passed" };

    case "grandwelkin":
      runCommand("pnpm", ["--filter", "@grandwelkin/e2e", "test:e2e"]);
      return { lane, status: "passed" };

    default:
      throw new Error(`Unknown lane: ${lane}`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const base = parseBaseArg(process.argv.slice(2));
  const changed = getChangedFiles(base, REPO_ROOT);
  const lanes = classifyAffectedLanes(changed);

  if (lanes.length === 0) {
    console.log(`check:affected PASSED (docs-only / no code lanes affected vs ${base})`);
    process.exit(0);
  }

  console.log(`Affected lanes vs ${base}: ${lanes.join(", ")}`);
  const summary = [];
  for (const lane of lanes) {
    summary.push(runLaneChecks(lane));
  }
  console.log("\ncheck:affected summary:");
  for (const item of summary) {
    console.log(`  - ${item.lane}: ${item.status}`);
  }
}
