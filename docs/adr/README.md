# Architecture Decision Records (ADRs)

Accepted decisions are immutable. Never silently reverse an accepted ADR; propose a new ADR that explicitly supersedes it and obtain owner approval.

| ID | Title | Status | Scope | Link |
|---|---|---|---|---|
| **0001** | Monorepo build system: Bazel + Gazelle + Buf (Protobuf SSOT) | Accepted | Monorepo-wide | [`0001-monorepo-build-system.md`](0001-monorepo-build-system.md) |
| **0002** | Multi-tenant backend (Supabase prefix tenancy), Admin panel, WhatsApp booking & Uplisting availability | Accepted | WelkinBliss (`apps/web`, `apps/admin`, `libs/*`, `supabase/`) | [`0002-multitenant-backend-and-admin.md`](0002-multitenant-backend-and-admin.md) |

## Product-Specific Architecture Specifications

- **VoiceNote AI (Hardened v2 Architecture):** [`voicenote-ai/docs/architecture.md`](../../voicenote-ai/docs/architecture.md)
- **WelkinBliss Research & Architecture Docs:** [`docs/welkinbliss/00-research-overview.md`](../welkinbliss/00-research-overview.md)
