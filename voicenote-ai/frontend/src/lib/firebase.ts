import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'sustained-catcher-m3x0l.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'sustained-catcher-m3x0l',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'sustained-catcher-m3x0l.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '258401284210',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:258401284210:web:6ed467f461fc184df652eb',
  firestoreDatabaseId: process.env.NEXT_PUBLIC_FIREBASE_DB_ID || 'voicenote-db',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const SLIDING_SESSION_DAYS = 40;
export const SLIDING_SESSION_MS = SLIDING_SESSION_DAYS * 24 * 60 * 60 * 1000;
const SESSION_META_KEY = 'vn_sliding_session_v1';

export interface SlidingSessionMeta {
  email: string;
  uid?: string | null;
  refreshToken?: string | null;
  lastActiveAt: number;
  expiresAt: number;
}

export function touchSlidingSession(partial: {
  email: string;
  uid?: string | null;
  refreshToken?: string | null;
}): SlidingSessionMeta {
  const now = Date.now();
  const meta: SlidingSessionMeta = {
    email: partial.email,
    uid: partial.uid ?? null,
    refreshToken: partial.refreshToken ?? null,
    lastActiveAt: now,
    expiresAt: now + SLIDING_SESSION_MS,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
    } catch {
      // Ignore storage errors in private browsing
    }
  }
  return meta;
}

export function readSlidingSession(): { valid: boolean; expired: boolean; meta: SlidingSessionMeta | null } {
  if (typeof window === 'undefined') return { valid: false, expired: false, meta: null };
  try {
    const raw = window.localStorage.getItem(SESSION_META_KEY);
    if (!raw) return { valid: false, expired: false, meta: null };
    const meta = JSON.parse(raw) as SlidingSessionMeta;
    if (!meta.expiresAt || Date.now() > meta.expiresAt) {
      window.localStorage.removeItem(SESSION_META_KEY);
      return { valid: false, expired: true, meta: null };
    }
    return { valid: true, expired: false, meta };
  } catch {
    return { valid: false, expired: false, meta: null };
  }
}

export function clearSlidingSession(): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SESSION_META_KEY);
    } catch {
      // ignore
    }
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo: u?.providerData?.map((p) => ({ providerId: p.providerId, email: p.email })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithFirebaseGoogle(): Promise<User | null> {
  if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
    const standaloneUrl = new URL(window.location.href);
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return null;
  }
  await setPersistence(auth, browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  clearSlidingSession();
  await fbSignOut(auth);
}

export async function ensureFirestoreUserProfile(user: User): Promise<{ isFirstTime: boolean }> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const now = new Date().toISOString();
      await setDoc(ref, {
        uid: user.uid,
        email: user.email || 'user@example.com',
        displayName: (user.displayName || 'VoiceNote User').slice(0, 120),
        onboardingCompleted: false,
        locale: 'en',
        createdAt: now,
      });
      await setDoc(doc(db, 'users', user.uid, 'notes', 'starter-q4-sync'), {
        id: 'starter-q4-sync',
        ownerId: user.uid,
        title: 'Q4 Product & Pricing Sync',
        sourceType: 'record',
        language: 'hinglish',
        durationSeconds: 2538,
        scratchpad: 'Cap AI + STT COGS below 30% on Pro plan',
        createdAt: now,
      });
      return { isFirstTime: true };
    }
    const data = snap.data();
    return { isFirstTime: !data.onboardingCompleted };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function completeFirestoreOnboarding(
  uid: string,
  useCase: string,
  locale: 'en' | 'hi' | 'ar'
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      onboardingCompleted: true,
      useCase,
      locale,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export function subscribeFirestoreNotes(
  uid: string,
  onNotes: (notes: Array<{ id: string; title: string; language: string; durationSeconds: number; sourceType: string }>) => void
): Unsubscribe {
  const path = `users/${uid}/notes`;
  return onSnapshot(
    collection(db, 'users', uid, 'notes'),
    (snap) => {
      const list = snap.docs.map((d) => {
        const v = d.data();
        return {
          id: String(v.id || d.id),
          title: String(v.title || 'Untitled Note'),
          language: String(v.language || 'en'),
          durationSeconds: Number(v.durationSeconds || 0),
          sourceType: String(v.sourceType || 'record'),
        };
      });
      onNotes(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}
