# VoiceNote AI (`voicenote-ai/`) — Project State

Last updated: 2026-12-27

## Purpose
Multi-platform AI voice notes, meetings, lectures, and capture suite across Web, Admin, iOS, and Android.

## Active Surfaces
- `backend/` — Fastify + ConnectRPC + Postgres FORCE RLS + Firestore persistence + BullMQ + Deepgram/Claude/Gemini/URL/YouTube ingestion + Stripe/RevenueCat/Dodo billing
- `frontend/` — Next.js 15 + Mantine + Connect-Query + Zustand + `next-intl`
- `admin/` — Isolated Mantine ops portal (FIDO2/WebAuthn + WORM audit + COGS guardrails)
- `mobile/`, `ios/`, `android/` — Expo RN + Tamagui + native Swift/Kotlin audio + SQLCipher + IAP
- `packages/design-tokens/` — Shared WCAG 2.2 AA/AAA Light & Subtle Dark tokens
- `eval/` — Deterministic Wave 6 AI Eval Gate (grounding, schema, prompt-injection defense, and >= 98% "Not found" abstention)
- `proto/voicenote/v1/` — Single-source-of-truth Protobuf/ConnectRPC schema

## Architecture & Rules
- Rules: [`voicenote-ai/AGENTS.md`](AGENTS.md)
- Hardened Architecture: [`voicenote-ai/docs/architecture.md`](docs/architecture.md)
- Parallel Task Plan: [`voicenote-ai/docs/task-plan.md`](docs/task-plan.md)
