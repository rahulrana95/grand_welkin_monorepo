# WelkinBliss Admin (`apps/admin`) — Lane Rules

Follow root [`AGENTS.md`](../../AGENTS.md) first, then these lane-specific rules.

- **Auth & Role Gate:** Every route under `app/(app)` must remain gated on Supabase Auth + privileged `welkin_bliss_users.type` (`admin` | `staff`) via `middleware.ts` and `lib/auth.ts` + database RLS (ADR 0002).
- **Cache Invalidation:** Any mutation to properties, photos, pricing, blocked dates, or site copy must trigger on-demand revalidation via `lib/revalidate-web.ts`.
- **Media Pipeline:** Photos upload to Supabase Storage and generate AVIF/WebP variants through `@welkinbliss/images` (`sharp`).
- **Fallback Guarantee:** Keep mock repository fallback behind `hasSupabase()` so credential-free CI builds and visual tests pass.
- **Verification:** `pnpm --filter @welkinbliss/admin typecheck && pnpm --filter @welkinbliss/admin build` + `test:visual` in `mcr.microsoft.com/playwright:v1.62.1-noble`.
