# VoiceNote AI — Agent & Engineering Rules (`AGENTS.md`)

This file governs all AI coding agents and engineers working inside [`voicenote-ai/`](file:///home/antigravity/rahulrana95/grand_welkin_monorepo/voicenote-ai) and [`proto/voicenote/`](file:///home/antigravity/rahulrana95/grand_welkin_monorepo/proto/voicenote).

## 1. Non-Negotiable Architecture & Stack Rules
- **API Transport:** Use **gRPC / ConnectRPC** generated from `proto/voicenote/v1/*.proto` via `buf` and Bazel (`ts_proto_library` with `gen_connect_es = True`). Never hand-write duplicate TypeScript DTOs that mirror Protobuf messages. Plain HTTP is allowed *only* for R2 presigned multipart `PUT`/`GET`, Stripe/RevenueCat webhooks, OAuth/Magic-Link redirects, and SSR `/s/:token` share pages.
- **State Management:** Use **TanStack React Query** (`@connectrpc/connect-query`) for server state/caching/sync and **Zustand** for lean UI/controller state. Never store `currentTimeMs` in React component state during audio playback — drive active-word highlighting via binary search + `requestAnimationFrame` + direct DOM class toggle.
- **UI Systems:**
  - **Web (`frontend/`) & Admin (`admin/`):** **Mantine** + CSS Modules + shared tokens from `@voicenote/design-tokens`. No Tailwind CSS.
  - **Mobile (`ios/` & `android/`):** **Expo React Native + Tamagui (`@tamagui/babel-plugin`)** + native Swift/Kotlin audio modules + OS system fonts (no bundled heavy fonts). Target `< 25 MB` thinned binary and `< 2s` cold start.
- **Build System:** Every package and app must maintain a valid `BUILD.bazel` target matching the monorepo's Bazel + Gazelle conventions.

## 2. Security, Privacy & DLP Rules (Zero-Tolerance)
- **PostgreSQL RLS:** Never connect runtime services as `SUPERUSER`, table owner, or any role with `BYPASSRLS`. Every tenant table must have `ENABLE` + `FORCE ROW LEVEL SECURITY` with both `USING` and `WITH CHECK`. Every query runs inside `withTenantTx(userId, fn)` using parameterized `set_config('app.current_user_id', $1, true)`.
- **Zero PII in Logs & Analytics:** Never log transcripts, audio bytes, presigned URLs, JWTs, or emails. BullMQ job payloads must contain opaque IDs only (`{user_id, note_id, audio_id}`).
- **Uploads & Media:** Always upload to `staging/{user_id}/{upload_id}` with signed exact `content-length` + `x-amz-checksum-sha256`, verify via `HeadObject`, and promote to immutable `verified/`. Run FFmpeg/PDF parsers in secret-free, `--network=none` sandboxes.
- **Two-Party Consent & Biometrics:** Speaker diarization is strictly **ephemeral per-note** (`Speaker 1`, `Speaker 2`). **Never store cross-note biometric voiceprints or speaker voice embeddings.**
- **AI Grounding & Prompt Injection:** Wrap untrusted transcripts/web pages in per-request random-nonce XML delimiters, strip invisible Unicode tag chars (`U+E0000–U+E007F`), ban raw HTML and external `![]()` images in AI output, and run the deterministic post-verifier on every `timestamp_ms` and `evidence_quote`.
- **Mobile Storage:** Encrypt local SQLite with **SQLCipher** (`op-sqlite`) and local 30s audio chunks; exclude from iCloud (`NSURLIsExcludedFromBackupKey=true`) and Android Auto Backup (`android:allowBackup="false"`).
- **Webhooks & Share Links:** Verify Stripe HMAC + RevenueCat Bearer token + subscriber API re-fetch; store idempotency keys durably in Postgres (`UNIQUE(provider, event_id)`). Store only `SHA-256(token)` for share links and serve `/s/*` with `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, and `Cache-Control: private, no-store`.

## 3. Performance, Sync & Accessibility Rules
- **Sync:** Use append-only `sync_events(seq BIGSERIAL)` with commit-safe snapshot watermarks and 90-day delete tombstones — never `updated_at` cursors.
- **`pgvector`:** Use `halfvec`, 64-way `user_id` hash partitioning, `pgvector >= 0.8.0` iterative scan, and exact SIMD cosine scan for users with `< 2,000` chunks. Store word-level timestamps in R2 (`words_v{n}.msgpack.gz`), never per-word rows in Postgres.
- **Accessibility (WCAG 2.2 AA/AAA):** Never use unverified contrast tokens. Interactive borders must meet `>= 3.0:1` (`#697284` in dark mode); text must meet `>= 4.5:1` (`#95A3FF` accent, `#F08080` record in dark mode). Scope `Space`/`J`/`K` shortcuts strictly to focused player; force `dir="ltr"` on audio scrubber & `<bdi>` timecodes even in Arabic RTL; never fire spoken VoiceOver/TalkBack announcements while the mic is hot without headphones.

## 4. Required Verification Before Merging Any PR
1. `pnpm -r test` (unit + WCAG contrast + security/RLS contract tests).
2. `buf lint` & `buf breaking` (when `proto/` changes).
3. Playwright Web/A11y/CWV E2E & Maestro Mobile E2E suites for affected journeys.
4. AI Eval Gate (`eval/`) whenever prompts, schemas, or STT/LLM adapters change.
5. **End-of-Wave Video Walkthrough:** After completing each wave, produce a slow-paced, human-speed `.mp4` walkthrough video covering all newly built features and edge cases with natural spoken audio narration (Playwright + `ffmpeg` + neural TTS for Web/Admin/Mobile-viewport; Maestro + `xcrun simctl` / `adb screenrecord` scripts for native device runs).

## 5. Project Skills
Load the relevant skill under `.claude/skills/` before editing:
- `voicenote-architecture` — system layout, ConnectRPC + React Query + Zustand, Bazel targets
- `voicenote-security-rls-dlp` — RLS, crypto-shredding, SSRF, MCP, GDPR/DPDP/BIPA guardrails
- `voicenote-ui-mantine-tamagui` — Mantine + Tamagui token system, subtle dark mode, RTL & WCAG 2.2
- `voicenote-ai-eval-grounding` — STT adapter, Claude structured JSON, quote verifier, eval gates
