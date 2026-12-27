<!-- PR Title format: <LANE>: <what changes> (<ID>) -->

## Owner Decision Required (remove if none)
- None

## Summary
- **Closes / Updates:** `<ID>`
- **Lane:** `Platform` | `VoiceNote AI` | `WelkinBliss` | `Grand Welkin`
- **Impact:** What this moves (reliability, security, indexing, ranking, conversion, or velocity)
- **Touched routes / URLs / contracts:** (list full routes, endpoints, or proto packages, or `Docs-only`)

## Verification & Checks
List every command actually run and its exact outcome. Write `not verified (<reason>)` if a check could not run.

- [ ] `pnpm check:docs --base origin/main` —
- [ ] `pnpm check:guardrails --base origin/main` —
- [ ] `pnpm check:affected --base origin/main` —
- [ ] `pnpm pregate --base origin/main` —
- [ ] Visual / E2E / Lighthouse (if UI changed) —

**Tests:** `positive: 0 / negative: 0 / break-it: 0 / real-API: 0`

## Screenshots (required for any visitor-visible change)
- Before / After (375px, 768px, 1366px, 1920px; light & dark) or `N/A (no visual change)`

## Knowledge & Guardrails Checklist
- [ ] No `.skip`, `.only`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `TODO`, `FIXME`, or `HACK` added
- [ ] `PROJECT.md` / `ARCHITECTURE.md` updated (if routes, architecture, or behavior changed)
- [ ] Feature flags remain `false` in production for unlaunched work
- [ ] Zero secrets, tokens, or PII in code, logs, or PR description

Roadmap: <ID> <Status> <branch-or-PR>
