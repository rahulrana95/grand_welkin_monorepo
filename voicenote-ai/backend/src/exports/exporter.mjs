/**
 * VoiceNote AI — Wave 3 Multi-Format Exporter (TXT, Markdown, SRT, VTT)
 * & Revocable Share-Link Service (SHA-256 hashed tokens, instant 404 on revoke).
 */

import crypto from 'node:crypto';
import { stripUnsafeMarkdown } from '../ai/grounding.mjs';

function formatSrtTime(ms) {
  const total = Math.max(0, Math.floor(ms));
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  const rem = total % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(rem).padStart(3, '0')}`;
}

function formatVttTime(ms) {
  return formatSrtTime(ms).replace(',', '.');
}

function safeFilename(id, ext) {
  const clean = String(id || 'note').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'note';
  return `${clean}.${ext}`;
}

export function exportNote(note, segments, format = 'md') {
  const fmt = String(format || 'md').toLowerCase();
  const title = stripUnsafeMarkdown(note.title || 'Untitled Note');

  if (fmt === 'txt') {
    const lines = [title, ''];
    for (const s of segments) {
      lines.push(`[${formatVttTime(s.start_ms)}] ${s.speaker_label}: ${stripUnsafeMarkdown(s.text)}`);
    }
    return { contentType: 'text/plain; charset=utf-8', filename: safeFilename(note.id, 'txt'), body: lines.join('\n') };
  }

  if (fmt === 'srt') {
    const blocks = segments.map(
      (s, i) => `${i + 1}\n${formatSrtTime(s.start_ms)} --> ${formatSrtTime(s.end_ms)}\n${s.speaker_label}: ${stripUnsafeMarkdown(s.text)}`
    );
    return { contentType: 'application/x-subrip; charset=utf-8', filename: safeFilename(note.id, 'srt'), body: blocks.join('\n\n') + '\n' };
  }

  if (fmt === 'vtt') {
    const blocks = segments.map(
      (s) => `${formatVttTime(s.start_ms)} --> ${formatVttTime(s.end_ms)}\n${s.speaker_label}: ${stripUnsafeMarkdown(s.text)}`
    );
    return { contentType: 'text/vtt; charset=utf-8', filename: safeFilename(note.id, 'vtt'), body: `WEBVTT\n\n${blocks.join('\n\n')}\n` };
  }

  // Default: sanitized Markdown
  const md = [
    `# ${title}`,
    '',
    '## Transcript',
    ...segments.map((s) => `- **${s.speaker_label}** (\`${formatVttTime(s.start_ms)}\`): ${stripUnsafeMarkdown(s.text)}`),
  ].join('\n');
  return { contentType: 'text/markdown; charset=utf-8', filename: safeFilename(note.id, 'md'), body: md };
}

export class ShareService {
  constructor() {
    this.byHash = new Map(); // sha256(token) -> record
    this.byId = new Map(); // shareId -> record
  }

  createShare(userId, noteId, { includeAudio = false } = {}) {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenSha256 = crypto.createHash('sha256').update(rawToken).digest('hex');
    const record = {
      id: crypto.randomUUID(),
      userId,
      noteId,
      tokenSha256,
      includeAudio: Boolean(includeAudio),
      revokedAt: null,
      createdAt: Date.now(),
    };
    this.byHash.set(tokenSha256, record);
    this.byId.set(record.id, record);
    return {
      share_id: record.id,
      token: rawToken, // Returned once to creator; only SHA-256 stored server-side
      share_url: `/s/${rawToken}`,
      include_audio: record.includeAudio,
    };
  }

  revokeShare(userId, shareId) {
    const rec = this.byId.get(shareId);
    if (!rec || rec.userId !== userId) throw new Error('SHARE_NOT_FOUND');
    rec.revokedAt = Date.now();
    return { share_id: shareId, revoked: true };
  }

  revokeAllForUser(userId) {
    const now = Date.now();
    for (const rec of this.byId.values()) {
      if (rec.userId === userId && rec.revokedAt === null) {
        rec.revokedAt = now;
      }
    }
  }

  resolvePublicToken(rawToken) {
    const hash = crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
    const rec = this.byHash.get(hash);
    if (!rec || rec.revokedAt !== null) return null;
    return rec;
  }
}
