/**
 * VoiceNote AI — Wave 2 SSRF-Hardened URL, YouTube & PDF Importer Guard
 * Blocks RFC1918, loopback, link-local, AWS/GCP IMDS (169.254.169.254),
 * CGNAT (100.64.0.0/10), 0.0.0.0/8, IPv6 private/link-local/loopback,
 * IPv4-mapped IPv6 (::ffff:169.254.169.254), and non-HTTP(S) schemes.
 */

import net from 'node:net';

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

function ipv4ToInt(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return null;
  return (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
}

function inCidr4(ipInt, baseStr, prefix) {
  const base = ipv4ToInt(baseStr);
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (base & mask);
}

export function isBlockedIp(rawIp) {
  if (!rawIp) return true;
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');

  // Handle IPv4-mapped IPv6 like ::ffff:169.254.169.254 or ::ffff:a9fe:a9fe
  if (ip.startsWith('::ffff:')) {
    const rest = ip.slice(7);
    if (net.isIPv4(rest)) return isBlockedIp(rest);
    const hexMatch = rest.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const mapped = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
      return isBlockedIp(mapped);
    }
    return true;
  }

  if (net.isIPv4(ip)) {
    const n = ipv4ToInt(ip);
    if (n === null) return true;
    const blockedCidrs = [
      ['0.0.0.0', 8],
      ['10.0.0.0', 8],
      ['100.64.0.0', 10], // CGNAT / Tailscale / k8s
      ['127.0.0.0', 8],   // Loopback
      ['169.254.0.0', 16], // Link-local / Cloud IMDS
      ['172.16.0.0', 12],
      ['192.168.0.0', 16],
      ['224.0.0.0', 4],   // Multicast
      ['240.0.0.0', 4],   // Reserved
    ];
    return blockedCidrs.some(([b, p]) => inCidr4(n, b, p));
  }

  if (net.isIPv6(ip)) {
    if (ip === '::1' || ip === '::') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local (incl. fd00:ec2::254)
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) return true; // Link-local
    if (ip.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

export function validateImportUrl(rawUrl, { mode = 'web_article' } = {}) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('SSRF_INVALID_URL');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('SSRF_DISALLOWED_SCHEME');
  }
  if (parsed.username || parsed.password) {
    throw new Error('SSRF_CREDENTIALS_IN_URL');
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) {
    throw new Error('SSRF_BLOCKED_HOST');
  }

  const unbracketed = host.replace(/^\[|\]$/g, '');
  if (net.isIP(unbracketed) && isBlockedIp(unbracketed)) {
    throw new Error('SSRF_BLOCKED_IP');
  }

  if (mode === 'youtube' && !YOUTUBE_HOSTS.has(host)) {
    throw new Error('IMPORT_YOUTUBE_DOMAIN_REQUIRED');
  }

  return {
    normalizedUrl: parsed.toString(),
    hostname: host,
    mode,
  };
}
