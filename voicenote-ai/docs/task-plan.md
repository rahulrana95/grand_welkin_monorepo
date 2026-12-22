# VoiceNote AI — Parallel Engineering Task Plan & E2E Regression Strategy

**Stack Updates Locked:**
- **API Transport:** **gRPC / ConnectRPC** (`proto/voicenote/v1/*.proto` via `buf` — fits [`grand_welkin_monorepo`](file:///home/antigravity/rahulrana95/grand_welkin_monorepo) natively). Uses binary HTTP/2 gRPC + `@connectrpc/connect-web` + **`@connectrpc/connect-query`** (first-class integration with **TanStack React Query**).
  - *Plain HTTP kept only where external standards require it:* R2 presigned multipart `PUT`/`GET`, Stripe/RevenueCat webhooks, OAuth/Magic-Link redirects, and SSR public `/s/:token` share pages.
- **Client State:** **TanStack React Query** (server cache, optimistic mutations, delta sync) + **Zustand** (lean client/UI state: recorder state machine, live scratchpad, audio player controller with transient `subscribe` + `requestAnimationFrame` for 0-re-render word highlighting, theme, locale, sheets).
- **UI:** **Mantine** (Web & Admin) + **Tamagui** (iOS & Android) + **WCAG-verified Light & Subtle Dark tokens**.

---

## Parallel Execution Dependency Graph

```mermaid
flowchart LR
    W0["Wave 0: Repo, AGENTS.md, Skills & Proto Contracts"] --> W1["Wave 1: Parallel Core Foundations (DB/RLS · Auth/Quota · Design Tokens · App Shells)"]
    W1 --> W2["Wave 2: Parallel Capture & Ingestion (Resumable R2 · Mobile Native Audio · Web Studio · URL/PDF Sandbox)"]
    W2 --> W3["Wave 3: Parallel AI, Search & Sync (STT+Claude+Verifier · pgvector Hybrid Search · Delta Sync & Notify)"]
    W3 --> W4["Wave 4: Parallel Feature UIs (Mobile Journeys 1-4 · Web Editor/SEO/Share · Admin Telemetry · MCP Server)"]
    W4 --> W5["Wave 5: Parallel Billing, Privacy & i18n (Stripe+RevenueCat · Crypto-Shredding/GDPR/DPDP · 12 Locales+RTL)"]
    W5 --> W6["Wave 6: Parallel E2E & Hardening Suites (Playwright Web/A11y · Maestro Mobile · Security/Chaos · AI Eval Gate)"]
    W6 --> W7["Wave 7: Release Readiness (Load Test · Device 2h Sign-off · ASO/Store Submission)"]
```

---

## Wave 0 — Workspace, Governance & Proto Contracts *(Sequential Foundation)*

| ID | Task | Track | Details & Deliverables | Verification / Break-It Gate |
| --- | --- | --- | --- | --- |
| **T0.1** | Project root scaffold | Infra | Create `<project-root>/` with `frontend/`, `admin/`, `backend/`, `ios/`, `android/`, `packages/design-tokens/`, `packages/proto-gen/`, `eval/`, `e2e/`. Wire into `pnpm-workspace.yaml`. | `pnpm -r list` resolves cleanly. |
| **T0.2** | `AGENTS.md` & Project Skills | Governance | Write root & project `AGENTS.md` (strict rules: no `BYPASSRLS`, no PII in logs, Mantine/Tamagui token discipline, WCAG contrast, Proto-first) + skills (`voicenote-proto`, `voicenote-rls`, `voicenote-ui-tokens`, `voicenote-eval`). | Lint/check skill YAML & paths. |
| **T0.3** | Protobuf v1 schemas (`buf`) | Proto | Define `auth.proto`, `notes.proto`, `uploads.proto`, `sync.proto`, `ai.proto`, `billing.proto`, `shares.proto`, `admin.proto` with `buf.validate` rules & generate TS/ConnectRPC + React Query hooks. | `buf lint` + `buf breaking` pass. |
| **T0.4** | Local dev & test infra | Infra | Docker Compose for Postgres 16 (`pgvector 0.8+`), PgBouncer, Redis 7, MinIO (R2-compatible), Mailpit, and Testcontainers harness. | `docker compose up` healthy in < 15s. |

---

## Wave 1 — Core Foundations *(All 5 Tasks Run in Parallel)*

| ID | Task | Track | Details & Deliverables | Verification / Break-It Gate |
| --- | --- | --- | --- | --- |
| **T1.1** | Postgres Schema, Roles & `FORCE RLS` | Backend | Migrations for all core tables + `sync_events(seq BIGSERIAL)` + `quota_reservations` + `scheduled_notifications` + 64-way partitioned `embeddings(halfvec)`. Split roles (`db_migrator` vs `app_runtime`), `withTenantTx` wrapper. | **Test:** `app_runtime` with unset context returns 0 rows; cross-tenant read/write fails. |
| **T1.2** | Auth, `__Host-` Cookies & Revocation | Backend | Apple/Google OAuth (`email_verified` check), 2-step `GET→POST` email magic link, EdDSA JWT + rotating refresh tokens, Redis `revoked_before` + `jti` blocklist, 30s realtime ticket endpoint, App Attest / Play Integrity hooks. | **Test:** Reused refresh token revokes family; revoked user blocked on RPC + SSE immediately. |
| **T1.3** | Shared Design Tokens (`packages/design-tokens`) | UI | Single source of truth for WCAG-verified Light & Subtle Dark tokens (`#131519`, `#1A1D23`, `#697284` control border, `#95A3FF` accent, `#F08080` record, AAA `#ABB2C0` muted), exporting Mantine `createTheme()` and Tamagui `createThemes()`. | **Test:** Automated contrast script verifies ≥ 4.5:1 text & ≥ 3.0:1 UI borders. |
| **T1.4** | Web & Admin Next.js + Mantine Shells | Web / Admin | Scaffold `frontend/` (`(marketing)` + `(app)` split, `<ColorSchemeScript />`, ConnectRPC + React Query provider, Zustand stores, `next-intl` + RTL) and `admin/` (separate config, WebAuthn/FIDO2 guard, Mantine Charts). | **Test:** Both build cleanly; Lighthouse CWV baseline ≥ 95 on `(marketing)`. |
| **T1.5** | Mobile Expo + Tamagui + SQLCipher Shell | Mobile | Scaffold `ios/` & `android/` (Expo SDK 52+, `@tamagui/babel-plugin`, `op-sqlite` + SQLCipher + Keychain/StrongBox key, `allowBackup="false"`, ConnectRPC + React Query + Zustand, OS system fonts). | **Test:** Typecheck + bundle size budget check (`< 25 MB` target). |

---

## Wave 2 — Capture, Resumable Uploads & Ingestion *(All 5 Tasks Run in Parallel)*

| ID | Task | Track | Details & Deliverables | Verification / Break-It Gate |
| --- | --- | --- | --- | --- |
| **T2.1** | Resumable R2 Uploads & Two-Phase Quota | Backend | `UploadService` (ConnectRPC): `InitUpload` (atomic `SELECT ... FOR UPDATE` quota reservation, signed exact `content-length` + `sha256` into `staging/`), `CompleteUpload` (`HeadObject` ETag verify → immutable `verified/` copy, reconcile actual duration). 24h `AbortIncompleteMultipartUpload`. | **Test:** 10 parallel uploads cannot exceed quota; post-complete PUT overwrite cannot alter `verified/` object. |
| **T2.2** | iOS Native Audio, Dynamic Island & Watchdog | iOS | Swift native module: `AVAudioEngine` + `AVAudioConverter` (16 kHz mono AAC/Opus), 30s encrypted local chunks, `interruptionNotification` + Bluetooth HFP route recovery, 0 dB mic-silence watchdog, `ActivityKit` Live Activity / Dynamic Island, Share Extension (WhatsApp), `ENOSPC` guard. | **Test:** Simulated interruption, HFP route switch, & disk-full unit/XCTest suite. |
| **T2.3** | Android Native Audio, WorkManager & Share | Android | Kotlin native module: `AudioRecord` + `MediaCodec` + `MediaMuxer` (zero-gap 30s chunks), `FOREGROUND_SERVICE_TYPE_MICROPHONE`, `WorkManager` 2–5 min batched cellular uploads, OEM battery-exemption prompt, Quick Settings Tile, Share Intent (WhatsApp). | **Test:** Instrumented chunk continuity & WorkManager retry tests. |
| **T2.4** | Egress-Isolated URL / YouTube / PDF Importer | Backend | Isolated worker with socket-level IP pinning (blocks RFC1918/IPv6/IMDS/CGNAT), max 3 validated redirects, `yt-dlp` YouTube-only allowlist, HTML readability + sandboxed PDF text extractor (`--network=none` / page & memory caps). | **Test:** SSRF negative suite (`169.254.169.254`, `[::ffff:169.254.169.254]`, DNS rebind, 302 loop) all rejected. |
| **T2.5** | Web Browser Recorder & Dropzone | Web | MediaRecorder AAC/Opus capture with `beforeunload` tab-close guard (`FR-1.6`), Mantine Dropzone (up to 1 GB) wired to multipart R2 upload with pause/resume, and Quick Dictate mode. | **Test:** Playwright upload resume & tab-close warning test. |

---

## Wave 3 — AI Pipeline, Hybrid Search, Sync & Notifications *(All 5 Tasks Run in Parallel)*

| ID | Task | Track | Details & Deliverables | Verification / Break-It Gate |
| --- | --- | --- | --- | --- |
| **T3.1** | STT Worker Pool & Sandboxed FFmpeg | AI / Backend | Swappable STT adapter (Deepgram primary + AssemblyAI failover). Direct R2 URL bypass for canonical mobile audio; ephemeral NVMe scratch disk + secret-free gVisor/`nsjail` FFmpeg for non-canonical/video imports. Persist `stt_external_job_id`; offload word alignment (`words_v{n}.msgpack.gz`) to R2. | **Test:** Worker kill mid-job resumes polling same vendor ID (zero double-billing); decompression bomb rejected. |
| **T3.2** | Claude Pipeline, Quote Verifier & Dual Limiter | AI / Backend | Redis Lua Dual Token Bucket (RPM + ITPM) + `moveToDelayed` Full Jitter. Random-nonce XML delimiters, invisible Unicode strip, optional Pre-LLM DLP redaction, Haiku/Sonnet routing + prompt caching, blends live scratchpad notes, deterministic post-verifier (strips ungrounded claims/action items). | **Test:** Prompt-injection & hallucination unit suite; 429 storm does not burn `attemptsMade`. |
| **T3.3** | Hybrid `pgvector` Search & Grounded RAG | AI / Backend | `SearchService` & `AskService` (ConnectRPC): B-tree exact SIMD scan (`< 2,000` chunks) + partitioned HNSW (`pgvector 0.8+` iterative scan), SQL RRF fusion (`400ms` timeout + lexical fallback), hard similarity threshold `"Not found"` abstention, clickable `[MM:SS]` citations. | **Test:** 1,000-note latency `< 500ms`; 25 adversarial unanswerable queries return `"Not found"` ≥ 98%. |
| **T3.4** | Commit-Safe Delta Sync & Realtime Push | Backend | `SyncService` (ConnectRPC): `sync_events(seq BIGSERIAL)` with `pg_snapshot_xmin` high-watermark, 90-day delete tombstones, `410 Gone` resync trigger, 3-way diff-match-patch segment merge, backpressure-safe SSE/gRPC stream invalidation. | **Test:** Concurrent out-of-order Tx commit test proves zero missed rows; offline conflict preserves both copies. |
| **T3.5** | Durable Notifications & Export Workers | Backend | Postgres `scheduled_notifications` (`FOR UPDATE SKIP LOCKED`) for 10 AM local-time 2-day trial reminders (Push + Email fallback), APNs/FCM token pruning, and `--network=none` PDF/Docx/MD/TXT/SRT/VTT export worker. | **Test:** Generated PDF/Docx/SRT/VTT parse cleanly; external image tag in markdown blocked in PDF. |

---

## Wave 4 — Full Feature UIs, Admin & MCP *(All 5 Tasks Run in Parallel)*

| ID | Task | Track | Details & Deliverables | Verification / Break-It Gate |
| --- | --- | --- | --- | --- |
| **T4.1** | Mobile Journeys 1 & 2 (Onboarding, Capture, Note) | Mobile | Tamagui screens: 3-card onboarding, Home + Quick Dictate toggle, Live Recording + Scratchpad + Tap-to-Mark + 0 dB Watchdog alert, Processing queue, Note View (Summary, Synchronized Transcript with Hinglish/EN toggle, Speaker Rename / Templates / Rewrite sheets). | **Test:** Maestro Journey 1 & 2 flows + VoiceOver zero-mic-leakage check. |
| **T4.2** | Mobile Journeys 3 & 4 (Ask, Actions, Import, Share) | Mobile | Tamagui screens: Ask My Notes (note/library scope), Verified Action Items, Library + Hybrid Search + 30-day Trash, Unified Import (Files + YouTube/Pod + Web/PDF), Export & Revocable Share Link. | **Test:** Maestro Journey 3 & 4 flows. |
| **T4.3** | Web Studio, Free SEO Tools & Share Viewer | Web | Mantine `AppShell` 3-pane studio with **0-re-render `rAF` audio-word sync** + `@tanstack/react-virtual`, `Spotlight ⌘K`, interactive Summary/Ask/Rewrite aside, SSG Landing + Free SEO mini-tools (Turnstile-gated), and `/s/:token` viewer (`noindex`, `no-referrer`, `no-store`). | **Test:** Playwright Web Studio + INP < 100ms on 2h transcript + revoked share returns 404 in < 5s. |
| **T4.4** | Admin Portal (Quality, COGS, Growth & WORM) | Admin | Isolated Mantine Admin: weekly WER/Hinglish/hallucination eval dashboard, live COGS % vs 30% cap, per-user cost-cap controls, RevenueCat Offering A/B + Cross-ASO/UGC metrics, dual-control JIT break-glass, WORM audit sink. | **Test:** RBAC denies non-admin; every admin mutation writes WORM audit record. |
| **T4.5** | Read-Only MCP Server (v1.1 Ready) | Backend | OAuth 2.1 + PKCE + RFC 8707 `resource`, granular scopes, folder allowlist (Private excluded), hashed `vn_pat_` tokens (90d TTL), trust-tier tagging, user-visible MCP audit log. | **Test:** MCP cannot read excluded folder; revoked token fails immediately. |

---

## Wave 5 — Billing, Privacy/Compliance & Worldwide i18n *(All 4 Tasks Run in Parallel)*

| ID | Task | Track | Details & Deliverables | Verification / Break-It Gate |
| --- | --- | --- | --- | --- |
| **T5.1** | Unified Stripe + RevenueCat Billing | Backend / Web / Mobile | Stripe Checkout/Portal (Web), RevenueCat SDK + PPP Offerings (iOS/Android), Postgres durable `UNIQUE(provider, event_id)` webhook ledger, RevenueCat Bearer + subscriber API re-fetch, unified `entitlements` table, 2-day trial reminder trigger/cancel. | **Test:** Duplicate webhook replay is idempotent; Mobile purchase unlocks Web Pro immediately. |
| **T5.2** | Crypto-Shredding, GDPR EU, DPDP & CCPA | Backend / Mobile / Web | Per-user KMS DEK encryption + DEK destruction on account delete + restore tombstone log; EU regional routing (Bedrock/Vertex EU + Deepgram EU); DPDP consent log + <18 gate + 6h CERT-In alert hook; `Sec-GPC: 1` honoring; Export All Data ZIP. | **Test:** Post-deletion DB/R2 ciphertext is permanently undecryptable; deleted user sessions/shares/MCP all fail. |
| **T5.3** | Worldwide Localization (12+ Locales + RTL) | Web / Mobile | `next-intl` (Web) + `i18next` (Mobile) for EN, HI, ES, FR, DE, IT, PT, NL, JA, KO, AR (full RTL mirroring with `dir="ltr"` audio player & `<bdi>` timecodes), localized PPP pricing display. | **Test:** Playwright RTL snapshot + zero CLS on Arabic & Devanagari font load. |
| **T5.4** | Full WCAG 2.2 AA/AAA Accessibility Pass | Web / Mobile | Player-scoped `Space`/`J`/`K` shortcuts + Settings disable/remap toggle, `scroll-padding-bottom: 112px`, `44×44px` `-10s`/`+10s` step buttons, `prefers-reduced-motion`, `prefers-contrast: more` AAA tokens, VoiceOver/TalkBack audit. | **Test:** `axe-core` zero violations across Light, Dark, High-Contrast, and Arabic RTL. |

---

## Wave 6 — Automated "Break-It" E2E & Regression Suites *(All 4 Suites Run in Parallel in CI)*

Every PR runs these suites automatically so **any regression breaks CI immediately**:

| ID | Suite | Tooling | What It Breaks On (Zero-Tolerance Gates) |
| --- | --- | --- | --- |
| **T6.1** | **Web & Admin E2E + CWV + A11y** | **Playwright + `@axe-core/playwright` + Lighthouse CI** | Full user journeys (Landing → Auth → Record/Upload → Hinglish Summary → Word-Sync Playback → Ask My Notes Cited & "Not Found" → Export → Share & Revoke 404 → Stripe Billing → Delete Account) across Light, Dark, and Arabic RTL; fails on any `axe` WCAG 2.2 AA violation or CWV regression (LCP > 1.8s, INP > 100ms, CLS > 0.05). |
| **T6.2** | **Mobile E2E (iOS & Android)** | **Maestro (YAML flows) + Native XCTest / Espresso** | End-to-end flows for Onboarding, Quick Dictate, Live Recording + Scratchpad + Marks + Watchdog, Offline SQLite Sync, Hinglish Transcript, Ask My Notes, WhatsApp Share Import, Paywall, and Delete Account; fails if thinned binary exceeds `25 MB`. |
| **T6.3** | **Backend Security, Chaos & Contract E2E** | **Vitest + Testcontainers (PG/Redis/MinIO) + `buf breaking`** | Breaks on any proto breaking change, RLS cross-tenant leak, parallel quota race bypass, presigned TOCTOU overwrite, SSRF IP/DNS-rebind leak, webhook replay, missed `sync_events` under concurrent writes, or PII appearing in logs/analytics. |
| **T6.4** | **AI Quality & Hallucination Eval Gate** | **Python/TS `eval/` Harness** | Runs on every prompt/model/STT change against LibriSpeech (`WER ≤ 8%`), AMI diarization, 30 Hinglish clips (`summary acc ≥ 90%`), 50 golden notes (`hallucinated actions < 5%`, `100% valid JSON`), and 25 adversarial unanswerable queries (`"Not found" ≥ 98%`). |

---

## Wave 7 — Production Launch & Store Sign-Off *(Parallel Tracks)*

| ID | Task | Track | Details |
| --- | --- | --- | --- |
| **T7.1** | Load & Soak Testing (`k6`) | Backend | Simulate 10K MAU peak concurrency (parallel uploads, hybrid search `< 500ms`, Anthropic 429 throttle storm, worker pod restart) and verify zero lost audio and COGS `< 30%`. |
| **T7.2** | Physical Device 2-Hour QA Sign-Off | Mobile | Real iPhone & Android (Samsung/Xiaomi/Pixel): 2h locked-screen recording, incoming phone call interrupt/resume, AirPods Bluetooth HFP switch, force-kill crash recovery (`≤ 30s` loss), WhatsApp `.opus` share sheet. |
| **T7.3** | App Store, Google Play & Launch | Release | Cross-localized ASO metadata & first 3 screenshots across 12 locales, reviewer demo account, Google Play 14-day closed test (12 testers), TestFlight, TrustMRR verification, and UGC short-form launch. |
