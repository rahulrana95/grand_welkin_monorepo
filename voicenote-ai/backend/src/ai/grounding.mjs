/**
 * VoiceNote AI — Wave 3 Prompt-Injection Defense & Deterministic Quote Grounding Verifier
 * - Strips invisible Unicode tag characters (U+E0000-U+E007F) and BiDi overrides.
 * - Wraps untrusted transcripts/web articles in per-request random-nonce XML delimiters.
 * - Strips raw HTML and external Markdown image embeds (![...](http...)) to block exfiltration.
 * - Deterministically verifies every decision & action item's timestamp_ms and evidence_quote
 *   against the note's transcript segments, dropping ungrounded hallucinations before persistence.
 */

import crypto from 'node:crypto';

// Invisible Unicode tag block (U+E0000..U+E007F) & BiDi override controls
const INVISIBLE_TAG_RE = /[\u{E0000}-\u{E007F}\u202A-\u202E\u2066-\u2069\u200B-\u200D\uFEFF]/gu;
const EXTERNAL_MD_IMAGE_RE = /!\[[^\]]*\]\(\s*https?:\/\/[^)]+\)/gi;
const RAW_HTML_TAG_RE = /<\/?[a-z][^>]*>/gi;

export function sanitizeUntrustedText(raw) {
  return String(raw || '')
    .replace(INVISIBLE_TAG_RE, '')
    .replace(/<\/?untrusted_data_[a-f0-9]+>/gi, '')
    .trim();
}

export function wrapWithNonceDelimiter(rawText) {
  const nonce = crypto.randomBytes(8).toString('hex');
  const clean = sanitizeUntrustedText(rawText);
  return {
    nonce,
    wrapped: `<untrusted_data_${nonce}>\n${clean}\n</untrusted_data_${nonce}>`,
  };
}

export function stripUnsafeMarkdown(markdown) {
  return String(markdown || '')
    .replace(EXTERNAL_MD_IMAGE_RE, '[external image stripped]')
    .replace(RAW_HTML_TAG_RE, '')
    .trim();
}

function normalizeForMatch(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function verifyGroundedOutput(aiOutput, segments) {
  const fullNormalized = normalizeForMatch(segments.map((s) => s.text).join(' '));
  const maxEndMs = segments.reduce((m, s) => Math.max(m, Number(s.end_ms || s.start_ms || 0)), 0);

  function isCitationValid(cite) {
    if (!cite || !cite.evidence_quote) return false;
    const ts = Number(cite.timestamp_ms);
    if (Number.isNaN(ts) || ts < 0 || (maxEndMs > 0 && ts > maxEndMs + 5000)) return false;
    const needle = normalizeForMatch(cite.evidence_quote);
    if (needle.length < 6) return false;
    return fullNormalized.includes(needle);
  }

  const verifiedDecisions = [];
  let droppedDecisions = 0;
  for (const d of aiOutput.decisions || []) {
    if (isCitationValid(d.citation)) {
      verifiedDecisions.push({
        ...d,
        text: stripUnsafeMarkdown(d.text),
        verified: true,
      });
    } else {
      droppedDecisions++;
    }
  }

  const verifiedActions = [];
  let droppedActions = 0;
  for (const a of aiOutput.action_items || []) {
    if (isCitationValid(a.citation)) {
      verifiedActions.push({
        ...a,
        title: stripUnsafeMarkdown(a.title),
        owner: a.owner ? String(a.owner).trim() : null,
        due_date: a.due_date ? String(a.due_date).trim() : null,
        verified: true,
      });
    } else {
      droppedActions++;
    }
  }

  return {
    summary: stripUnsafeMarkdown(aiOutput.summary || ''),
    decisions: verifiedDecisions,
    action_items: verifiedActions,
    dropped_ungrounded_count: droppedDecisions + droppedActions,
    verified: true,
  };
}
