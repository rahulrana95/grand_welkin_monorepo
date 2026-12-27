# Grand Welkin (`grandwelkin.com`) — Project State

Last updated: 2026-12-27

## Purpose
One-page static company site for **RNP Grand Welkin LLP** (Bangalore, India), deployed directly to Vercel from `apps/grandwelkin/`.

## Files & Guarantees
- `index.html`, `styles.css`, `app.js` (~1 KB copy-email handler)
- `favicon.svg`, `og.svg`, `og.png` (1200x630 social card), `robots.txt`, `sitemap.xml`
- `vercel.json` — HSTS, CSP (`default-src 'self'`), `nosniff`, `frame-ancestors 'none'`
- E2E suite in `apps/grandwelkin-e2e/` (`pnpm --filter @grandwelkin/e2e test:e2e`)
