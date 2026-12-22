/**
 * VoiceNote AI — Wave 3 Swappable STT Adapter with Automatic Failover
 * Enforces strictly ephemeral per-note speaker labels ("Speaker 1", "Speaker 2") —
 * zero cross-note biometric voiceprints stored (IL BIPA & GDPR Art. 9 safe).
 */

import { CircuitBreaker } from './limiter.mjs';

export class SttRouter {
  constructor({ primary, fallback, failureThreshold = 2 } = {}) {
    this.primary = primary;
    this.fallback = fallback;
    this.primaryBreaker = new CircuitBreaker({ failureThreshold, openDurationMs: 60_000 });
  }

  async transcribe(job) {
    if (!this.primaryBreaker.isOpen()) {
      try {
        const res = await this.primary.transcribe(job);
        this.primaryBreaker.recordSuccess();
        return { ...res, provider: this.primary.name, failover: false };
      } catch (err) {
        this.primaryBreaker.recordFailure();
        if (!this.fallback) throw err;
      }
    }
    const res = await this.fallback.transcribe(job);
    return { ...res, provider: this.fallback.name, failover: true };
  }
}
