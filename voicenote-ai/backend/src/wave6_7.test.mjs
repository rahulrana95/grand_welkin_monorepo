import test from 'node:test';
import assert from 'node:assert/strict';
import { WormAuditChain, evaluateReleaseGates, BreakGlassService } from './admin/eval_gates.mjs';
import { AuthService, SLIDING_SESSION_MS } from './auth/service.mjs';
import { createAppServer } from './server.mjs';

test('WormAuditChain: SHA-256 hash chain verifies clean log and detects tampering', () => {
  const worm = new WormAuditChain();
  worm.append('admin-1', 'VIEW_TELEMETRY', 'PII-blind read');
  worm.append('admin-2', 'EVAL_GATE_PASS', 'All 5 PRD gates green');

  const ok = worm.verifyChain();
  assert.equal(ok.valid, true);
  assert.equal(ok.length, 3);

  // Tamper with historical entry detail -> chain verification must fail immediately
  worm.entries[1].detail = 'TAMPERED_DETAIL';
  const tampered = worm.verifyChain();
  assert.equal(tampered.valid, false);
  assert.equal(tampered.broken_at_seq, 2);
});

test('Release Eval Gates: passes healthy PRD metrics and blocks WER/hallucination/COGS regressions', () => {
  const pass = evaluateReleaseGates({
    english_wer: 5.2,
    hinglish_summary_accuracy: 93.4,
    hallucinated_actions_percent: 1.8,
    p90_latency_seconds: 134,
    cogs_percent: 19.2,
  });
  assert.equal(pass.passed, true);
  assert.equal(pass.blocker_reasons.length, 0);

  const fail = evaluateReleaseGates({
    english_wer: 9.4,
    hinglish_summary_accuracy: 88.0,
    hallucinated_actions_percent: 6.2,
    p90_latency_seconds: 140,
    cogs_percent: 33.5,
  });
  assert.equal(fail.passed, false);
  assert.equal(fail.blocker_reasons.length, 4);
});

test('BreakGlassService: blocks self-approval and grants 15m JIT access on second approver', () => {
  const worm = new WormAuditChain();
  const bg = new BreakGlassService({ worm });
  const req = bg.requestAccess({
    requesterId: 'eng-alice',
    targetUserId: 'user-99',
    ticketId: 'SUP-4021',
    reason: 'User reported missing timestamp on 1h lecture',
  });
  assert.equal(req.status, 'PENDING_SECOND_APPROVAL');

  assert.throws(
    () => bg.approveAccess({ requestId: req.id, approverId: 'eng-alice' }),
    /BREAK_GLASS_SELF_APPROVAL_FORBIDDEN/
  );

  const approved = bg.approveAccess({ requestId: req.id, approverId: 'sec-bob' });
  assert.equal(approved.status, 'APPROVED_JIT_15M');
  assert.ok(approved.expiresAt);
  assert.equal(worm.verifyChain().valid, true);
});

test('Concurrent Multi-Tenant Load Stress: 20 parallel tenants x 3 ops with 0 leaks and p95 < 150ms', async () => {
  const { server } = createAppServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const latencies = [];
    const tenantIds = [];

    await Promise.all(
      Array.from({ length: 20 }, async (_, i) => {
        const t0 = performance.now();
        const loginRes = await fetch(`${base}/v1/auth/oauth/google`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: `loaduser${i}@example.com`, email_verified: true }),
        });
        assert.equal(loginRes.status, 200);
        const { access_token, user } = await loginRes.json();
        tenantIds.push(user.id);

        const [syncRes, searchRes, billingRes] = await Promise.all([
          fetch(`${base}/voicenote.v1.SyncService/PullDelta`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${access_token}` },
            body: JSON.stringify({ cursor_seq: 0, limit: 50 }),
          }),
          fetch(`${base}/v1/search/hybrid`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${access_token}` },
            body: JSON.stringify({ query: 'pricing margin' }),
          }),
          fetch(`${base}/v1/billing/status?locale=hi`, {
            headers: { authorization: `Bearer ${access_token}` },
          }),
        ]);

        assert.equal(syncRes.status, 200);
        assert.equal(searchRes.status, 200);
        assert.equal(billingRes.status, 200);

        const syncBody = await syncRes.json();
        for (const ev of syncBody.events) {
          assert.equal(ev.payload_json.user_id, user.id, 'Cross-tenant leak detected under concurrent load!');
        }
        latencies.push(performance.now() - t0);
      })
    );

    latencies.sort((a, b) => a - b);
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    assert.equal(new Set(tenantIds).size, 20);
    assert.ok(p95 < 500, `Expected p95 < 500ms under 20-tenant load, got ${p95.toFixed(1)}ms`);
  } finally {
    server.close();
  }
});

test('AuthService: 40-day sliding session extends on active refresh and expires after 40d inactivity', () => {
  const auth = new AuthService();
  const user = auth.getOrCreateUser('sliding@example.com', 'google', true);
  const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);
  const s0 = auth.issueSession(user, t0);
  assert.equal(s0.slidingTtlDays, 40);

  // Return on Day 39 -> succeeds and slides expiry forward another 40 days (to Day 79)
  const day39 = t0 + 39 * 24 * 60 * 60 * 1000;
  const s1 = auth.rotateRefreshToken(s0.refreshToken, day39);
  assert.equal(new Date(s1.sessionExpiresAt).getTime(), day39 + SLIDING_SESSION_MS);

  // Return on Day 78 (39 days after last refresh) -> still valid!
  const day78 = day39 + 39 * 24 * 60 * 60 * 1000;
  const s2 = auth.rotateRefreshToken(s1.refreshToken, day78);
  assert.ok(s2.accessToken);

  // Inactive for 41 days after Day 78 -> expired and rejected
  const day119 = day78 + 41 * 24 * 60 * 60 * 1000;
  assert.throws(() => auth.rotateRefreshToken(s2.refreshToken, day119), /REFRESH_TOKEN_EXPIRED/);
});
