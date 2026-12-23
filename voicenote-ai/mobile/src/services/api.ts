import type { ImportKind } from '../utils/validation';

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  'https://voicenote-api-258401284210.asia-southeast1.run.app';

export const WEB_URL =
  process.env.EXPO_PUBLIC_WEB_URL ||
  'https://voicenote-web-258401284210.asia-southeast1.run.app';

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

async function requestJson<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null; timeoutMs?: number } = {}
): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 10000);
  try {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
    };
    if (options.token && options.token !== 'emulator-verified-session') {
      headers.authorization = `Bearer ${options.token}`;
    }
    const res = await fetch(`${API_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: unknown = undefined;
    try {
      parsed = text ? JSON.parse(text) : undefined;
    } catch {
      parsed = { raw: text };
    }
    if (!res.ok) {
      const msg =
        (parsed as { error?: string; message?: string })?.error ||
        (parsed as { message?: string })?.message ||
        `HTTP ${res.status}`;
      return { ok: false, status: res.status, error: msg };
    }
    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out (10s). Check your connection.'
        : err instanceof Error
          ? err.message
          : 'Network error';
    return { ok: false, status: 0, error: message };
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkApiHealth() {
  return requestJson<{ status: string; service?: string }>('/health', { timeoutMs: 5000 });
}

export async function requestMagicLink(email: string) {
  return requestJson<{ sent: boolean; expires_in: number; dev_token?: string }>(
    '/v1/auth/magic/request',
    { method: 'POST', body: { email } }
  );
}

export async function confirmMagicLink(token: string) {
  return requestJson<{
    user: { id: string; email: string };
    is_first_time: boolean;
    access_token: string;
    refresh_token: string;
    session_expires_at: string;
    sliding_ttl_days: number;
  }>('/v1/auth/magic/confirm', { method: 'POST', body: { token } });
}

export async function exchangeOAuthToken(firebaseIdToken: string) {
  return requestJson<{
    user: { id: string; email: string };
    is_first_time: boolean;
    access_token: string;
    session_expires_at?: string;
  }>('/v1/auth/oauth/google', { method: 'POST', body: { firebase_id_token: firebaseIdToken } });
}

export async function completeOnboardingRemote(
  token: string | null,
  payload: { use_case: string; language: string; auto_delete_audio: boolean }
) {
  return requestJson<{ completed: boolean }>('/v1/auth/onboarding/complete', {
    method: 'POST',
    token,
    body: payload,
  });
}

export async function pullDeltaNotesRemote(token: string | null) {
  return requestJson<{ notes: Array<Record<string, unknown>> }>(
    '/voicenote.v1.SyncService/PullDelta',
    { method: 'POST', token, body: { since_cursor: '0' } }
  );
}

export async function initUploadRemote(
  token: string | null,
  payload: { filename: string; content_type: string; duration_seconds: number; language: string }
) {
  return requestJson<{ upload_id: string; upload_url: string; note_id: string }>(
    '/voicenote.v1.UploadService/InitUpload',
    { method: 'POST', token, body: payload }
  );
}

export async function uploadAudioBytesRemote(
  uploadUrl: string,
  localUri: string,
  token: string | null
): Promise<boolean> {
  try {
    const fileRes = await fetch(localUri);
    const blob = await fileRes.blob();
    const headers: Record<string, string> = { 'content-type': 'audio/mp4' };
    if (token && token !== 'emulator-verified-session') {
      headers.authorization = `Bearer ${token}`;
    }
    const target = uploadUrl.startsWith('http') ? uploadUrl : `${API_URL}${uploadUrl}`;
    const putRes = await fetch(target, { method: 'PUT', headers, body: blob });
    return putRes.ok;
  } catch {
    return false;
  }
}

export interface CloudTranscriptSegment {
  speaker_label: string;
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface CloudAiSummary {
  summary?: string;
  decisions?: Array<{ text: string; evidence_quote?: string }>;
  action_items?: Array<{ title: string; owner?: string | null; due_date?: string | null }>;
}

export async function completeUploadRemote(
  token: string | null,
  payload: { upload_id: string; title: string; mime_type?: string; scratchpad?: string; marks?: string[] }
) {
  return requestJson<{
    note: Record<string, unknown>;
    transcript_segments?: CloudTranscriptSegment[];
    ai_summary?: CloudAiSummary | null;
  }>('/voicenote.v1.UploadService/CompleteUpload', { method: 'POST', token, body: payload });
}

export async function importUrlRemote(
  token: string | null,
  payload: { url: string; source_type: ImportKind }
) {
  return requestJson<{
    note_id?: string;
    title?: string;
    status?: string;
    transcript_segments?: CloudTranscriptSegment[];
    ai_summary?: CloudAiSummary | null;
  }>('/v1/import/url', {
    method: 'POST',
    token,
    body: payload,
  });
}

export async function askNotesRemote(token: string | null, query: string) {
  return requestJson<{
    answer?: string;
    citations?: Array<{ note_id: string; title?: string; timestamp: string; quote: string }>;
  }>('/voicenote.v1.AiService/AskNotes', {
    method: 'POST',
    token,
    body: { query },
  });
}

export async function createShareLinkRemote(token: string | null, noteId: string) {
  return requestJson<{ share_url?: string; token?: string }>('/v1/shares', {
    method: 'POST',
    token,
    body: { note_id: noteId, access: 'view_only' },
  });
}

export async function createDodoCheckoutRemote(
  token: string | null,
  payload: { plan: 'monthly' | 'yearly'; region: string }
) {
  return requestJson<{ checkout_url?: string; session_id?: string; provider?: string }>(
    '/v1/billing/checkout',
    { method: 'POST', token, body: payload }
  );
}

export async function createMcpTokenRemote(token: string | null, folder: string) {
  return requestJson<{ mcp_token?: string; scope?: string; folder?: string }>('/v1/mcp/tokens', {
    method: 'POST',
    token,
    body: { folder, read_only: true },
  });
}

export async function exportGdprDataRemote(token: string | null) {
  return requestJson<Record<string, unknown>>('/v1/privacy/export', {
    method: 'GET',
    token,
  });
}

export async function deleteAccountRemote(token: string | null) {
  return requestJson<{ deleted: boolean }>('/v1/privacy/delete-account', {
    method: 'POST',
    token,
    body: { confirm: true },
  });
}
