# Grand Welkin Monorepo — Roadmap

Single ranked backlog across all product lanes. Every PR must reference a row ID using `Roadmap: <ID> <Status> <PR or branch>` in its commit message and PR body.

## How Rows Are Ranked

Pick the lowest-numbered unblocked row in your lane, in strict priority order:
1. **P0 — Broken live behavior / security / data loss:** crashes, wrong output, RLS/DLP holes, layout shifts, broken auth.
2. **P1 — Launch readiness & automated gates:** pre-gate harnesses, unit/integration/E2E/a11y/privacy coverage, Lighthouse/CWV, store readiness.
3. **P2 — High-impact features & integrations:** real external adapters, validated user-facing features.
4. **P3 — Polish, refactors & non-urgent improvements.**

## Statuses

- `Todo` — Ready to pick up.
- `In progress` — Active branch/PR open.
- `Blocked` — Waiting on a named blocker (owner decision, secret/API key, or prerequisite row).
- `Done` — Merged and verified.
- `Parked` — Intentionally deferred.

---

## Active Backlog

| ID | Lane | Priority | Status | Title | Blocker / Notes | ETA |
|---|---|---|---|---|---|---|
| `INFRA-001` | Platform | P1 | In progress | Establish monorepo governance spine (`AGENTS.md`, `START-HERE.md`, `PORTFOLIO.md`, `ROADMAP.md`, failure patterns, PR template) | PR 1 of governance stack | 2026-12-27 |
| `INFRA-002` | Platform | P1 | In progress | Build automated pre-gate harness (`check:docs`, `check:guardrails`, `check:affected`, `pregate`) with unit tests & CI workflow | PR 2 of governance stack (stacked on `INFRA-001`) | 2026-12-27 |
| `INFRA-003` | Platform | P1 | In progress | Add per-app `AGENTS.md`, `PROJECT.md`, `ARCHITECTURE.md` and multi-agent lane builder prompt | PR 3 of governance stack (stacked on `INFRA-002`) | 2026-12-27 |
| `INFRA-004` | Platform | P2 | Blocked | Verify Bazel `MODULE.bazel` pins (`bazel mod tidy`) and wire remote cache + `bazel-diff` in `bazel.yml` | Needs Bazel + remote cache credentials (owner) | 2027-01-15 |
| `INFRA-005` | Platform | P1 | In progress | Wire VoiceNote AI eval gate (`voicenote-ai/eval/`) into `.github/workflows/voicenote-ai.yml` and `scripts/check-affected.mjs` | PR 5 (stacked on `VN-001`) | 2026-12-27 |
| `WB-001` | WelkinBliss | P1 | Todo | Add Vitest + MSW unit/integration test suite for `apps/web` and enable it in `.github/workflows/web.yml` | Currently commented out in `web.yml` | 2027-01-05 |
| `WB-002` | WelkinBliss | P1 | Todo | Add Vitest unit/integration tests for `apps/admin` actions, auth gating, and `revalidate-web` cache invalidation | — | 2027-01-07 |
| `WB-003` | WelkinBliss | P2 | Blocked | Wire real Uplisting availability client (`libs/availability`) + webhook `revalidateTag` | Waiting on Uplisting partner API key (owner) | 2027-01-20 |
| `VN-001` | VoiceNote AI | P1 | In progress | Run & automate Wave 6 AI Eval Gate (`eval/`) in CI for prompt/schema/STT/LLM changes | PR 4 (`vn-001-ai-eval-gate`); CI wiring isolated in `INFRA-005` | 2026-12-27 |
| `VN-002` | VoiceNote AI | P1 | Todo | Complete Wave 7 release readiness: load test, 2h device recording sign-off, and App Store / Play Store submission checklist | See `voicenote-ai/docs/task-plan.md` | 2027-01-12 |
| `GW-001` | Grand Welkin | P1 | Blocked | Complete `grandwelkin.com` go-live checklist (Vercel domain, DNS, MX/SPF/DKIM, Search Console, Bing Webmaster) | Needs registrar & Vercel access (owner) | 2027-01-10 |
