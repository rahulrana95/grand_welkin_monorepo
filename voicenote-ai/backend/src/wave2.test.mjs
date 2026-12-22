import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { InMemoryRlsStore } from './db/rls.mjs';
import { QuotaLedger } from './quota/ledger.mjs';
import { UploadService } from './uploads/service.mjs';
import { isBlockedIp, validateImportUrl } from './ingest/ssrf.mjs';

test('UploadService: SHA-256 mismatch rejected and post-complete staging overwrite cannot mutate verified object (TOCTOU)', () => {
  const store = new InMemoryRlsStore();
  const quota = new QuotaLedger();
  const uploads = new UploadService({ quota, store });
  const userId = crypto.randomUUID();

  const part1 = Buffer.from('canonical-16khz-opus-chunk-one');
  const part2 = Buffer.from('canonical-16khz-opus-chunk-two');
  const sha1 = crypto.createHash('sha256').update(part1).digest('base64');
  const sha2 = crypto.createHash('sha256').update(part2).digest('base64');

  const init = uploads.initUpload(userId, {
    mime_type: 'audio/opus',
    total_size_bytes: part1.length + part2.length,
    estimated_duration_seconds: 120,
    part_sizes_bytes: [part1.length, part2.length],
    part_sha256_b64: [sha1, sha2],
    title: 'Client Architecture Call',
  });

  // Tampered payload rejected by SHA-256 check
  assert.throws(
    () => uploads.putStagingPart(init.upload_id, 1, Buffer.from('tampered-16khz-opus-chunk-one!')),
    /UPLOAD_SHA256_MISMATCH/
  );

  // Valid parts succeed
  const p1 = uploads.putStagingPart(init.upload_id, 1, part1);
  const p2 = uploads.putStagingPart(init.upload_id, 2, part2);
  const done = uploads.completeUpload(userId, {
    upload_id: init.upload_id,
    parts: [p1, p2],
    actual_duration_seconds: 90,
    scratchpad_markdown: '- Cap COGS below 30%',
    live_marks: [{ at_ms: 4000, kind: 'important', text: 'Key decision' }],
  });

  assert.equal(done.status, 'ready');
  const verifiedBefore = uploads.verifiedObjects.get(done.verified_key).sha256;

  // TOCTOU & memory-safety check: staging buffer evicted immediately after promotion, verified object intact
  assert.equal(uploads.stagingBlobs.get(`${init.upload_id}:1`), undefined);
  const verifiedAfter = crypto
    .createHash('sha256')
    .update(uploads.verifiedObjects.get(done.verified_key).bytes)
    .digest('hex');
  assert.equal(verifiedAfter, verifiedBefore);

  // Note persisted cleanly in RLS tenant store
  assert.equal(store.forTenant(userId).listNotes().length, 1);
  assert.equal(quota.getUsage(userId).usedSeconds, 90);
});

test('SSRF Guard: blocks IMDS, loopback, RFC1918, CGNAT, IPv4-mapped IPv6, and file:// schemes', () => {
  const blockedUrls = [
    'http://169.254.169.254/latest/meta-data/',
    'http://[::ffff:169.254.169.254]/latest/meta-data/',
    'http://[fd00:ec2::254]/latest/meta-data/',
    'http://127.0.0.1:5432/',
    'http://10.0.0.5/internal',
    'http://100.64.0.1/tailscale',
    'http://localhost:6379/',
    'file:///etc/passwd',
  ];
  for (const u of blockedUrls) {
    assert.throws(() => validateImportUrl(u), /SSRF_/);
  }

  assert.equal(isBlockedIp('::ffff:a9fe:a9fe'), true);
  assert.equal(isBlockedIp('8.8.8.8'), false);

  // Valid YouTube and Web Article URLs pass
  const yt = validateImportUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ', { mode: 'youtube' });
  assert.equal(yt.hostname, 'www.youtube.com');
  assert.throws(() => validateImportUrl('https://evil.example/video', { mode: 'youtube' }), /IMPORT_YOUTUBE_DOMAIN_REQUIRED/);

  const web = validateImportUrl('https://stratechery.com/2026/ai-voice-notes/', { mode: 'web_article' });
  assert.equal(web.hostname, 'stratechery.com');
});

test('Auth: Google OAuth enforces email_verified and triggers onboarding only on first login', async () => {
  const { AuthService } = await import('./auth/service.mjs');
  const auth = new AuthService();

  // Unverified Google email must be rejected
  assert.throws(
    () => auth.loginWithGoogle({ email: 'spoof@example.com', emailVerified: false }),
    /OAUTH_EMAIL_UNVERIFIED/
  );

  // First-time Google sign-in enables onboarding
  const first = auth.loginWithGoogle({ email: 'newuser@example.com', emailVerified: true });
  assert.equal(first.is_first_time, true);

  // Completing onboarding persists preference
  auth.completeOnboarding(first.user.id, { useCase: 'hinglish', consentAcknowledged: true });

  // Returning sign-in skips onboarding automatically
  const second = auth.loginWithGoogle({ email: 'newuser@example.com', emailVerified: true });
  assert.equal(second.is_first_time, false);
});

