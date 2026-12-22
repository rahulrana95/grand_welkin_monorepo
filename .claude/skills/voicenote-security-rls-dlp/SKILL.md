---
name: voicenote-security-rls-dlp
description: Non-negotiable security, Postgres RLS, DLP, GDPR/DPDP/BIPA compliance, SSRF, presigned upload, and MCP hardening rules for VoiceNote AI. Use before touching auth, DB queries, uploads, webhooks, exports, or MCP code.
---
# VoiceNote AI Security, RLS & DLP Skill

## Checklist Before Any Backend/Auth/Storage Change
1. **Postgres RLS:** Always wrap queries in `withTenantTx(userId, fn)` executing `BEGIN` + parameterized `SELECT set_config('app.current_user_id', $1, true)` as `app_runtime` (NO `SUPERUSER`, NO `BYPASSRLS`). Every tenant table requires `ENABLE` + `FORCE ROW LEVEL SECURITY` with `USING` and `WITH CHECK`.
2. **Presigned Uploads:** Sign exact `content-length` + `x-amz-checksum-sha256` into `staging/{user_id}/{upload_id}`. Verify via `HeadObject` on complete and promote to immutable `verified/`. Reserve quota atomically via `SELECT ... FOR UPDATE` before issuing URLs.
3. **SSRF & Sandboxing:** URL/YouTube/PDF fetchers must pin validated global IPs at `connect()`, block RFC1918/IPv6-mapped/`100.64.0.0/10`/IMDS, cap redirects at 3, and run FFmpeg/PDF parsers in `--network=none`, secret-free sandboxes.
4. **Privacy & Biometrics:** Zero cross-note voiceprints (ephemeral per-note `Speaker 1/2` only — prevents IL BIPA & GDPR Art. 9 violations). EU users route to EU Postgres/R2/STT/LLM; per-user KMS DEK enables crypto-shredding on account delete.
5. **No PII in Logs/Queues:** Logger strips `transcript`, `text`, `audio`, `email`, `authorization`, `cookie`. BullMQ jobs pass opaque IDs only.
6. **Webhooks & Shares:** Stripe HMAC + RevenueCat Bearer & subscriber API re-fetch + Postgres durable `UNIQUE(provider, event_id)`. Hash share tokens (`SHA-256`), return `noindex, nofollow`, `Referrer-Policy: no-referrer`, `Cache-Control: private, no-store`.
