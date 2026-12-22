---
name: voicenote-architecture
description: VoiceNote AI monorepo layout, ConnectRPC/gRPC Protobuf contracts, TanStack React Query + Zustand patterns, Bazel targets, and offline-first sync conventions. Use when adding services, endpoints, stores, or packages under voicenote-ai/.
---
# VoiceNote AI Architecture Skill

## Workspace Layout
- `proto/voicenote/v1/` — Single source of truth for all ConnectRPC/gRPC contracts (`buf` + Bazel `ts_proto_library` with `gen_connect_es = True`).
- `voicenote-ai/packages/design-tokens/` — Shared WCAG-verified Light & Subtle Dark tokens for Mantine and Tamagui.
- `voicenote-ai/frontend/` — Next.js 15 App Router + Mantine + `@connectrpc/connect-query` + Zustand + `next-intl` (12+ locales + RTL).
- `voicenote-ai/admin/` — Isolated Mantine Admin portal (FIDO2/WebAuthn + WORM audit sink).
- `voicenote-ai/backend/` — Fastify + ConnectRPC + Postgres 16 (`pgvector 0.8+`, `FORCE RLS`) + BullMQ + R2 + MCP server.
- `voicenote-ai/ios/` & `voicenote-ai/android/` — Expo RN + Tamagui + native Swift/Kotlin audio & share modules + `op-sqlite`/SQLCipher.

## Mandatory Patterns
1. **Proto-first:** Edit `proto/voicenote/v1/*.proto` first; never hand-roll duplicate TS types.
2. **State split:** TanStack React Query (`@connectrpc/connect-query`) owns server state; Zustand owns UI/controller state. Playback cursor uses transient `subscribe` + `requestAnimationFrame` + direct DOM class toggle (zero React re-renders).
3. **Sync:** All mutations append to `sync_events(seq BIGSERIAL)` inside the same transaction; deletes emit 90-day tombstones.
4. **Word Timestamps:** Store paragraph `transcript_segments` in Postgres; offload word-level alignment to R2 (`notes/{note_id}/words_v{n}.msgpack.gz`).
5. **Bazel:** Every new directory with TS/Proto code gets a `BUILD.bazel` matching the root monorepo rules.
