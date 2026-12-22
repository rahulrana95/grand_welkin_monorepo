export interface ValidationResult {
  valid: boolean;
  error?: string;
  normalized?: string;
}

const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export function validateEmail(raw: string): ValidationResult {
  const email = (raw || '').trim().toLowerCase();
  if (!email) {
    return { valid: false, error: 'Please enter your email address.' };
  }
  if (email.length > 254) {
    return { valid: false, error: 'Email address is too long.' };
  }
  if (!EMAIL_RE.test(email)) {
    return { valid: false, error: 'Enter a valid email (e.g., name@company.com).' };
  }
  const [, domain] = email.split('@');
  if (!domain || domain.startsWith('-') || domain.endsWith('-') || !domain.includes('.')) {
    return { valid: false, error: 'Email domain looks invalid.' };
  }
  return { valid: true, normalized: email };
}

export function validateMagicCode(raw: string): ValidationResult {
  const code = (raw || '').trim();
  if (!code) {
    return { valid: false, error: 'Enter the verification code sent to your email.' };
  }
  if (code.length < 6) {
    return { valid: false, error: 'Code must be at least 6 characters.' };
  }
  return { valid: true, normalized: code };
}

export type ImportKind = 'youtube' | 'web' | 'podcast' | 'whatsapp';

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /\.local$/i,
  /\.internal$/i,
];

export function validateImportUrl(raw: string, kind: ImportKind): ValidationResult {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Paste a URL to import.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL. Must start with https://' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only http:// and https:// links are allowed.' };
  }
  if (PRIVATE_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) {
    return {
      valid: false,
      error: 'Blocked by SSRF protection: private or local network URLs are not allowed.',
    };
  }
  if (
    kind === 'youtube' &&
    !/(^|\.)youtube\.com$/i.test(parsed.hostname) &&
    !/^youtu\.be$/i.test(parsed.hostname)
  ) {
    return { valid: false, error: 'Please paste a valid youtube.com or youtu.be link.' };
  }
  return { valid: true, normalized: parsed.toString() };
}

export function validateNoteTitle(raw: string): ValidationResult {
  const cleaned = (raw || '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned) {
    return { valid: false, error: 'Title cannot be empty.' };
  }
  if (cleaned.length > 120) {
    return { valid: false, error: 'Title must be 120 characters or fewer.' };
  }
  return { valid: true, normalized: cleaned };
}

export function validateAskQuery(raw: string): ValidationResult {
  const q = (raw || '').trim();
  if (q.length < 3) {
    return { valid: false, error: 'Ask a question with at least 3 characters.' };
  }
  if (q.length > 500) {
    return { valid: false, error: 'Question must be under 500 characters.' };
  }
  return { valid: true, normalized: q };
}

export function validateDurationSeconds(sec: number): ValidationResult {
  if (!Number.isFinite(sec) || sec <= 0) {
    return { valid: false, error: 'Recording must be at least 1 second long.' };
  }
  if (sec > 10800) {
    return { valid: false, error: 'Single recording exceeds the 3-hour limit.' };
  }
  return { valid: true };
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
