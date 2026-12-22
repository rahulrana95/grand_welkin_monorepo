/**
 * VoiceNote AI — Cryptographic Firebase ID Token Verifier
 * Verifies RS256 Firebase Auth ID tokens against Google's official X.509 certificates
 * without requiring heavy native dependencies (Cloud Run Starter Tier compatible).
 */

import crypto from 'node:crypto';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let cacheExpiresAt = 0;

async function getFirebasePublicCerts() {
  if (cachedCerts && Date.now() < cacheExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) throw new Error('FIREBASE_CERTS_FETCH_FAILED');
  const cc = res.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/);
  const maxAgeSec = match ? Number(match[1]) : 3600;
  cachedCerts = await res.json();
  cacheExpiresAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

export async function verifyFirebaseIdToken(
  idToken,
  { projectId = process.env.FIREBASE_PROJECT_ID || 'sustained-catcher-m3x0l', certsOverride = null } = {}
) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('AUTH_MISSING_ID_TOKEN');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('AUTH_MALFORMED_ID_TOKEN');

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('AUTH_INVALID_ID_TOKEN_ALG');
  }

  const certs = certsOverride || (await getFirebasePublicCerts());
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('AUTH_UNKNOWN_SIGNING_KEY');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!validSig) {
    throw new Error('AUTH_INVALID_ID_TOKEN_SIGNATURE');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) throw new Error('AUTH_INVALID_AUDIENCE');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('AUTH_INVALID_ISSUER');
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('AUTH_INVALID_SUBJECT');
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) throw new Error('AUTH_ID_TOKEN_EXPIRED');
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) throw new Error('AUTH_ID_TOKEN_FUTURE');
  if (payload.email_verified !== true || !payload.email) throw new Error('OAUTH_EMAIL_UNVERIFIED');

  return {
    uid: payload.sub,
    email: String(payload.email).toLowerCase(),
    email_verified: true,
    name: payload.name || null,
    admin: payload.admin === true,
  };
}
