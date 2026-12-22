import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createLogger } from './logger.mjs';
import { InMemoryRlsStore } from './db/rls.mjs';
import { AuthService } from './auth/service.mjs';
import { QuotaLedger } from './quota/ledger.mjs';
import { createAppServer } from './server.mjs';

test('RLS: unset context returns 0 rows and cross-tenant read/write is blocked', () => {
  const store = new InMemoryRlsStore();
  const userA = crypto.randomUUID();
  const userB = crypto.randomUUID();
  const noteId = crypto.randomUUID();

  store.forTenant(userA).upsertNote({ id: noteId, user_id: userA, title: 'Secret A' });

  assert.equal(store.forTenant(null).listNotes().length, 0);
  assert.equal(store.forTenant(userB).listNotes().length, 0);
  assert.equal(store.forTenant(userB).getNote(noteId), null);
  assert.throws(() => store.forTenant(userB).upsertNote({ id: noteId, user_id: userA, title: 'Hijack' }), /RLS_WITH_CHECK_VIOLATION/);
});

test('Sync: monotonic seq BIGSERIAL changelog captures upserts and delete tombstones', () => {
  const store = new InMemoryRlsStore();
  const userA = crypto.randomUUID();
  const noteId = crypto.randomUUID();
  const t = store.forTenant(userA);

  t.upsertNote({ id: noteId, user_id: userA, title: 'Draft 1' });
  const d1 = t.pullDelta(0);
  assert.equal(d1.events.length, 1);
  assert.equal(d1.events[0].op, 'upsert');

  t.softDeleteNote(noteId);
  const d2 = t.pullDelta(d1.next_cursor_seq);
  assert.equal(d2.events.length, 1);
  assert.equal(d2.events[0].op, 'delete');
});

test('Auth: 2-step magic link, refresh token reuse revocation, and instant user revocation', () => {
  const auth = new AuthService();
  const { token } = auth.requestMagicLink('priya@example.com');
  const session = auth.confirmMagicLink(token);

  // Magic token cannot be reused
  assert.throws(() => auth.confirmMagicLink(token), /MAGIC_LINK_INVALID/);

  // Rotating refresh token succeeds once, reusing old token revokes entire family + access
  const rotated = auth.rotateRefreshToken(session.refreshToken);
  assert.ok(rotated.accessToken);
  assert.throws(() => auth.rotateRefreshToken(session.refreshToken), /REFRESH_TOKEN_REUSE_DETECTED/);
  assert.throws(() => auth.verifyAccessToken(rotated.accessToken), /AUTH_USER_REVOKED/);

  // 30s single-use realtime ticket
  const { ticket } = auth.issueRealtimeTicket(session.user.id);
  assert.equal(auth.consumeRealtimeTicket(ticket), session.user.id);
  assert.throws(() => auth.consumeRealtimeTicket(ticket), /REALTIME_TICKET_INVALID/);
});

test('QuotaLedger: prevents parallel upload TOCTOU spend bypass', () => {
  const ledger = new QuotaLedger();
  const user = crypto.randomUUID();
  ledger.setLimit(user, 1800); // 30 minutes

  const r1 = ledger.reserve(user, crypto.randomUUID(), 1200);
  assert.throws(() => ledger.reserve(user, crypto.randomUUID(), 1200), /QUOTA_EXCEEDED/);
  const settled = ledger.reconcile(r1.id, 900); // actual ffprobe duration 15m -> releases 5m surplus
  assert.equal(settled.usedSeconds, 900);
  assert.equal(settled.reservedSeconds, 0);
});

test('DLP Logger: scrubs email, transcript, audio, and tokens from all log output', () => {
  const lines = [];
  const logger = createLogger((l) => lines.push(l));
  logger.info('test_event', {
    email: 'secret@example.com',
    transcript: 'confidential meeting text',
    nested: { authorization: 'Bearer abc', safe: 42 },
  });
  const parsed = JSON.parse(lines[0]);
  assert.equal(parsed.email, '[REDACTED]');
  assert.equal(parsed.transcript, '[REDACTED]');
  assert.equal(parsed.nested.authorization, '[REDACTED]');
  assert.equal(parsed.nested.safe, 42);
});

test('HTTP/ConnectRPC E2E: auth -> Sync PullDelta -> AskNotes grounded & not-found -> Admin RBAC', async () => {
  const { server } = createAppServer({ logger: createLogger(() => {}) });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Magic link for regular user
    const reqRes = await fetch(`${base}/v1/auth/magic/request`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com' }),
    }).then((r) => r.json());

    const confRes = await fetch(`${base}/v1/auth/magic/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: reqRes.dev_token }),
    }).then((r) => r.json());
    assert.ok(confRes.access_token);

    // 2. Sync PullDelta returns seeded notes
    const delta = await fetch(`${base}/voicenote.v1.SyncService/PullDelta`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${confRes.access_token}` },
      body: JSON.stringify({ cursor_seq: 0, limit: 50 }),
    }).then((r) => r.json());
    assert.equal(delta.events.length, 2);

    // 3. AskNotes: grounded vs strict Not Found
    const cited = await fetch(`${base}/voicenote.v1.AiService/AskNotes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${confRes.access_token}` },
      body: JSON.stringify({ query: 'What COGS pricing target did Priya set?' }),
    }).then((r) => r.json());
    assert.equal(cited.found, true);
    assert.equal(cited.citations.length, 1);

    const notFound = await fetch(`${base}/voicenote.v1.AiService/AskNotes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${confRes.access_token}` },
      body: JSON.stringify({ query: 'What TikTok budget was approved?' }),
    }).then((r) => r.json());
    assert.equal(notFound.found, false);

    // 4. Non-admin denied on Admin Telemetry
    const denied = await fetch(`${base}/v1/admin/telemetry`, {
      headers: { authorization: `Bearer ${confRes.access_token}` },
    });
    assert.equal(denied.status, 403);

    // 5. Grand Welkin admin succeeds
    const admReq = await fetch(`${base}/v1/auth/magic/request`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'rahul@grandwelkin.com' }),
    }).then((r) => r.json());
    const admConf = await fetch(`${base}/v1/auth/magic/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: admReq.dev_token }),
    }).then((r) => r.json());
    const admTelemetry = await fetch(`${base}/v1/admin/telemetry`, {
      headers: { authorization: `Bearer ${admConf.access_token}` },
    }).then((r) => r.json());
    assert.ok(admTelemetry.cogs_percent < admTelemetry.cogs_cap_percent);
  } finally {
    server.close();
  }
});
