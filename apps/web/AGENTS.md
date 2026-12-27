# WelkinBliss Web (`apps/web`) — Lane Rules

Follow root [`AGENTS.md`](../../AGENTS.md) first, then these lane-specific rules.

- **Stack:** Next.js 15 App Router (RSC + ISR), React 19, TypeScript strict mode, `@welkinbliss/ui` tokens, `@welkinbliss/db`, `@welkinbliss/availability`.
- **Booking & Auth:** Public visitors do not sign in. Bookings hand off to WhatsApp deep links (`https://wa.me/<number>`). Never build on-site checkout (ADR 0002).
- **Fallback Guarantee:** Every Supabase call must live behind `hasSupabase()` with a mock fallback so `build` and `test:visual` succeed in credential-free CI.
- **SEO & CWV:** Preserve `generateMetadata`, JSON-LD (`Organization`, `WebSite`, `VacationRental`/`Product`, `BreadcrumbList`), dynamic `sitemap.ts`/`robots.ts`/`manifest.ts`, CLS `0`, Lighthouse Performance `>= 0.95`, A11y `100`, SEO `100`.
- **Visual Baselines:** Generate only in `mcr.microsoft.com/playwright:v1.62.1-noble`.
- **Verification:** `pnpm --filter @welkinbliss/web typecheck && pnpm --filter @welkinbliss/web build` + `test:visual` for UI edits.
