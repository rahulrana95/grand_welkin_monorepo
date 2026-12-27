# Start Here — `grand_welkin_monorepo`

This monorepo hosts multiple independently-deployable products under **RNP Grand Welkin LLP**, built on **pnpm workspaces + Bazel + Gazelle + Buf** (see [`docs/adr/0001-monorepo-build-system.md`](docs/adr/0001-monorepo-build-system.md)).

## 1. Prerequisites

- **Node.js** `>= 20` (CI runs Node 22)
- **pnpm** `9.12.0` (`corepack enable`)
- **Optional (polyglot / proto / visual):** `bazel`, `buf`, Docker (`mcr.microsoft.com/playwright:v1.62.1-noble` for deterministic visual baselines)

## 2. First-Time Setup

```bash
pnpm install --frozen-lockfile
```

## 3. Everyday Commands

### Governance & Pre-Gate (Run Before Every PR)
```bash
pnpm check:docs --base origin/main        # Validate ROADMAP, ADRs, and required docs
pnpm check:guardrails --base origin/main  # Reject .skip, @ts-ignore, TODO, secrets in diff
pnpm check:affected --base origin/main    # Run checks only for changed workspaces
pnpm pregate --base origin/main           # Run full pre-gate suite
```

### Per-Product Commands

| Product | Dev / Build | Tests / Verification |
|---|---|---|
| **Grand Welkin** (`apps/grandwelkin/`) | `python3 -m http.server 8000` (from `apps/grandwelkin`) | `pnpm --filter @grandwelkin/e2e test:e2e` |
| **WelkinBliss Web** (`apps/web/`) | `pnpm --filter @welkinbliss/web dev` / `build` | `pnpm --filter @welkinbliss/web typecheck` · `test:visual` |
| **WelkinBliss Admin** (`apps/admin/`) | `pnpm --filter @welkinbliss/admin dev` / `build` | `pnpm --filter @welkinbliss/admin typecheck` · `test:visual` |
| **VoiceNote AI** (`voicenote-ai/`) | `docker compose -f voicenote-ai/docker-compose.yml up -d` | `node --test voicenote-ai/packages/design-tokens/src/tokens.test.mjs` + backend/mobile suites (see `docs/PORTFOLIO.md`) |
| **Protobuf / Bazel** (`proto/`) | `pnpm proto:gen` · `pnpm build` | `pnpm proto:lint` · `pnpm proto:breaking` · `pnpm test` |

## 4. Where to Go Next

- **Product & lane map:** [`docs/PORTFOLIO.md`](docs/PORTFOLIO.md)
- **Rules & guardrails:** [`AGENTS.md`](AGENTS.md)
- **Past failure patterns:** [`docs/known-failure-patterns.md`](docs/known-failure-patterns.md)
- **Active backlog:** [`ROADMAP.md`](ROADMAP.md)
- **Architecture decisions:** [`docs/adr/README.md`](docs/adr/README.md)
- **Coding & testing skills:** [`.claude/skills/README.md`](.claude/skills/README.md)
