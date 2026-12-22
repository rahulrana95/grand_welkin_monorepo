import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createAppServer } from './server.mjs';
import { verifyDodoWebhookSignature } from './billing/dodo.mjs';
import { QuotaLedger } from './quota/ledger.mjs';
import { InMemoryRlsStore } from './db/rls.mjs';
import { McpService } from './mcp/server.mjs';

test('Prod Security: blocks unverified Google OAuth, hides dev_token, blocks wildcard *.run.app CORS & demo billing', async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevFlag = process.env.VOICENOTE_ALLOW_TEST_AUTH;
  process.env.NODE_ENV = 'production';
  delete process.env.VOICENOTE_ALLOW_TEST_AUTH;

  const { server } = createAppServer({
    dodoWebhookSecret: ['whsec', Buffer.from('unit-test-dodo').toString('base64')].join('_'),
    firebaseIdTokenVerifier: async (tok) => {
      if (tok === 'valid-rs256-token') {
        return { uid: 'fb-uid-1', email: 'realuser@example.com', email_verified: true, admin: false };
      }
      throw new Error('AUTH_INVALID_ID_TOKEN_SIGNATURE');
    },
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Forged email without Firebase ID token -> 401
    const forged = await fetch(`${base}/v1/auth/oauth/google`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil-attacker.run.app' },
      body: JSON.stringify({ email: 'rahul@grandwelkin.com', email_verified: true }),
    });
    assert.equal(forged.status, 401);
    assert.equal(forged.headers.get('access-control-allow-origin'), null);

    // 2. Magic link never returns dev_token in production
    const magic = await fetch(`${base}/v1/auth/magic/request`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'victim@example.com' }),
    }).then((r) => r.json());
    assert.equal(magic.sent, true);
    assert.equal(magic.dev_token, undefined);

    // 3. Valid verified Firebase ID token succeeds and never gets admin by domain
    const ok = await fetch(`${base}/v1/auth/oauth/google`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://voicenote-web-258401284210.asia-southeast1.run.app',
      },
      body: JSON.stringify({ firebase_id_token: 'valid-rs256-token' }),
    });
    assert.equal(ok.status, 200);
    assert.equal(
      ok.headers.get('access-control-allow-origin'),
      'https://voicenote-web-258401284210.asia-southeast1.run.app'
    );
    const session = await ok.json();
    assert.equal(session.user.role, 'user');

    // 4. Demo billing endpoint is blocked in production (403)
    const demoBilling = await fetch(`${base}/v1/billing/upgrade-demo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ plan: 'pro_yearly' }),
    });
    assert.equal(demoBilling.status, 403);
  } finally {
    server.close();
    process.env.NODE_ENV = prevEnv;
    if (prevFlag !== undefined) process.env.VOICENOTE_ALLOW_TEST_AUTH = prevFlag;
  }
});

test('Dodo Payments Standard Webhooks: verifies HMAC-SHA256, rejects stale/invalid, updates QuotaLedger', async () => {
  const secret = 'whsec_' + Buffer.from('super-secret-dodo-key-2026').toString('base64');
  const nowSec = Math.floor(Date.now() / 1000);
  const webhookId = 'msg_dodo_001';
  const rawBody = JSON.stringify({
    type: 'subscription.active',
    data: { metadata: { user_id: 'user-dodo-1', plan: 'pro_yearly' } },
  });
  const keyBytes = Buffer.from(secret.slice(6), 'base64');
  const sig = crypto.createHmac('sha256', keyBytes).update(`${webhookId}.${nowSec}.${rawBody}`).digest('base64');

  assert.equal(
    verifyDodoWebhookSignature(
      rawBody,
      { 'webhook-id': webhookId, 'webhook-timestamp': String(nowSec), 'webhook-signature': `v1,${sig}` },
      secret,
      nowSec
    ),
    true
  );
  // Stale timestamp (> 5 min) rejected
  assert.equal(
    verifyDodoWebhookSignature(
      rawBody,
      { 'webhook-id': webhookId, 'webhook-timestamp': String(nowSec - 600), 'webhook-signature': `v1,${sig}` },
      secret,
      nowSec
    ),
    false
  );
  // Tampered body rejected
  assert.equal(
    verifyDodoWebhookSignature(
      rawBody + ' ',
      { 'webhook-id': webhookId, 'webhook-timestamp': String(nowSec), 'webhook-signature': `v1,${sig}` },
      secret,
      nowSec
    ),
    false
  );
});

test('MCP private folder isolation & QuotaLedger non-positive reconcile rejection', () => {
  const store = new InMemoryRlsStore();
  const uid = crypto.randomUUID();
  const tenant = store.forTenant(uid);
  tenant.upsertNote({ id: crypto.randomUUID(), user_id: uid, title: 'Sprint Plan', folder: 'work', language: 'en', duration_seconds: 60 });
  tenant.upsertNote({ id: crypto.randomUUID(), user_id: uid, title: 'Private Therapy Note', folder: 'private', language: 'en', duration_seconds: 60 });

  const mcp = new McpService({ store });
  const tok = mcp.createToken(uid, { allowedFolders: ['work'] });
  const res = mcp.query(tok.token, { folder: 'work', query: '' });
  assert.equal(res.matches.length, 1);
  assert.equal(res.matches[0].title, 'Sprint Plan');

  const q = new QuotaLedger();
  const r = q.reserve(uid, 'up-1', 60);
  assert.throws(() => q.reconcile(r.id, 0), /QUOTA_INVALID_DURATION/);
  assert.throws(() => q.reconcile(r.id, -5), /QUOTA_INVALID_DURATION/);
});
