import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { BillingService, verifyStripeSignature, verifyRevenueCatBearer } from './billing/service.mjs';
import { CryptoShredService } from './privacy/crypto_shred.mjs';
import { McpService } from './mcp/server.mjs';
import { InMemoryRlsStore } from './db/rls.mjs';

test('Billing: Stripe HMAC, RevenueCat Bearer, durable idempotency & 2-day trial reminder auto-cancel', () => {
  const secret = 'whsec_test_12345';
  const body = JSON.stringify({ id: 'evt_1' });
  const now = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', secret).update(`${now}.${body}`).digest('hex');

  assert.equal(verifyStripeSignature(body, `t=${now},v1=${sig}`, secret, now), true);
  assert.equal(verifyStripeSignature(body, `t=${now - 600},v1=${sig}`, secret, now), false); // replay rejected
  assert.equal(verifyRevenueCatBearer('Bearer rc_secret', 'rc_secret'), true);
  assert.equal(verifyRevenueCatBearer('Bearer wrong', 'rc_secret'), false);

  const billing = new BillingService();
  const uid = crypto.randomUUID();
  const first = billing.processWebhook({
    provider: 'revenuecat',
    eventId: 'rc_evt_01',
    userId: uid,
    eventType: 'trial_started',
  });
  assert.equal(first.duplicate, false);
  assert.equal(first.entitlement.plan, 'pro_yearly');
  assert.equal(first.entitlement.trialReminder.status, 'pending');

  // Duplicate webhook replay is idempotent
  const dup = billing.processWebhook({
    provider: 'revenuecat',
    eventId: 'rc_evt_01',
    userId: uid,
    eventType: 'trial_started',
  });
  assert.equal(dup.duplicate, true);

  // Early cancellation cancels the pending 2-day trial reminder
  const cancelled = billing.processWebhook({
    provider: 'revenuecat',
    eventId: 'rc_evt_02',
    userId: uid,
    eventType: 'trial_cancelled',
  });
  assert.equal(cancelled.entitlement.plan, 'free');
  assert.equal(cancelled.entitlement.trialReminder.status, 'cancelled');
});

test('CryptoShredService: per-user DEK encrypts/decrypts and shredding permanently destroys ciphertext readability', () => {
  const cs = new CryptoShredService();
  const uid = crypto.randomUUID();
  const ct = cs.encryptForUser(uid, 'Confidential Hinglish board meeting transcript');
  assert.equal(cs.decryptForUser(uid, ct), 'Confidential Hinglish board meeting transcript');

  const tombstone = cs.shredUser(uid);
  assert.ok(tombstone.user_id_sha256);
  assert.throws(() => cs.decryptForUser(uid, ct), /DEK_SHREDDED/);
  assert.throws(() => cs.encryptForUser(uid, 'new data'), /DEK_SHREDDED/);
});

test('McpService: SHA-256 hashed vn_pat_ tokens, private folder excluded, audit log & instant revoke', () => {
  const store = new InMemoryRlsStore();
  const uid = crypto.randomUUID();
  store.forTenant(uid).upsertNote({ id: crypto.randomUUID(), user_id: uid, title: 'Work Note', language: 'en', duration_seconds: 60 });

  const mcp = new McpService({ store });
  const created = mcp.createToken(uid, { allowedFolders: ['work', 'private'] });
  assert.ok(created.token.startsWith('vn_pat_'));
  assert.equal(mcp.tokensByHash.has(created.token), false); // hashed only
  assert.deepEqual(created.allowed_folders, ['work']); // private excluded by default

  const ok = mcp.query(created.token, { query: 'work', folder: 'work' });
  assert.equal(ok.matches.length, 1);
  assert.equal(ok.trust_tier, 'personal_voice');

  assert.throws(() => mcp.query(created.token, { query: 'secret', folder: 'private' }), /MCP_FOLDER_EXCLUDED/);
  assert.equal(mcp.getAuditLog(uid).length, 2);

  mcp.revokeToken(uid, created.token_id);
  assert.throws(() => mcp.query(created.token, { query: 'work', folder: 'work' }), /MCP_TOKEN_INVALID_OR_REVOKED/);
});
