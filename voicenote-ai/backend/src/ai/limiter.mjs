/**
 * VoiceNote AI — Wave 3 Dual Token Bucket Rate Limiter (RPM + ITPM),
 * Full Jitter Backoff, and Shared Circuit Breaker (Audit Perf #3).
 */

export class DualTokenBucketLimiter {
  constructor({ rpmLimit = 60, itpmLimit = 100_000, windowMs = 60_000 } = {}) {
    this.rpmLimit = rpmLimit;
    this.itpmLimit = itpmLimit;
    this.windowMs = windowMs;
    this.buckets = new Map(); // tier -> { windowStart, reqs, tokens }
  }

  tryConsume(tier, estimatedInputTokens, now = Date.now()) {
    let b = this.buckets.get(tier);
    if (!b || now - b.windowStart >= this.windowMs) {
      b = { windowStart: now, reqs: 0, tokens: 0 };
      this.buckets.set(tier, b);
    }
    if (b.reqs + 1 > this.rpmLimit) {
      return { allowed: false, reason: 'RPM_EXCEEDED', retryAfterMs: this.windowMs - (now - b.windowStart) };
    }
    if (b.tokens + estimatedInputTokens > this.itpmLimit) {
      return { allowed: false, reason: 'ITPM_EXCEEDED', retryAfterMs: this.windowMs - (now - b.windowStart) };
    }
    b.reqs += 1;
    b.tokens += estimatedInputTokens;
    return { allowed: true, remainingReqs: this.rpmLimit - b.reqs, remainingTokens: this.itpmLimit - b.tokens };
  }
}

export function computeFullJitterDelayMs(attempt, { baseMs = 500, capMs = 30_000, rand = Math.random } = {}) {
  const exp = Math.min(capMs, baseMs * 2 ** Math.max(0, attempt));
  return Math.floor(rand() * exp);
}

export class CircuitBreaker {
  constructor({ failureThreshold = 3, openDurationMs = 60_000 } = {}) {
    this.failureThreshold = failureThreshold;
    this.openDurationMs = openDurationMs;
    this.failures = 0;
    this.openedAt = null;
  }

  isOpen(now = Date.now()) {
    if (this.openedAt === null) return false;
    if (now - this.openedAt >= this.openDurationMs) {
      // Half-open probe allowed
      return false;
    }
    return true;
  }

  recordSuccess() {
    this.failures = 0;
    this.openedAt = null;
  }

  recordFailure(now = Date.now()) {
    this.failures += 1;
    if (this.failures >= this.failureThreshold) {
      this.openedAt = now;
    }
  }
}
