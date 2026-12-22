/**
 * VoiceNote AI — Two-Phase Atomic Quota Ledger
 * Prevents parallel upload TOCTOU spend bypass across Web & Mobile.
 */

import crypto from 'node:crypto';

export class QuotaLedger {
  constructor() {
    this.usage = new Map(); // userId -> { limitSeconds, usedSeconds, reservedSeconds }
    this.reservations = new Map(); // reservationId -> { userId, uploadId, reservedSeconds, status, expiresAt }
  }

  setLimit(userId, limitSeconds) {
    const cur = this.usage.get(userId) ?? { limitSeconds, usedSeconds: 0, reservedSeconds: 0 };
    cur.limitSeconds = limitSeconds;
    this.usage.set(userId, cur);
  }

  getUsage(userId) {
    return this.usage.get(userId) ?? { limitSeconds: 120 * 60, usedSeconds: 0, reservedSeconds: 0 };
  }

  sweepExpired(userId, nowMs = Date.now()) {
    for (const res of this.reservations.values()) {
      if (res.userId === userId && res.status === 'reserved' && res.expiresAt <= nowMs) {
        const cur = this.getUsage(userId);
        cur.reservedSeconds = Math.max(0, cur.reservedSeconds - res.reservedSeconds);
        res.status = 'expired';
      }
    }
  }

  reserve(userId, uploadId, estimatedSeconds) {
    if (!Number.isFinite(estimatedSeconds) || estimatedSeconds <= 0) throw new Error('QUOTA_INVALID_DURATION');
    this.sweepExpired(userId);
    const cur = this.getUsage(userId);
    if (cur.usedSeconds + cur.reservedSeconds + estimatedSeconds > cur.limitSeconds) {
      throw new Error('QUOTA_EXCEEDED');
    }
    cur.reservedSeconds += estimatedSeconds;
    this.usage.set(userId, cur);
    const id = crypto.randomUUID();
    const res = {
      id,
      userId,
      uploadId,
      reservedSeconds: estimatedSeconds,
      status: 'reserved',
      expiresAt: Date.now() + 30 * 60 * 1000,
    };
    this.reservations.set(id, res);
    return res;
  }

  reconcile(reservationId, actualSeconds) {
    if (!Number.isFinite(actualSeconds) || actualSeconds <= 0) {
      throw new Error('QUOTA_INVALID_DURATION');
    }
    const res = this.reservations.get(reservationId);
    if (!res || res.status !== 'reserved') throw new Error('RESERVATION_NOT_ACTIVE');
    const cur = this.getUsage(res.userId);
    cur.reservedSeconds = Math.max(0, cur.reservedSeconds - res.reservedSeconds);
    if (cur.usedSeconds + actualSeconds > cur.limitSeconds) {
      res.status = 'released';
      throw new Error('QUOTA_EXCEEDED_AFTER_FFPROBE');
    }
    cur.usedSeconds += actualSeconds;
    res.status = 'settled';
    return cur;
  }

  release(reservationId) {
    const res = this.reservations.get(reservationId);
    if (!res || res.status !== 'reserved') return;
    const cur = this.getUsage(res.userId);
    cur.reservedSeconds = Math.max(0, cur.reservedSeconds - res.reservedSeconds);
    res.status = 'released';
  }
}
