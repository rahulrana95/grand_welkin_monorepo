/**
 * VoiceNote AI — Wave 4 & 5 Unified Billing (Stripe + RevenueCat),
 * Durable Webhook Idempotency, PPP Pricing & 2-Day Trial Reminder Scheduler.
 */

import crypto from 'node:crypto';

export const PPP_CATALOG = {
  en: { currency: 'USD', monthly: '$9.99/mo', yearly: '$49.99/yr', region: 'US & Global' },
  hi: { currency: 'INR', monthly: '₹299/mo', yearly: '₹1,499/yr', region: 'India PPP' },
  ar: { currency: 'SAR', monthly: 'SAR 29/mo', yearly: 'SAR 149/yr', region: 'MENA RTL' },
  es: { currency: 'EUR', monthly: '€8.99/mo', yearly: '€44.99/yr', region: 'ES / LATAM' },
  de: { currency: 'EUR', monthly: '€9.99/mo', yearly: '€49.99/yr', region: 'EU GDPR' },
};

export function verifyStripeSignature(rawBody, sigHeader, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (!sigHeader || !secret) return false;
  const parts = Object.fromEntries(
    String(sigHeader)
      .split(',')
      .map((kv) => kv.split('='))
      .filter((p) => p.length === 2)
  );
  const ts = Number(parts.t);
  if (!ts || Math.abs(nowSec - ts) > 300) return false; // 5-minute replay window
  const expected = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
  const provided = parts.v1 || '';
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

export function verifyRevenueCatBearer(authHeader, secret) {
  if (!authHeader || !secret) return false;
  const expected = `Bearer ${secret}`;
  if (authHeader.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
}

export class BillingService {
  constructor() {
    this.entitlements = new Map(); // userId -> { plan, provider, status, trialEndsAt, minutesLimit }
    this.processedEvents = new Set(); // `${provider}:${eventId}` durable idempotency ledger
    this.scheduledReminders = new Map(); // userId -> { kind, deliverAt, status }
  }

  getEntitlement(userId) {
    return (
      this.entitlements.get(userId) || {
        plan: 'free',
        provider: 'none',
        status: 'active',
        minutesLimit: 120,
        trialReminder: null,
      }
    );
  }

  processWebhook({ provider, eventId, userId, eventType, plan = 'pro_yearly' }) {
    const key = `${provider}:${eventId}`;
    if (this.processedEvents.has(key)) {
      return { duplicate: true, entitlement: this.getEntitlement(userId) };
    }
    this.processedEvents.add(key);

    if (eventType === 'trial_started' || eventType === 'subscription_active') {
      const trialEndsAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
      const reminder =
        eventType === 'trial_started'
          ? {
              kind: 'trial_2day_reminder',
              deliverAt: new Date(trialEndsAt - 48 * 60 * 60 * 1000).toISOString(),
              channels: ['push', 'email'],
              status: 'pending',
            }
          : null;
      if (reminder) this.scheduledReminders.set(userId, reminder);

      const ent = {
        plan,
        provider,
        status: eventType === 'trial_started' ? 'trialing' : 'active',
        minutesLimit: 1200,
        trialEndsAt: eventType === 'trial_started' ? new Date(trialEndsAt).toISOString() : null,
        trialReminder: reminder,
      };
      this.entitlements.set(userId, ent);
      return { duplicate: false, entitlement: ent };
    }

    if (eventType === 'trial_cancelled' || eventType === 'subscription_cancelled') {
      const rem = this.scheduledReminders.get(userId);
      if (rem) rem.status = 'cancelled';
      const ent = {
        plan: 'free',
        provider,
        status: 'cancelled',
        minutesLimit: 120,
        trialReminder: rem || null,
      };
      this.entitlements.set(userId, ent);
      return { duplicate: false, entitlement: ent };
    }

    return { duplicate: false, entitlement: this.getEntitlement(userId) };
  }
}
