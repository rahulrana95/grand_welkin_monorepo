/**
 * VoiceNote AI — Real SSRF-Safe Web Article & YouTube Content Fetcher
 * Fetches public URLs after validateImportUrl() passes, caps download at 256 KB,
 * extracts readable title + clean plain text for Gemini 2.5 Flash summarization.
 */

const MAX_BYTES = 256 * 1024;

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

export function extractReadableText(html) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : '';
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    title: title.slice(0, 120),
    text: decodeEntities(cleaned).slice(0, 12000),
  };
}

export async function fetchPublicImportContent(normalizedUrl, mode = 'web_article') {
  try {
    if (mode === 'youtube') {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(normalizedUrl)}&format=json`;
      const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const meta = await res.json();
        return {
          title: String(meta.title || 'YouTube Video').slice(0, 120),
          author: String(meta.author_name || 'YouTube Creator'),
          text: `YouTube video "${meta.title || ''}" by ${meta.author_name || 'creator'} (${normalizedUrl}).`,
          fetched: true,
        };
      }
    }

    const res = await fetch(normalizedUrl, {
      headers: { 'user-agent': 'VoiceNoteAI-Fetcher/1.0 (+https://voicenote.ai)' },
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return { title: '', text: '', fetched: false };
    }
    const reader = res.body?.getReader?.();
    let total = 0;
    const chunks = [];
    if (reader) {
      while (total < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        chunks.push(Buffer.from(value));
      }
    } else {
      chunks.push(Buffer.from((await res.text()).slice(0, MAX_BYTES)));
    }
    const html = Buffer.concat(chunks).toString('utf8');
    const extracted = extractReadableText(html);
    return {
      title: extracted.title,
      text: extracted.text,
      fetched: extracted.text.length > 40,
    };
  } catch {
    return { title: '', text: '', fetched: false };
  }
}
