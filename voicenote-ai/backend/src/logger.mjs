/**
 * VoiceNote AI — Zero-PII Structured Logger (DLP Enforced)
 * Recursively redacts sensitive fields before any log leaves the process.
 */

const REDACTED_KEYS = new Set([
  'transcript',
  'text',
  'audio',
  'audio_bytes',
  'email',
  'authorization',
  'cookie',
  'set-cookie',
  'token',
  'refresh_token',
  'access_token',
  'password',
  'secret',
  'presigned_url',
  'upload_url',
  'scratchpad_markdown',
]);

export function scrubPii(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((v) => scrubPii(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = scrubPii(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function createLogger(sink = (line) => process.stdout.write(line + '\n')) {
  function emit(level, msg, meta = {}) {
    const entry = {
      ts: new Date().toISOString(),
      level,
      msg,
      ...scrubPii(meta),
    };
    sink(JSON.stringify(entry));
    return entry;
  }
  return {
    info: (msg, meta) => emit('info', msg, meta),
    warn: (msg, meta) => emit('warn', msg, meta),
    error: (msg, meta) => emit('error', msg, meta),
  };
}
