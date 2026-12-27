# Portfolio & Lane Ownership Map

Every product in `rahulrana95/grand_welkin_monorepo` operates as an isolated **lane** with its own roadmap prefix, build/test commands, CI workflow, and deploy target.

---

## Product Lanes

| Lane | Prefix | Paths Owned | Shared Deps (Read-Only for Lane Builders) | CI Workflow | Deploy Target |
|---|---|---|---|---|---|
| **VoiceNote AI** | `VN-` | `voicenote-ai/**` | `proto/voicenote/v1/**` | `.github/workflows/voicenote-ai.yml`, `buf.yml` | Cloud / Mobile Stores (iOS + Android) + Web + Admin |
| **WelkinBliss Web** | `WB-` | `apps/web/**` | `libs/ui`, `libs/db`, `libs/availability`, `supabase/` | `.github/workflows/web.yml` | Next.js standalone (`apps/web/Dockerfile`) / Vercel |
| **WelkinBliss Admin** | `WB-` | `apps/admin/**` | `libs/ui`, `libs/db`, `libs/images`, `supabase/` | `.github/workflows/admin.yml` | Next.js / Vercel |
| **Grand Welkin Site** | `GW-` | `apps/grandwelkin/**`, `apps/grandwelkin-e2e/**` | None (pure static, no `package.json`) | `.github/workflows/grandwelkin.yml` | Vercel static (`apps/grandwelkin`) |
| **Platform / Infra** | `INFRA-` | `libs/**`, `proto/**`, `supabase/**`, `scripts/**`, `.github/**`, `apps/api/**`, root configs | All | `.github/workflows/bazel.yml`, `buf.yml`, `pregate.yml` | Shared monorepo tooling |

---

## Where Checks Run

| Check | Local (`pnpm` / `node`) | CI (GitHub Actions) | Notes |
|---|---|---|---|
| **Docs & Roadmap Integrity** | `pnpm check:docs --base origin/main` | `pregate.yml` | Pure Node.js, < 1s |
| **Anti-Weakening Guardrails** | `pnpm check:guardrails --base origin/main` | `pregate.yml` | Pure Node.js, scans added lines in diff |
| **Affected Workspace Tests** | `pnpm check:affected --base origin/main` | Per-app workflows + `pregate.yml` | Routes only to changed lanes |
| **VoiceNote AI Tests** | `NODE_ENV=test node --test voicenote-ai/packages/design-tokens/src/tokens.test.mjs voicenote-ai/backend/src/wave1.test.mjs voicenote-ai/backend/src/wave2.test.mjs voicenote-ai/backend/src/wave3.test.mjs voicenote-ai/backend/src/wave4_5.test.mjs voicenote-ai/backend/src/wave6_7.test.mjs voicenote-ai/backend/src/prod_security.test.mjs voicenote-ai/mobile/mobile.test.mjs` | `voicenote-ai.yml` | Zero external services required |
| **WelkinBliss Typecheck & Build** | `pnpm --filter @welkinbliss/web typecheck && pnpm --filter @welkinbliss/web build` (and `admin`) | `web.yml`, `admin.yml` | Runs without Supabase creds via mock fallback |
| **WelkinBliss Visual Regression** | Docker `mcr.microsoft.com/playwright:v1.62.1-noble` | `web.yml`, `admin.yml` | Must use pinned image only |
| **WelkinBliss Lighthouse CWV** | `apps/web/lighthouserc.json` | `web.yml` | Performance >= 0.95, A11y 100, SEO 100 |
| **Grand Welkin E2E** | `pnpm --filter @grandwelkin/e2e test:e2e` | `grandwelkin.yml` | Mobile, tablet, desktop viewports |
| **Protobuf Lint & Breaking** | `buf lint` & `buf breaking --against '.git#branch=main'` | `buf.yml` | Required whenever `proto/` changes |
| **Bazel Polyglot Graph** | `bazel test //...` | `bazel.yml` | Affected cross-language graph |

---

## Lane Isolation Rules

1. A builder assigned to `VN-`, `WB-`, or `GW-` **must not** edit another product's directory.
2. If a task requires modifying `libs/**`, `proto/**`, `supabase/**`, `scripts/**`, `.github/**`, or root `package.json`/`pnpm-lock.yaml`, create an `INFRA-` row and ship the shared change in its own PR (or as the base PR in a stack).
3. Every PR must list the exact commands run and whether each check passed or was `not verified` (with reason).
