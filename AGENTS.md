# Grand Welkin Monorepo — Agent & Contributor Constitution (`AGENTS.md`)

Every contributor — human or AI — working in `rahulrana95/grand_welkin_monorepo` MUST follow these rules. Hard Rules 1 through 7 override everything else.

---

## Read First (In Order, Do Not Skip)

1. `AGENTS.md` (this file)
2. `START-HERE.md` and `docs/PORTFOLIO.md`
3. `docs/known-failure-patterns.md`
4. `ROADMAP.md`
5. `docs/adr/README.md` (never reverse an accepted ADR without a superseding ADR approved by the owner)
6. Your product lane's `AGENTS.md`, `PROJECT.md`, and `ARCHITECTURE.md`
7. Relevant skills under `.claude/skills/` (see `.claude/skills/README.md`)

---

## Hard Rules (1 to 7)

### Hard Rule 1 — No Performance or Budget Regressions
- **Public web (`apps/web`, `apps/grandwelkin`):** CLS must stay `0`; Lighthouse Performance `>= 0.95`, Accessibility `100`, SEO `100`. No page gets heavier without explicit owner sign-off.
- **VoiceNote AI (`voicenote-ai/`):** Mobile binary `< 25 MB` thinned, cold start `< 2s`; never store audio `currentTimeMs` in React component state (use `requestAnimationFrame` + direct DOM class toggle).

### Hard Rule 2 — Single Source of Truth & Reuse First
- Search the repository for an existing helper, component, type, or token before creating a new one.
- **Cross-service contracts:** Protobuf (`proto/`) via Buf + Bazel is the single source of truth (ADR 0001). Never hand-write duplicate DTOs that mirror Protobuf messages.
- **WelkinBliss data model:** `supabase/migrations/` is the single source of truth (ADR 0002).
- **Design values:** Come only from shared tokens (`libs/ui/src/tokens.css`, `voicenote-ai/packages/design-tokens/`). Never invent unverified colors or contrast tokens.

### Hard Rule 3 — Visual Approval & Pinned Baselines
- Any change a visitor sees requires **before and after screenshots** in the PR and **owner approval before merge**.
- Visual regression baselines are generated **only** in the pinned Playwright Docker image (`mcr.microsoft.com/playwright:v1.62.1-noble`). Never regenerate baselines on a mismatched host OS/browser.
- Zero axe accessibility violations; no horizontal scroll from `280 px` upward.

### Hard Rule 4 — Never Weaken the Gate
- **Banned in all code and tests:** `.skip`, `.only`, `fixme`, `todo` tests, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `expect.soft`, `TODO`, `FIXME`, `XXX`, `HACK`, `--update-snapshots=all`, loosened screenshot tolerances, or weakened Lighthouse/coverage budgets.
- If a check fails, fix the root cause. If blocked, stop and document the exact blocker in the PR.

### Hard Rule 5 — Feature Flags & Strict Lane Isolation
- **One task, one PR, one lane.** Keep non-generated diffs concise (~200–300 changed lines where practical; split larger work into stacked PRs).
- An unlaunched feature ships behind a feature flag, **off (`false`) in production**. Agents never flip a production flag on and never merge directly to `main`.
- **Lane isolation:** A lane builder modifies only its own lane folder (`apps/web/`, `apps/admin/`, `apps/grandwelkin/`, or `voicenote-ai/`), plus `ROADMAP.md` and `docs/` for its own row. Changes to shared `libs/`, `proto/`, `scripts/`, `.github/`, or root configs (`package.json`, `pnpm-lock.yaml`, `MODULE.bazel`) must be isolated in an `INFRA-*` PR.
- No new dependency that modifies `pnpm-lock.yaml` or `go.mod` without owner approval.

### Hard Rule 6 — Security, Privacy & Zero-Tolerance DLP
- **Secrets:** Never put a secret, API key, token, or personal email in code, commits, logs, or PR text.
- **VoiceNote AI:** PostgreSQL `FORCE ROW LEVEL SECURITY` on every tenant table; never connect runtime services as `SUPERUSER` or `BYPASSRLS`; zero PII in logs/BullMQ payloads; ephemeral per-note speaker diarization only (never store cross-note biometric voiceprints); deterministic post-verifier on all AI quotes/timestamps (see `voicenote-ai/AGENTS.md`).
- **WelkinBliss:** Admin routes gated on Supabase Auth + privileged role (`admin`/`staff`) via middleware and RLS; public visitors never authenticate and book via WhatsApp deep links.
- **Grand Welkin (`grandwelkin.com`):** Zero cookies, zero analytics, zero third-party scripts.

### Hard Rule 7 — Truthfulness & Verification Discipline
- Never claim a check passed that you did not run.
- Never invent numbers, traffic figures, benchmarks, or test counts.
- Explicitly write `not verified` whenever an environment tool (e.g., `bazel`, `buf`, Docker, external API) is unavailable.
- Always write the failing test first (positive, negative, and break-it cases) and confirm it fails before implementing the fix.

---

## Standard PR Workflow

1. Pick the highest-priority unblocked row in `ROADMAP.md` for your lane.
2. Branch from the latest base (`origin/main`, or parent branch when stacking PRs) using `<prefix>-<ID>-<short-slug>` (e.g., `wb-002-uplisting-client` or `infra-002-pregate-harness`).
3. Run the verification commands in order before marking a PR READY:
   ```bash
   pnpm check:docs --base origin/main
   pnpm check:guardrails --base origin/main
   pnpm check:affected --base origin/main
   pnpm pregate --base origin/main
   ```
4. Update `PROJECT.md` (and `ARCHITECTURE.md` if routes/contracts changed) in the same PR.
5. Include `Roadmap: <ID> <Status> <PR or branch>` in the commit message and PR body using `.github/pull_request_template.md`.
