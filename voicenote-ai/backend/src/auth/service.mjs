/**
 * VoiceNote AI — Hardened Auth Service
 * - 2-step email magic link (GET landing -> POST confirm; SHA-256 hashed in store)
 * - Short-lived signed access tokens (15m) + rotating refresh tokens with reuse family revocation
 * - Instant revocation via revokedBefore timestamp + jti blocklist
 * - 30-second single-use realtime tickets (never pass JWT in WS/SSE query strings)
 */

import crypto from 'node:crypto';

function b64url(buf) {
  return Buffer.from(buf).toString('base64url');
}

function sha256Hex(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

export const SLIDING_SESSION_DAYS = 40;
export const SLIDING_SESSION_MS = SLIDING_SESSION_DAYS * 24 * 60 * 60 * 1000;

export class AuthService {
  constructor({ signingSecret = crypto.randomBytes(32).toString('hex') } = {}) {
    this.signingSecret = signingSecret;
    this.usersByEmail = new Map();
    this.magicTokens = new Map(); // sha256(token) -> { email, expiresAt, used }
    this.refreshFamilies = new Map(); // familyId -> { userId, user, currentHash, revoked, expiresAt }
    this.revokedBefore = new Map(); // userId -> epochMs
    this.revokedJti = new Set();
    this.realtimeTickets = new Map(); // sha256(ticket) -> { userId, expiresAt, used }
  }

  getOrCreateUser(email, provider = 'magic_link', emailVerified = true, { isAdmin = false } = {}) {
    if (!emailVerified) {
      throw new Error('OAUTH_EMAIL_UNVERIFIED');
    }
    const norm = email.trim().toLowerCase();
    const adminAllowlist = new Set(
      String(process.env.ADMIN_EMAILS || (process.env.NODE_ENV === 'test' ? 'rahul@grandwelkin.com' : ''))
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
    let user = this.usersByEmail.get(norm);
    if (!user) {
      user = {
        id: crypto.randomUUID(),
        email: norm,
        auth_provider: provider,
        plan: 'free',
        locale: 'en',
        role: isAdmin || adminAllowlist.has(norm) ? 'admin' : 'user',
        onboarding_completed: false,
        default_use_case: 'meeting',
      };
      this.usersByEmail.set(norm, user);
    }
    return user;
  }

  loginWithGoogle({ email, emailVerified, isAdmin = false }) {
    const user = this.getOrCreateUser(email, 'google', Boolean(emailVerified), { isAdmin });
    return {
      user,
      is_first_time: !user.onboarding_completed,
      ...this.issueSession(user),
    };
  }

  completeOnboarding(userId, { useCase = 'meeting', consentAcknowledged = true } = {}) {
    if (!consentAcknowledged) throw new Error('CONSENT_REQUIRED');
    for (const user of this.usersByEmail.values()) {
      if (user.id === userId) {
        user.onboarding_completed = true;
        user.default_use_case = useCase;
        return user;
      }
    }
    throw new Error('USER_NOT_FOUND');
  }

  requestMagicLink(email) {
    const rawToken = b64url(crypto.randomBytes(32));
    const hash = sha256Hex(rawToken);
    this.magicTokens.set(hash, {
      email: email.trim().toLowerCase(),
      expiresAt: Date.now() + 10 * 60 * 1000,
      used: false,
    });
    return { token: rawToken, expiresInSeconds: 600 };
  }

  confirmMagicLink(rawToken) {
    const hash = sha256Hex(rawToken);
    const rec = this.magicTokens.get(hash);
    if (!rec || rec.used || rec.expiresAt < Date.now()) {
      throw new Error('MAGIC_LINK_INVALID_OR_EXPIRED');
    }
    rec.used = true;
    const user = this.getOrCreateUser(rec.email, 'magic_link', true);
    return { user, is_first_time: !user.onboarding_completed, ...this.issueSession(user) };
  }

  issueSession(user, nowMs = Date.now()) {
    const familyId = crypto.randomUUID();
    const refreshToken = `${familyId}.${b64url(crypto.randomBytes(32))}`;
    const expiresAt = nowMs + SLIDING_SESSION_MS;
    this.refreshFamilies.set(familyId, {
      userId: user.id,
      user,
      currentHash: sha256Hex(refreshToken),
      revoked: false,
      expiresAt,
    });
    const accessToken = this.signAccessToken(user);
    return {
      accessToken,
      refreshToken,
      familyId,
      sessionExpiresAt: new Date(expiresAt).toISOString(),
      slidingTtlDays: SLIDING_SESSION_DAYS,
    };
  }

  signAccessToken(user, ttlSeconds = 900) {
    const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const now = Math.floor(Date.now() / 1000);
    const payload = b64url(
      JSON.stringify({
        sub: user.id,
        role: user.role,
        plan: user.plan,
        jti: crypto.randomUUID(),
        iat: now,
        exp: now + ttlSeconds,
      })
    );
    const sig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${header}.${payload}`)
      .digest('base64url');
    return `${header}.${payload}.${sig}`;
  }

  verifyAccessToken(token) {
    if (!token || typeof token !== 'string') throw new Error('AUTH_MISSING');
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('AUTH_MALFORMED');
    const [header, payload, sig] = parts;
    const expected = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${header}.${payload}`)
      .digest('base64url');
    if (
      sig.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    ) {
      throw new Error('AUTH_INVALID_SIGNATURE');
    }
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (claims.exp <= nowSec) throw new Error('AUTH_EXPIRED');
    if (this.revokedJti.has(claims.jti)) throw new Error('AUTH_REVOKED');
    const revBefore = this.revokedBefore.get(claims.sub);
    if (revBefore && claims.iat * 1000 < revBefore) throw new Error('AUTH_USER_REVOKED');
    return claims;
  }

  rotateRefreshToken(refreshToken, nowMs = Date.now()) {
    const [familyId] = (refreshToken || '').split('.');
    const fam = this.refreshFamilies.get(familyId);
    if (!fam || fam.revoked) {
      throw new Error('REFRESH_TOKEN_REVOKED');
    }
    if (nowMs > fam.expiresAt) {
      fam.revoked = true;
      throw new Error('REFRESH_TOKEN_EXPIRED');
    }
    const presentedHash = sha256Hex(refreshToken);
    if (presentedHash !== fam.currentHash) {
      // Reuse detected -> revoke entire token family + user sessions immediately
      fam.revoked = true;
      this.revokeAllForUser(fam.userId);
      throw new Error('REFRESH_TOKEN_REUSE_DETECTED');
    }
    const nextRefresh = `${familyId}.${b64url(crypto.randomBytes(32))}`;
    fam.currentHash = sha256Hex(nextRefresh);
    fam.expiresAt = nowMs + SLIDING_SESSION_MS; // Slide expiry forward another 40 days
    return {
      accessToken: this.signAccessToken(fam.user),
      refreshToken: nextRefresh,
      sessionExpiresAt: new Date(fam.expiresAt).toISOString(),
      slidingTtlDays: SLIDING_SESSION_DAYS,
    };
  }

  revokeAllForUser(userId) {
    // +1000ms ensures tokens issued in the same second are also rejected immediately
    this.revokedBefore.set(userId, Date.now() + 1000);
    for (const fam of this.refreshFamilies.values()) {
      if (fam.userId === userId) fam.revoked = true;
    }
  }

  issueRealtimeTicket(userId) {
    const raw = b64url(crypto.randomBytes(24));
    this.realtimeTickets.set(sha256Hex(raw), {
      userId,
      expiresAt: Date.now() + 30 * 1000,
      used: false,
    });
    return { ticket: raw, expiresInSeconds: 30 };
  }

  consumeRealtimeTicket(raw) {
    const rec = this.realtimeTickets.get(sha256Hex(raw));
    if (!rec || rec.used || rec.expiresAt < Date.now()) {
      throw new Error('REALTIME_TICKET_INVALID');
    }
    rec.used = true;
    return rec.userId;
  }
}
