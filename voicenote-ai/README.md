# VoiceNote AI (Grand Welkin)

AI voice notes, meetings, lectures, clean dictation, WhatsApp/Telegram voice notes, YouTube/Podcast/Web/PDF capture — built for **Web, Admin, iOS, and Android** with **ConnectRPC/gRPC (Protobuf)**, **TanStack React Query**, **Zustand**, **Mantine**, **Tamagui**, and **Bazel**.

## Layout

```text
proto/voicenote/v1/          Single-source-of-truth Protobuf + ConnectRPC schemas (Bazel + Buf)
voicenote-ai/
  AGENTS.md                  Non-negotiable engineering, RLS/DLP, AI grounding & WCAG rules
  BUILD.bazel                Root Bazel aggregator
  docker-compose.yml         Local Postgres 16 (pgvector), PgBouncer, Redis 7, MinIO (R2), Mailpit
  packages/design-tokens/    Shared WCAG 2.2 AA/AAA Light & Subtle Dark tokens (Mantine + Tamagui)
  frontend/                  Next.js 15 App Router + Mantine + Connect-Query + Zustand + next-intl
  admin/                     Isolated Mantine Admin Portal (FIDO2/WebAuthn + WORM Audit + AI/COGS)
  backend/                   Fastify + ConnectRPC + Postgres FORCE RLS + BullMQ + AI/MCP + R2
  ios/                       Expo RN + Tamagui + Native Swift (AVAudioEngine, ActivityKit, SQLCipher)
  android/                   Expo RN + Tamagui + Native Kotlin (AudioRecord, WorkManager, SQLCipher)
  docs/
    architecture.md          Hardened v2 Architecture (post dual-adversarial audit)
    task-plan.md             Parallel Waves 0-7 Engineering & E2E Plan
    design-mocks.html        Approved interactive Mantine + Tamagui mocks (Light/Dark + 6 locales)
    baselines/               Committed headless-Chrome baseline screenshots (Dark, Light, RTL)
```

## Quick Commands

```bash
# Start local infra (Postgres 16 + pgvector, PgBouncer, Redis, MinIO, Mailpit)
docker compose -f voicenote-ai/docker-compose.yml up -d

# Run design-token WCAG 2.2 AA/AAA contrast verification
node --test voicenote-ai/packages/design-tokens/src/tokens.test.mjs

# Bazel (when bazel/buf are installed in CI or local)
bazel test //proto/voicenote/v1/...
bazel build //voicenote-ai:all_packages
```
