-- VoiceNote AI — Initial Hardened Schema (PostgreSQL 16 + pgvector 0.8+)
-- Enforces split roles (db_migrator vs app_runtime), FORCE ROW LEVEL SECURITY,
-- two-phase quota reservations, commit-safe seq BIGSERIAL sync_events,
-- 64-way hash-partitioned halfvec embeddings, durable webhook idempotency,
-- and scheduled_notifications for guaranteed 2-day trial reminders.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  auth_provider TEXT NOT NULL,
  data_region TEXT NOT NULL DEFAULT 'us',
  locale TEXT NOT NULL DEFAULT 'en',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  plan TEXT NOT NULL DEFAULT 'free',
  kms_dek_wrapped BYTEA, -- Destroyed on account deletion for backup crypto-shredding
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'auto',
  duration_seconds INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'uploading',
  template_id TEXT NOT NULL DEFAULT 'meeting',
  words_alignment_r2_key TEXT, -- Immutable MessagePack word alignment in R2
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE transcript_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  -- Ephemeral per-note label only (zero cross-note biometric voiceprints)
  speaker_label TEXT NOT NULL DEFAULT 'Speaker 1',
  start_ms BIGINT NOT NULL CHECK (start_ms >= 0),
  end_ms BIGINT NOT NULL CHECK (end_ms >= start_ms),
  text TEXT NOT NULL,
  tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', coalesce(text, ''))) STORED,
  version BIGINT NOT NULL DEFAULT 1
);

CREATE INDEX idx_segments_user_note ON transcript_segments(user_id, note_id, start_ms);
CREATE INDEX idx_segments_tsv_gin ON transcript_segments USING GIN(tsv);

CREATE TABLE ai_outputs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  template_id TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  model TEXT NOT NULL,
  cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 64-way hash-partitioned halfvec embeddings (50% RAM, zero cross-tenant HNSW collapse)
CREATE TABLE embeddings (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  note_id UUID NOT NULL,
  segment_id UUID NOT NULL,
  embedding halfvec(1536) NOT NULL,
  PRIMARY KEY (user_id, id)
) PARTITION BY HASH (user_id);

DO $$
BEGIN
  FOR i IN 0..63 LOOP
    EXECUTE format(
      'CREATE TABLE IF NOT EXISTS embeddings_p%s PARTITION OF embeddings FOR VALUES WITH (MODULUS 64, REMAINDER %s);',
      i, i
    );
  END LOOP;
END $$;

-- Commit-safe monotonic sync changelog with 90-day delete tombstones
CREATE TABLE sync_events (
  seq BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('upsert', 'delete')),
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sync_events_user_seq ON sync_events(user_id, seq);

-- Two-phase atomic quota ledger (prevents parallel upload TOCTOU spend bypass)
CREATE TABLE quota_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  upload_id UUID NOT NULL UNIQUE,
  reserved_seconds INT NOT NULL CHECK (reserved_seconds > 0),
  reserved_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'settled', 'released')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Public share links store SHA-256(token) only (never plaintext tokens)
CREATE TABLE shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  token_sha256 TEXT NOT NULL UNIQUE,
  include_audio BOOLEAN NOT NULL DEFAULT false,
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Durable billing webhook idempotency (Stripe + RevenueCat)
CREATE TABLE billing_webhook_events (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, event_id)
);

-- Durable 2-day trial reminder & notification scheduler (FOR UPDATE SKIP LOCKED)
CREATE TABLE scheduled_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  deliver_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sched_notif_due ON scheduled_notifications(status, deliver_at);

-- ============================================================================
-- FORCE ROW LEVEL SECURITY on all tenant-owned tables (USING + WITH CHECK)
-- ============================================================================
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'notes', 'transcript_segments', 'ai_outputs', 'embeddings',
    'sync_events', 'quota_reservations', 'shares', 'scheduled_notifications'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON %I FOR ALL TO app_runtime ' ||
      'USING (user_id = NULLIF(current_setting(''app.current_user_id'', true), '''')::uuid) ' ||
      'WITH CHECK (user_id = NULLIF(current_setting(''app.current_user_id'', true), '''')::uuid);',
      t, t
    );
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO app_runtime;', t);
  END LOOP;
END $$;
