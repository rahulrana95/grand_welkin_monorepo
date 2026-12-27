# Known Failure Patterns

Every entry below records a failure pattern that breaks CI gates, causes silent regressions, or violates security/performance invariants. Read all entries before writing code; append a 3-line entry whenever a new failure slips past local checks.

---

## Build, Tooling & CI

1. **Playwright visual baseline OS/font drift**
   - *Symptom:* `test:visual` fails in CI with pixel diffs on text/fonts even though local Playwright passed.
   - *Cause:* Baselines were regenerated on macOS or a non-pinned Linux image instead of `mcr.microsoft.com/playwright:v1.62.1-noble`.
   - *Rule:* Never run `--update-snapshots` outside the pinned Docker image; never pass `--update-snapshots=all`.

2. **Commented-out or skipped test gates**
   - *Symptom:* Regressions reach `main` while CI stays green.
   - *Cause:* `.skip`, `.only`, `@ts-ignore`, `eslint-disable`, or commented-out CI test steps hide broken assertions.
   - *Rule:* Enforce `pnpm check:guardrails`; fix root causes instead of muting checks.

3. **Unverified environment claims**
   - *Symptom:* PR claims `bazel test //...` or `buf lint` passed in a container where `bazel`/`buf` are not installed.
   - *Cause:* Copying template commands into PR descriptions without executing them.
   - *Rule:* Run every command you report; mark unavailable tools explicitly as `not verified (tool not installed)`.

---

## VoiceNote AI (`voicenote-ai/`)

4. **React state used for audio `currentTimeMs`**
   - *Symptom:* Frame drops and high CPU during playback/word highlighting.
   - *Cause:* Storing `currentTimeMs` in `useState` triggers 60fps React re-renders across the transcript tree.
   - *Rule:* Drive active-word highlighting via binary search + `requestAnimationFrame` + direct DOM class toggle (see `voicenote-ai/AGENTS.md`).

5. **PostgreSQL RLS bypassed by privileged role or missing `WITH CHECK`**
   - *Symptom:* Cross-tenant read/write leak in multi-tenant tables.
   - *Cause:* Connecting runtime services as `SUPERUSER`/`BYPASSRLS` or forgetting `FORCE ROW LEVEL SECURITY` + `WITH CHECK`.
   - *Rule:* Every tenant table requires `ENABLE` + `FORCE ROW LEVEL SECURITY` and all queries must run inside `withTenantTx(userId, fn)`.

6. **AI provider key fallback mismatch**
   - *Symptom:* Summarization skipped when `ANTHROPIC_API_KEY` is configured without `GEMINI_API_KEY` (fixed in PR #44).
   - *Cause:* Guard condition checked only one provider's key instead of any configured summarization provider.
   - *Rule:* Always test each supported AI provider key independently in unit tests (positive + negative + fallback).

7. **PII or presigned URLs leaked into logs or BullMQ payloads**
   - *Symptom:* Transcript text, emails, JWTs, or signed R2 URLs appear in structured logs or Redis job queues.
   - *Rule:* Pass opaque IDs only (`{user_id, note_id, audio_id}`) in BullMQ jobs and redact sensitive fields from all loggers.

---

## WelkinBliss (`apps/web/`, `apps/admin/`, `libs/`)

8. **Supabase-only assumptions breaking credential-free CI builds**
   - *Symptom:* `apps/web` or `apps/admin` build/visual tests crash in CI when `NEXT_PUBLIC_SUPABASE_URL` is unset.
   - *Cause:* Code calls Supabase client unconditionally without checking `hasSupabase()` fallback.
   - *Rule:* All Supabase paths must cleanly fall back to mocks behind `hasSupabase()` so builds and visual tests work without secrets (ADR 0002).

9. **Stale public cache after admin edits**
   - *Symptom:* Property, photo, pricing, or site-copy updates in `apps/admin` do not appear on `apps/web`.
   - *Cause:* Missing on-demand tag revalidation (`/api/revalidate` for `catalogue`, `site-copy`, or availability tags).
   - *Rule:* Every admin mutation must trigger the matching `revalidateTag` call and verify cache invalidation in tests.

---

## Grand Welkin (`apps/grandwelkin/`)

10. **Adding a `package.json` or third-party script to `apps/grandwelkin/`**
    - *Symptom:* Static site bloats beyond ~5 KB gzipped, breaks CSP (`default-src 'self'`), or violates its zero-cookie privacy statement.
    - *Rule:* Keep `apps/grandwelkin/` pure static with zero dependencies; all test tooling stays in `apps/grandwelkin-e2e/`.
