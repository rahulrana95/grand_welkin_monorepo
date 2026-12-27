# WelkinBliss Web (`@welkinbliss/web`) — Project State

Last updated: 2026-12-27

## Purpose
SEO-first, independently-deployable luxury vacation-rental frontend for `welkinbliss.com`.

## Active Routes
- `/` — Home (hero, search, featured homes, destinations, trust band)
- `/destinations/[slug]` — Destination landing (answer-first summary + property grid)
- `/villa/[slug]` — Property detail (gallery, amenities, availability calendar, WhatsApp CTA, JSON-LD)
- `/explore` — Search & filter surface
- `/collections/[slug]` — Amenity & curated collections
- `/ui-gallery` — Noindexed component gallery for isolated visual regression tests
- `/api/revalidate` — On-demand ISR tag revalidation (`catalogue`, `site-copy`)
- `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `/opengraph-image`, `/apple-icon`

## Architecture References
- [ADR 0002 — Multi-tenant backend, admin, WhatsApp & Uplisting](../../docs/adr/0002-multitenant-backend-and-admin.md)
- [WelkinBliss Research & Architecture](../../docs/welkinbliss/00-research-overview.md)
