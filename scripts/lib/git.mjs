import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "..", "..");

export function parseBaseArg(argv, defaultBase = "origin/main") {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base" && argv[i + 1]) {
      return argv[i + 1];
    }
    if (argv[i].startsWith("--base=")) {
      return argv[i].slice("--base=".length);
    }
  }
  return defaultBase;
}

export function resolveBaseRef(base, cwd = REPO_ROOT) {
  try {
    execFileSync("git", ["rev-parse", "--verify", base], {
      cwd,
      stdio: ["ignore", "pipe", "ignore"],
    });
    return base;
  } catch {
    return "HEAD";
  }
}

export function getChangedFiles(base, cwd = REPO_ROOT) {
  const ref = resolveBaseRef(base, cwd);
  const out = execFileSync("git", ["diff", "--name-only", `${ref}...HEAD`], {
    cwd,
    encoding: "utf8",
  });
  const uncommitted = execFileSync("git", ["diff", "--name-only"], {
    cwd,
    encoding: "utf8",
  });
  const staged = execFileSync("git", ["diff", "--cached", "--name-only"], {
    cwd,
    encoding: "utf8",
  });
  const untracked = execFileSync(
    "git",
    ["ls-files", "--others", "--exclude-standard"],
    {
      cwd,
      encoding: "utf8",
    },
  );
  return Array.from(
    new Set(
      `${out}\n${uncommitted}\n${staged}\n${untracked}`
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ).sort();
}

export function getUnifiedDiff(base, cwd = REPO_ROOT) {
  const ref = resolveBaseRef(base, cwd);
  const committed = execFileSync("git", ["diff", "--unified=0", `${ref}...HEAD`], {
    cwd,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  const working = execFileSync("git", ["diff", "--unified=0"], {
    cwd,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  const staged = execFileSync("git", ["diff", "--cached", "--unified=0"], {
    cwd,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  return [committed, staged, working].filter(Boolean).join("\n");
}
