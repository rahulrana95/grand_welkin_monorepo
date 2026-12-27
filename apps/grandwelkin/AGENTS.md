# Grand Welkin Site (`apps/grandwelkin`) — Lane Rules

Follow root [`AGENTS.md`](../../AGENTS.md) first, then these lane-specific rules.

- **Pure Static Only:** Never add a `package.json`, bundler, web font, cookie, analytics snippet, or third-party script inside `apps/grandwelkin/`.
- **Performance & Privacy Budget:** Keep critical page weight near ~15 KB uncompressed (~5 KB gzipped), CLS `0`, zero cookies, strict CSP (`default-src 'self'` in `vercel.json`), and zero horizontal scroll from `280 px` to `1920 px`.
- **Tests:** All Playwright E2E specs live in `apps/grandwelkin-e2e/`. Run `pnpm --filter @grandwelkin/e2e test:e2e`.
