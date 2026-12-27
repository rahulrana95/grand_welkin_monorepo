# WelkinBliss Admin (`@welkinbliss/admin`) — Project State

Last updated: 2026-12-27

## Purpose
Authenticated operations panel for managing WelkinBliss properties, responsive photos, per-date pricing, blocked dates, amenities, and editable public site copy.

## Key Modules
- `middleware.ts` & `lib/auth.ts` — Supabase Auth + `admin`/`staff` role gate
- `lib/repo/` — Repository interface with Supabase + mock fallback implementations
- `lib/actions.ts` & `lib/revalidate-web.ts` — Server Actions and public web ISR tag revalidation
- `components/` — `PropertyForm`, `PhotoManager`, `PricingCalendar`, `Sidebar`

## Architecture References
- [ADR 0002 — Multi-tenant backend, admin, WhatsApp & Uplisting](../../docs/adr/0002-multitenant-backend-and-admin.md)
