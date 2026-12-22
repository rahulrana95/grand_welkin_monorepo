/**
 * VoiceNote AI — Dodo Payments Integration (Merchant of Record)
 * - Supports global USD/EUR + India INR PPP checkout sessions via Dodo Payments API.
 * - Verifies Standard Webhooks HMAC-SHA256 signatures (`webhook-id`, `webhook-timestamp`, `webhook-signature`)
 *   with a 5-minute replay window and timing-safe comparison.
 */

import crypto from 'node:crypto';

export const DODO_PRODUCT_CATALOG = {
  pro_monthly: process.env.DODO_PRODUCT_PRO_MONTHLY || 'pdt_voicenote_pro_monthly',
  pro_yearly: process.env.DODO_PRODUCT_PRO_YEARLY || 'pdt_voicenote_pro_yearly',
};

export function verifyDodoWebhookSignature(
  rawBody,
  headers,
  secret,
  nowSec = Math.floor(Date.now() / 1000)
) {
  if (!secret || typeof secret !== 'string') return false;
  const webhookId = headers['webhook-id'] || headers['Webhook-Id'];
  const webhookTs = headers['webhook-timestamp'] || headers['Webhook-Timestamp'];
  const webhookSig = headers['webhook-signature'] || headers['Webhook-Signature'];
  if (!webhookId || !webhookTs || !webhookSig) return false;

  const tsNum = Number(webhookTs);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
    return false; // 5-minute replay window
  }

  // Standard Webhooks secrets may be prefixed with `whsec_` (base64 encoded)
  const keyBytes = secret.startsWith('whsec_')
    ? Buffer.from(secret.slice(6), 'base64')
    : Buffer.from(secret, 'utf8');

  const signedPayload = `${webhookId}.${webhookTs}.${rawBody}`;
  const expectedB64 = crypto.createHmac('sha256', keyBytes).update(signedPayload).digest('base64');

  // Header may contain multiple space-delimited signatures: "v1,<sig1> v1,<sig2>"
  const candidates = String(webhookSig)
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.startsWith('v1,'))
    .map((part) => part.slice(3));

  for (const sig of candidates) {
    if (sig.length === expectedB64.length) {
      if (crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedB64))) {
        return true;
      }
    }
  }
  return false;
}

export function mapDodoEventType(dodoType) {
  switch (String(dodoType || '').toLowerCase()) {
    case 'subscription.active':
    case 'subscription.renewed':
    case 'payment.succeeded':
      return 'subscription_active';
    case 'subscription.on_hold':
    case 'subscription.cancelled':
    case 'subscription.expired':
    case 'subscription.failed':
      return 'subscription_cancelled';
    default:
      return 'ignored';
  }
}

export async function createDodoCheckoutSession({
  apiKey = process.env.DODO_PAYMENTS_API_KEY,
  env = process.env.DODO_PAYMENTS_ENV || 'test',
  plan = 'pro_yearly',
  email,
  userId,
  returnUrl,
}) {
  if (!apiKey) {
    throw new Error('DODO_API_KEY_NOT_CONFIGURED');
  }
  const baseUrl = env === 'live' ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com';
  const productId = DODO_PRODUCT_CATALOG[plan] || DODO_PRODUCT_CATALOG.pro_yearly;

  const res = await fetch(`${baseUrl}/checkouts`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: { email },
      return_url: returnUrl,
      metadata: {
        user_id: userId,
        plan,
        app: 'voicenote-ai',
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`DODO_CHECKOUT_FAILED_${res.status}`);
  }
  return {
    provider: 'dodo_payments',
    session_id: data.session_id || data.id || null,
    checkout_url: data.checkout_url || data.payment_link || null,
    plan,
    product_id: productId,
  };
}
