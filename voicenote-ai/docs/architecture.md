# VoiceNote AI — Hardened Production Architecture Specification (v2 Post-Audit)

**Owner:** Grand Welkin · **Status:** Hardened v2 (Passed Dual Adversarial Audit) · **Date:** 22 Dec 2026

> [!IMPORTANT]
> **Do we need an Admin side?** **Yes — mandatory for production.** Admin (`admin.<separate-ops-domain>` behind Cloudflare Access mTLS + phishing-resistant FIDO2/WebAuthn hardware keys) enforces the **30% AI+STT COGS guardrail**, tracks weekly WER/Hinglish/hallucination eval gates, manages per-user cost caps and abuse, monitors cross-localized ASO & RevenueCat A/B experiments, and writes all actions to an **append-only WORM audit sink** unreachable by app credentials.

---

## 1. End-to-End Hardened System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Layer (12+ Locales · RTL · WCAG 2.2 AA/AAA · Light/Dark)"]
        IOS["iOS App (Expo RN + Tamagui + Swift Native: AVAudioEngine + AVAudioConverter, ActivityKit, Share Ext, SQLCipher)"]
        AND["Android App (Expo RN + Tamagui + Kotlin Native: AudioRecord/MediaCodec/MediaMuxer, WorkManager, Quick Tile, SQLCipher)"]
        WEB["Web App & SEO Tools (Next.js 15 + Mantine + next-intl · Isolated __Host- Cookies + Turnstile)"]
        ADM["Admin Portal (Separate Domain · Mantine + FIDO2/WebAuthn + Dual-Control Break-Glass)"]
    end

    subgraph Edge["Edge & Zero-Trust Perimeter"]
        CF["Cloudflare WAF + DDoS + TLS 1.3 + Turnstile + App Attest/Play Integrity + Geo-Routing (US / EU / IN)"]
    end

    subgraph CoreAPI["Stateless API Plane (Fastify + TypeScript · fast-json-stringify + @fastify/under-pressure)"]
        API["REST/tRPC API (withTenantTx + Two-Phase Quota Ledger + Redis Revocation Check)"]
        SYNC["Delta Sync & Realtime (30s Ticket Auth · Backpressure-Safe SSE/WS · seq BIGSERIAL Changelog)"]
        MCP["Read-Only MCP Server (OAuth 2.1 + PKCE + RFC 8707 · Folder Allowlist · User Audit Log)"]
        HOOK["Webhook Receiver (Stripe HMAC + RevenueCat Bearer+API Re-Fetch · Postgres Durable Idempotency)"]
    end

    subgraph Workers["Isolated Multi-Worker Plane (BullMQ + Redis Lua Dual Token Buckets)"]
        Q["Priority Queues (dictate > transcribe > ai > export > notify · ID-Only Payloads)"]
        W_ING["Egress-Only URL/YouTube/PDF Sandbox (SSRF Proxy + Socket IP Pinning + IMDSv2)"]
        W_STT["STT Worker Pool (Direct R2 URL Bypass OR gVisor/nsjail Ephemeral NVMe FFmpeg)"]
        W_AI["AI Worker Pool (Pre-LLM DLP Redaction + Nonce Delimiters + Claude ZDR + Quote Verifier)"]
        W_EXP["Export & Notify Pool (--network=none PDF + Postgres scheduled_notifications + APNs/FCM/Resend)"]
    end

    subgraph Data["Regionalized Data Plane (US / EU-Central GDPR / India)"]
        PG["PostgreSQL 16 + pgvector 0.8+ (halfvec + 64-Part HNSW + Iterative Scan + FORCE RLS + PgBouncer)"]
        R2["Cloudflare R2 (staging/ Quarantine -> verified/ Immutable · Per-User KMS DEK · Word Alignment Blobs)"]
        REDIS["Redis Cluster (Tenant-Namespaced Cache/Idempotency + Dual RPM/ITPM Lua Limiter + Circuit Breaker)"]
        WORM["WORM Audit Sink (S3 Object Lock in Separate Security Account)"]
    end

    subgraph External["Regionalized Zero-Data-Retention Providers"]
        STT["STT Adapters (Deepgram EU/US + AssemblyAI Failover · ZDR)"]
        LLM["Claude API (Bedrock eu-central-1 / Vertex europe-west3 for EU · Enterprise ZDR)"]
        BILL["Stripe (Web) & RevenueCat (iOS/Android)"]
    end

    IOS & AND & WEB --> CF
    ADM --> CF
    CF --> API & SYNC & MCP & HOOK
    API --> PG & R2 & REDIS & Q
    SYNC --> PG & REDIS
    MCP --> PG & REDIS
    HOOK --> PG & BILL
    ADM --> PG & WORM
    Q --> W_ING & W_STT & W_AI & W_EXP
    W_ING --> R2 & PG
    W_STT --> R2 & STT & PG
    W_AI --> LLM & PG & REDIS
    W_EXP --> R2 & PG
```

---

## 2. Final Tech Stack

| Layer | Technology | Rationale & Audit Hardening |
| --- | --- | --- |
| **Web Frontend** | **Next.js 15 (App Router) + React 19 + TypeScript + Mantine v7/v8** | `(marketing)` split from `(app)` for LCP < 1.8s; `<ColorSchemeScript />` prevents dark-mode FOUC; server-resolved `dir="rtl"` via CSS Logical Properties; `next-intl` for 12+ locales. |
| **Admin Portal** | **Next.js + Mantine (`@mantine/charts`) on Separate Domain** | Cloudflare Access mTLS + **FIDO2/WebAuthn hardware keys**; PII-blind by default; dual-control JIT break-glass; append-only WORM audit sink. |
| **Mobile Apps** | **Expo SDK 52+ (React Native) + Tamagui (`@tamagui/babel-plugin`) + Native Swift & Kotlin** | Static Tamagui extraction + OS system fonts keep thinned binary `< 25 MB` & cold start `< 2s`. Native Swift (`AVAudioEngine` + `AVAudioConverter`, `ActivityKit` Dynamic Island, Share Ext) & Kotlin (`AudioRecord` + `MediaCodec` + `MediaMuxer`, `WorkManager`, Quick Tile). |
| **Local Mobile Storage** | **`op-sqlite` + SQLCipher + Encrypted Local Chunks** | JSI sync C++ speed; encryption key in Keychain (`AfterFirstUnlockThisDeviceOnly`) / Android StrongBox; `android:allowBackup="false"` & `NSURLIsExcludedFromBackupKey=true`; 500 MB LRU cap + `ENOSPC` disk-full guard. |
| **Backend API** | **Node.js 22 + Fastify + TypeScript (`fast-json-stringify`)** | Shared Zod/Proto schemas across Web/Mobile; `@fastify/under-pressure` (`maxEventLoopDelay: 100ms`); zero CPU-heavy work on HTTP threads. |
| **Database & Search** | **PostgreSQL 16 + `pgvector >= 0.8.0` (`halfvec`) + `pg_trgm`/`pgroonga` + PgBouncer** | Split DB roles (`db_migrator` vs `app_runtime` with NO `BYPASSRLS`); `FORCE ROW LEVEL SECURITY` + `WITH CHECK`; 64-way `user_id` hash-partitioned `embeddings` + hybrid exact/HNSW query router. |
| **Object Storage** | **Cloudflare R2 (Regional US / EU / IN) + Envelope Encryption (DEK/KEK)** | Zero egress fees; `staging/` quarantine → `verified/` immutable prefix; 24h `AbortIncompleteMultipartUpload`; stores immutable gzipped MessagePack word-level alignments. |
| **Queues & Rate Limits** | **Redis Cluster + BullMQ + Lua Dual Token Buckets (RPM + ITPM)** | Tenant-namespaced keys; ID-only job payloads (no PII/presigned URLs); `moveToDelayed` + Full Jitter on 429/529; shared circuit breaker + STT vendor failover. |
| **AI & Speech** | **Swappable STT (Deepgram / AssemblyAI) + Claude (EU Bedrock/Vertex for EU)** | Enterprise ZDR contracts; pre-LLM DLP redaction option; per-request random-nonce delimiters; deterministic post-verifier checking every `timestamp_ms` & `evidence_quote`. |
| **Billing & Abuse** | **RevenueCat (iOS/Android) + Stripe (Web) + App Attest / Play Integrity** | Postgres durable `UNIQUE(provider, event_id)` webhook ledger; RevenueCat Bearer + subscriber API re-fetch; Turnstile + daily USD circuit breaker on free SEO tools. |

---

## 3. Hardened Security, Privacy & DLP Controls (Fixes C1–C7, H1–H11, M1–M4)

### 3.1 Zero-Trust Tenant Isolation & Auth
- **Strict Postgres RLS (`C1`):** Separate `db_migrator` (CI-only owner) from `app_runtime` (DML-only, NO `SUPERUSER`, NO `BYPASSRLS`). Every tenant table enforces `ENABLE` + `FORCE ROW LEVEL SECURITY` with both `USING` and `WITH CHECK` bound to `NULLIF(current_setting('app.current_user_id', true), '')::uuid`. All queries run through `withTenantTx(userId, fn)` executing explicit `BEGIN` + parameterized `SELECT set_config('app.current_user_id', $1, true)` + `SET LOCAL role = 'app_runtime'`.
- **Auth, Cookies & Instant Revocation (`H2`, `M2`, `M3`):**
  - Web uses **`__Host-` prefixed `HttpOnly; Secure; SameSite=Lax` cookies** + `Origin`/`Sec-Fetch-Site` CSRF validation (isolating `app.` from marketing/SEO tools).
  - API & Realtime check Redis `revoked_before:{user_id}` + `jti` blocklist; account delete/compromise actively drops open WS/SSE sockets.
  - WS/SSE uses a 30-second single-use ticket from `POST /v1/realtime/ticket` (never `?token=` in query strings).
  - Email magic links use 2-step `GET` landing → `POST` confirm (immune to corporate email scanner pre-fetch). OAuth linking requires `email_verified=true` + active re-auth.
  - Free-tier signups/transcriptions verified via **Apple App Attest** (iOS), **Google Play Integrity** (Android), and **Cloudflare Turnstile** (Web SEO tools + global daily USD circuit breaker).

### 3.2 Upload, Media, SSRF & Quota Integrity
- **Presigned Multipart Hardening (`C2`):** Client declares exact `part_size_bytes` (5–10 MB cap); API signs `content-length` + `x-amz-checksum-sha256` into `staging/{user_id}/{upload_id}`. On `/uploads/complete`, API verifies actual `Content-Length` & `ETag` via `HeadObject` and copies/binds to immutable `verified/` prefix (eliminating TOCTOU overwrite). `AbortIncompleteMultipartUpload` auto-cleans abandoned parts after 24h.
- **Two-Phase Atomic Quota Ledger (`H3`, `Perf #2`):** `POST /v1/uploads/init` atomically reserves `estimated_seconds` & `estimated_cost_usd` (`SELECT ... FOR UPDATE` on `user_usage_periods` with 30m TTL). Post-`ffprobe` duration reconciles reservation → commits actual seconds or aborts before calling paid STT.
- **Sandboxed Media & SSRF Egress (`C3`, `H4`):**
  - FFmpeg & PDF parsers run in **secret-free, ephemeral gVisor/`nsjail` sandboxes** (`--network=none`, `--cap-drop=ALL`, `readOnlyRootFilesystem`, `-protocol_whitelist file,pipe`, `-t` duration & `-fs` size caps).
  - Web/YouTube/PDF fetchers live in an **egress-only VPC subnet** with zero route to DB/Redis/IMDS (`IMDSv2` hop limit 1), socket-level IP pinning (blocking all non-global IPv4/IPv6/IPv4-mapped/`100.64.0.0/10`), manual redirect validation (max 3 hops), and strict YouTube domain allowlisting.

### 3.3 AI Prompt-Injection, MCP & Share-Link Defense
- **Prompt Injection & Output Safety (`C6`):** Random-nonce XML delimiters (`<untrusted_data_${nonce}>`), strip invisible Unicode tag/BiDi chars (`U+E0000–U+E007F`), ban raw HTML and external Markdown image embeds (`![]()`) in AI output, strict CSP (`img-src 'self' data: blob:`), and `--network=none` PDF export workers.
- **MCP Security (`H7`):** **OAuth 2.1 + PKCE + RFC 8707 `resource` indicator**, granular scopes (`metadata`/`summaries`/`transcripts`), folder allowlist (Private excluded by default), hashed `vn_pat_` tokens (max 90d TTL), trust-tier tagging (`personal_voice` vs `imported_web`), and a user-visible MCP audit log.
- **Share Links (`H6`):** Store only `SHA-256(token)` in Postgres; serve `/s/*` with `X-Robots-Tag: noindex, nofollow, noarchive`, `Referrer-Policy: no-referrer`, `Cache-Control: private, no-store`, no transcript text in OpenGraph tags, and 60s range-scoped audio tokens so revocation halts playback immediately.

### 3.4 Global Privacy, DLP & Statutory Compliance
- **GDPR Data Residency + Crypto-Shredding (`C4`):** EU users route to **EU-resident Postgres, R2, Deepgram EU, and Claude on AWS Bedrock `eu-central-1` / Vertex `europe-west3`**. Each user has a unique **DEK** (wrapped by regional KMS KEK) encrypting R2 audio and sensitive DB columns; account deletion **destroys the DEK** (making any 30–90 day WAL/PITR backup permanently unreadable) + hard-deletes live rows/embeddings/R2 + logs hashed ID in a restore-time tombstone filter.
- **Two-Party Consent & Zero Biometric Liability (`C5`):** Speaker diarization is strictly **ephemeral per-note (`Speaker 1`, `Speaker 2`)** — **zero cross-note biometric voiceprints or voice embeddings are ever stored** (eliminating Illinois BIPA & GDPR Art. 9 biometric risk). Includes jurisdiction-aware consent prompt, optional audible recording chime, participant notice, and third-party takedown workflow.
- **India DPDP Act 2023 & CCPA (`H8`, `M4`):** Itemized English + Indian language consent logs with Consent Manager hook, under-18 age gate (no tracking/targeted ads for minors), automated 6-hour CERT-In breach pipeline + 180-day immutable security logs, and `Sec-GPC: 1` header honoring.
- **Pre-LLM DLP & Zero-PII Telemetry (`H9`, `H1`):** Optional local NER/regex DLP redaction before calling Claude + STT-side PCI/PII redaction in Privacy Mode; logger redaction middleware strips audio/text/tokens; Redis keys strictly tenant-namespaced (`{prefix}:{user_id}:{hash}`); BullMQ payloads hold IDs only.

---

## 4. Hardened Concurrency, Database, Sync & Notifications (Fixes #1–#7, #12–#15)

### 4.1 High-Load Media & LLM Concurrency
- **Zero-FFmpeg Fast Path + Scratch Disk (`#1`):** Canonical 16 kHz mobile AAC/Opus bypasses FFmpeg completely (STT pulls directly via presigned R2 URL). Non-canonical/video/1 GB imports stream R2 → **4 GB ephemeral NVMe scratch disk** via `stream.pipeline` (fixes MP4 `moov`-at-EOF & zero JS heap bloat), transcode with `ffmpeg -threads 2`, and persist `stt_external_job_id` *before* awaiting so BullMQ retries (`lockDuration: 120s`, `maxStalledCount: 2` + heartbeat) never double-bill.
- **Dual Token Bucket & Jittered Backoff (`#3`):** Distributed Redis Lua **Dual Token Bucket (RPM + estimated ITPM/OTPM)** per Claude tier. HTTP `429`/`529` calls BullMQ `moveToDelayed` with `Retry-After` + Full Jitter (never burning `attemptsMade`) and trips a fleet-wide half-open circuit breaker; STT fails over automatically to secondary vendor after 60s open circuit.

### 4.2 Database & `pgvector` Scale
- **Hybrid Exact + Partitioned HNSW Router (`#4`, `#13`):** `embeddings` table uses `halfvec` (50% RAM), 64-way hash partitioning by `user_id`, and `pgvector >= 0.8.0` (`hnsw.iterative_scan = 'relaxed_order'`). Users with `< 2,000` chunks (~99% of users) run B-tree + exact SIMD cosine scan (`< 5 ms`, 100% recall); power users route to partitioned HNSW. Hybrid search fuses `fts_top50` (`simple` unaccented + `pg_trgm`/`pgroonga` for CJK/Hinglish) and `vec_top50` via SQL **RRF** with a `400ms` timeout & lexical fallback.
- **Word Timestamps Offloaded to R2 (`#5`):** Postgres stores only paragraph-level `transcript_segments` (~300 rows per 2h note); immutable word-level alignment (`[{w,s,e,c}]`, ~150 KB gzipped) lives in R2 (`notes/{note_id}/words_v{n}.msgpack.gz`).
- **Read-After-Write Safety (`#6`):** User reads/searches hit primary (or LSN-gated replica); read replicas serve Admin & eval workloads.

### 4.3 Commit-Safe Offline Sync & Durable Notifications
- **Monotonic `sync_events` Changelog (`#7`, `#15`):** Replaces `updated_at` with append-only `sync_events(seq BIGSERIAL, user_id, entity_type, entity_id, op, payload)` queried via commit-safe snapshot watermark (`pg_snapshot_xmin`). Delete **tombstones** retained 90 days; stale clients receive `410 Gone` (`full_resync_required`) preserving local unsynced recordings. Concurrent segment edits use UUIDv7 `segment_id` + `If-Match` version + 3-way diff-match-patch (surfacing a `conflict_copy` banner on true overlaps).
- **Durable Trial Reminders (`#14`):** Stored in Postgres **`scheduled_notifications`** (polled every 60s via `FOR UPDATE SKIP LOCKED`), scheduled at **10:00 AM user IANA local time** (48–54h before trial charge), delivered via **dual-channel Push + mandatory Email fallback**, auto-cancelled on early trial cancel webhooks, with automatic APNs `410` / FCM `UNREGISTERED` token pruning.

---

## 5. Web Core Web Vitals, Mobile Reliability & 100% Accessibility (Fixes #8–#11, #16–#20)

### 5.1 Web Core Web Vitals (LCP < 1.8s · INP < 100ms · CLS < 0.05)
- **Zero Re-Render Audio-Word Sync (`#8`):** Playback highlight driven by binary search + direct DOM class toggle inside `requestAnimationFrame` (0 React re-renders/sec), combined with segment-level virtualization (`@tanstack/react-virtual`).
- **Lean Mantine Bundles & Zero CLS (`#16`):** Separate `(marketing)` (RSC + minimal CSS) from `(app)` (`next/dynamic` for `Spotlight`/`Dropzone`/`WaveformCanvas`, `optimizePackageImports`); server-resolved `<html lang dir>` + CSS Logical Properties; `<ColorSchemeScript />` in `<head>`; `next/font` with `adjustFontFallback: true` + per-locale font subsetting.

### 5.2 Mobile Low Size (< 25 MB), Startup (< 2s) & 2-Hour Battery Resilience
- **Size & Startup (`#17`):** `@tamagui/babel-plugin` static extraction + OS system fonts (saves 8–15 MB) + CI size gate `< 25 MB` thinned IPA/AAB + `op-sqlite` WAL + defer RevenueCat/Sentry/sync behind `InteractionManager.runAfterInteractions`.
- **Unbreakable 2-Hour Native Capture (`#9`, `#10`, `#19`):**
  - **iOS:** Handle `AVAudioSession.interruptionNotification` (flush/seal 30s chunk on `.began`, resume on `.ended`) + `routeChangeNotification` / Bluetooth HFP resample via `AVAudioConverter` to canonical 16 kHz mono AAC/Opus.
  - **Android:** `AudioRecord` + hardware `MediaCodec` + `MediaMuxer` for zero-gap 30s chunks; `FOREGROUND_SERVICE_TYPE_MICROPHONE` strictly for capture + **`WorkManager`** for Doze-safe uploads (avoids Android 15 6h `dataSync` FGS timeout); OEM battery-exemption prompt (Xiaomi/Samsung/OnePlus).
  - **Battery & Thermal:** Keep **30s local disk chunking**, coalesce cellular uploads into **2–5 min batches** (~60% less modem drain), cap foreground waveform at 15–20 fps (0 fps backgrounded), throttle on `thermalState` / `ThermalStatus`.
  - **Disk-Full Guard (`ENOSPC`):** Require `>= 150 MB` free to start; graceful seal/stop + alert if `< 50 MB` mid-recording; 500 MB LRU audio cache eviction.

### 5.3 100% WCAG 2.2 AA/AAA & Native Accessibility (`#11`, `#18`, `#20`)
- **Zero VoiceOver/TalkBack Mic Leakage:** When screen reader is active without headphones, announce `"Recording started"` *before* opening mic (`announcementDidFinishNotification`), use **distinct haptic cues** while mic is hot, announce `"Recording stopped"` *after* closing mic, and support **iOS Magic Tap**.
- **WCAG-Verified Subtle Dark Tokens (Updated):**
  - Interactive borders: `--vn-border-control: #697284` (**3.49:1** on `#1A1D23`, **3.13:1** on `#22262E` — passes SC 1.4.11 ≥ 3.0:1; `#2C313B` decorative-only).
  - Semantic text: `--vn-record: #F08080` (**4.67:1** on soft/subtle), `--vn-accent: #95A3FF` (**4.99:1** on soft/subtle — passes AA ≥ 4.5:1).
  - High-contrast / AAA mode (`prefers-contrast: more`): `--vn-muted: #ABB2C0` (**7.93:1** on `#1A1D23`, **7.12:1** on `#22262E`).
- **Keyboard, Focus & RTL Scrubber:** `Space`/`J`/`K` scoped strictly to focused Audio Player + Settings disable/remap toggle (SC 2.1.4); `scroll-padding-bottom: 112px` so sticky player never obscures focused rows (SC 2.4.11); `44×44px` `-10s`/`+10s` step buttons (SC 2.5.7); Audio Player bar & `<bdi>` timecodes stay **`dir="ltr"`** even inside Arabic RTL shells while transcript text uses `dir="auto"`.
