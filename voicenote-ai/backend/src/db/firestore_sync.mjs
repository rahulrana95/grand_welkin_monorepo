/**
 * VoiceNote AI — Zero-Dependency Firestore REST Persistence Adapter
 * Persists user notes & Pro entitlements to Firestore Enterprise DB (voicenote-db)
 * using the Cloud Run Metadata Server access token automatically on GCP.
 */

const PROJECT_ID = process.env.FIRESTORE_PROJECT_ID || '';
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'voicenote-db';

let cachedToken = { value: '', expiresAt: 0 };

async function getAccessToken() {
  if (!PROJECT_ID) return null;
  if (cachedToken.value && Date.now() < cachedToken.expiresAt - 30_000) {
    return cachedToken.value;
  }
  try {
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(2500) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    cachedToken = {
      value: data.access_token || '',
      expiresAt: Date.now() + (Number(data.expires_in) || 300) * 1000,
    };
    return cachedToken.value || null;
  } catch {
    return null;
  }
}

function docUrl(collectionPath, docId) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(PROJECT_ID)}/databases/${encodeURIComponent(DATABASE_ID)}/documents/${collectionPath}/${encodeURIComponent(docId)}`;
}

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) return { arrayValue: { values: val.map(toFirestoreValue) } };
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(v) {
  if (!v || 'nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return v.stringValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFirestoreValue);
  if ('mapValue' in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(val);
    }
    return out;
  }
  return null;
}

export async function persistNoteToFirestore(userId, note) {
  const token = await getAccessToken();
  if (!token || !userId || !note?.id) return false;
  try {
    const fields = {};
    for (const [k, v] of Object.entries(note)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    const res = await fetch(docUrl(`users/${encodeURIComponent(userId)}/notes`, note.id), {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ fields }),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function loadNotesFromFirestore(userId) {
  const token = await getAccessToken();
  if (!token || !userId) return [];
  try {
    const listUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(PROJECT_ID)}/databases/${encodeURIComponent(DATABASE_ID)}/documents/users/${encodeURIComponent(userId)}/notes?pageSize=50`;
    const res = await fetch(listUrl, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.documents || []).map((doc) => {
      const obj = {};
      for (const [k, v] of Object.entries(doc.fields || {})) {
        obj[k] = fromFirestoreValue(v);
      }
      return obj;
    });
  } catch {
    return [];
  }
}

export async function persistEntitlementToFirestore(userId, entitlement) {
  const token = await getAccessToken();
  if (!token || !userId) return false;
  try {
    const fields = {};
    for (const [k, v] of Object.entries(entitlement)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    const res = await fetch(docUrl('entitlements', userId), {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ fields }),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function isFirestoreSyncEnabled() {
  return Boolean(PROJECT_ID);
}
