import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO_ROOT, parseBaseArg } from "./lib/git.mjs";

const STEPS = [
  { name: "check:docs", script: "scripts/check-docs.mjs" },
  { name: "check:guardrails", script: "scripts/check-guardrails.mjs" },
  { name: "check:affected", script: "scripts/check-affected.mjs" },
];

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const base = parseBaseArg(process.argv.slice(2));
  console.log(`Running pregate against base: ${base}`);

  for (const step of STEPS) {
    console.log(`\n=== ${step.name} ===`);
    execFileSync("node", [step.script, "--base", base], {
      cwd: REPO_ROOT,
      stdio: "inherit",
    });
  }

  console.log("\npregate PASSED");
}
