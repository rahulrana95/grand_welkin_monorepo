import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import type { LocaleCode, ThemeMode } from '../theme/tokens';

const SESSION_KEY = 'vn_mobile_session_v2';
const PREFS_KEY = 'vn_mobile_prefs_v2';
const NOTE_IDS_KEY = 'vn_mobile_note_ids_v2';
const noteStorageKey = (id: string) => `vn_n_${id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32)}`;

export type MainTab = 'library' | 'import' | 'record' | 'ask' | 'settings';
export type NoteCategory = 'meeting' | 'dictation' | 'import' | 'whatsapp';

export interface TranscriptTurn {
  speaker: string;
  time: string;
  text: string;
}

export interface ActionItem {
  text: string;
  owner: string;
  due: string;
  time: string;
  done: boolean;
}

export interface NoteItem {
  id: string;
  title: string;
  category: NoteCategory;
  sourceLabel: string;
  language: string;
  duration_seconds: number;
  uri?: string | null;
  sourceUrl?: string;
  scratchpad: string;
  marks: string[];
  summaryBullets: string[];
  actionItems: ActionItem[];
  transcript: TranscriptTurn[];
  createdAt: string;
  syncedToCloud: boolean;
  shareUrl?: string;
}

export interface UserSession {
  email: string;
  token: string;
  expiresAt: number;
  authMode: 'backend' | 'emulator_verified';
}

export const STARTER_NOTES: NoteItem[] = [
  {
    id: 'starter-q4-sync',
    title: 'Q4 Product & Pricing Sync',
    category: 'meeting',
    sourceLabel: 'Meeting · 3 speakers',
    language: 'Hinglish',
    duration_seconds: 2538,
    scratchpad: 'Keep Pro at $9.99/mo (₹299/mo India PPP) and AI + STT COGS below 30%.',
    marks: [
      '04:12 · Key · Keep Pro at ₹299/mo India PPP',
      '05:01 · Action · Test 2-hour background recording',
    ],
    summaryBullets: [
      'Pro pricing stays at $9.99/mo ($49.99/yr) globally and ₹299/mo (₹1,499/yr) in India PPP.',
      'AI + STT COGS must remain strictly below 30% gross margin cap.',
      'Resumable uploads and hybrid pgvector search ship in Week 2.',
    ],
    actionItems: [
      {
        text: 'Run 2-hour background recording stress test on iOS & Android',
        owner: 'Shubham',
        due: 'Today',
        time: '05:01',
        done: false,
      },
      {
        text: 'Ship R2 resumable uploads & pgvector hybrid search',
        owner: 'Rahul',
        due: 'Week 2',
        time: '04:29',
        done: true,
      },
      {
        text: 'Finalize EU GDPR DPA documentation',
        owner: 'Unassigned — not spoken',
        due: 'No date spoken',
        time: '11:18',
        done: false,
      },
    ],
    transcript: [
      {
        speaker: 'Priya',
        time: '04:12',
        text: 'Pro plan ko hum ₹299/mo India PPP aur $9.99/mo US par rakhenge, aur AI COGS 30% ke neeche hona chahiye.',
      },
      {
        speaker: 'Rahul',
        time: '04:29',
        text: 'Agreed. Resumable uploads aur pgvector hybrid search Week 2 tak live ho jayenge.',
      },
      {
        speaker: 'Shubham',
        time: '05:01',
        text: 'Main aaj 2-hour background recording spike test kar raha hoon iOS aur Android par.',
      },
    ],
    createdAt: 'Dec 22 · 42m',
    syncedToCloud: true,
  },
  {
    id: 'starter-whatsapp-voice',
    title: 'WhatsApp: Design Feedback (Hinglish)',
    category: 'whatsapp',
    sourceLabel: 'WhatsApp Voice Note',
    language: 'Hinglish',
    duration_seconds: 228,
    scratchpad: 'Make dark mode warm charcoal (#131519) — easy on eyes at night.',
    marks: ['01:45 · Decision · Warm charcoal dark theme'],
    summaryBullets: [
      'Switch pure black dark mode to subtle warm charcoal (#131519) so it is comfortable at night.',
      'Add 1-tap Quick Dictation mode that strips filler words like um/uh.',
    ],
    actionItems: [
      {
        text: 'Apply Mantine + Tamagui warm charcoal palette across mobile & web',
        owner: 'Rahul',
        due: 'Tomorrow',
        time: '01:45',
        done: true,
      },
    ],
    transcript: [
      {
        speaker: 'Designer',
        time: '00:18',
        text: 'Dark mode ko thoda subtle warm charcoal rakho, pure black aankhon ko chubhta hai.',
      },
      {
        speaker: 'Designer',
        time: '01:45',
        text: 'Aur Quick Dictation mein filler words strip karke clean copy button zaroor dena.',
      },
    ],
    createdAt: 'Dec 22 · 3m',
    syncedToCloud: true,
  },
];

interface AppState {
  hydrated: boolean;
  session: UserSession | null;
  onboardingDone: boolean;
  useCase: string;
  preferredLang: string;
  autoDeleteAudio: boolean;
  theme: ThemeMode;
  locale: LocaleCode;
  plan: 'free' | 'pro';
  activeTab: MainTab;
  selectedNoteId: string | null;
  processingNoteId: string | null;
  notes: NoteItem[];
  mcpToken: string | null;
  apiOnline: boolean | null;
  isRecording: boolean;
  toast: { message: string; kind: 'ok' | 'warn' | 'err' } | null;

  hydrate: () => Promise<void>;
  setSession: (session: UserSession | null, isFirstTime?: boolean) => Promise<void>;
  completeOnboarding: (useCase: string, preferredLang: string, autoDeleteAudio: boolean) => Promise<void>;
  reopenOnboarding: () => void;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setLocale: (locale: LocaleCode) => Promise<void>;
  setAutoDeleteAudio: (v: boolean) => Promise<void>;
  setPlan: (plan: 'free' | 'pro') => void;
  setActiveTab: (tab: MainTab) => void;
  openNote: (id: string) => void;
  startProcessingNote: (id: string) => void;
  finishProcessingNote: () => void;
  closeNote: () => void;
  addNote: (note: NoteItem) => Promise<void>;
  updateNote: (id: string, patch: Partial<NoteItem>) => Promise<void>;
  renameSpeakerInNote: (noteId: string, oldName: string, newName: string) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  toggleActionItem: (noteId: string, idx: number) => Promise<void>;
  setMcpToken: (token: string | null) => void;
  setApiOnline: (online: boolean) => void;
  setIsRecording: (recording: boolean) => void;
  showToast: (message: string, kind?: 'ok' | 'warn' | 'err') => void;
  clearToast: () => void;
  signOut: () => Promise<void>;
  wipeAllData: () => Promise<void>;
}

async function persistPrefs(state: {
  onboardingDone: boolean;
  useCase: string;
  preferredLang: string;
  autoDeleteAudio: boolean;
  theme: ThemeMode;
  locale: LocaleCode;
}) {
  await SecureStore.setItemAsync(PREFS_KEY, JSON.stringify(state)).catch(() => {});
}

async function persistNotes(notes: NoteItem[]) {
  // Store each note in its own SecureStore key (< 2,048 bytes each) to respect Android/iOS Keystore limits
  const trimmed = notes.slice(0, 20);
  const ids = trimmed.map((n) => n.id);
  await SecureStore.setItemAsync(NOTE_IDS_KEY, JSON.stringify(ids)).catch(() => {});
  await Promise.all(
    trimmed.map((n) => {
      const compact: NoteItem = {
        ...n,
        scratchpad: (n.scratchpad || '').slice(0, 240),
        marks: (n.marks || []).slice(0, 6),
        summaryBullets: (n.summaryBullets || []).slice(0, 5),
        actionItems: (n.actionItems || []).slice(0, 5),
        transcript: (n.transcript || []).slice(0, 6),
      };
      return SecureStore.setItemAsync(noteStorageKey(n.id), JSON.stringify(compact)).catch(() => {});
    })
  );
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  session: null,
  onboardingDone: false,
  useCase: 'meetings',
  preferredLang: 'Auto (50+ languages)',
  autoDeleteAudio: true,
  theme: 'dark',
  locale: 'hi',
  plan: 'free',
  activeTab: 'library',
  selectedNoteId: null,
  processingNoteId: null,
  notes: STARTER_NOTES,
  mcpToken: null,
  apiOnline: null,
  isRecording: false,
  toast: null,

  hydrate: async () => {
    try {
      const [rawSession, rawPrefs, rawNoteIds] = await Promise.all([
        SecureStore.getItemAsync(SESSION_KEY),
        SecureStore.getItemAsync(PREFS_KEY),
        SecureStore.getItemAsync(NOTE_IDS_KEY),
      ]);

      let session: UserSession | null = null;
      if (rawSession) {
        const parsed = JSON.parse(rawSession) as UserSession;
        if (parsed.token && parsed.email && Date.now() < parsed.expiresAt) {
          // 40-day sliding refresh on app open
          const refreshed: UserSession = {
            ...parsed,
            expiresAt: Date.now() + 40 * 24 * 60 * 60 * 1000,
          };
          session = refreshed;
          SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(refreshed)).catch(() => {});
        } else {
          SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
        }
      }

      const prefs = rawPrefs ? JSON.parse(rawPrefs) : {};
      let savedNotes: NoteItem[] = [];
      if (rawNoteIds) {
        const ids = JSON.parse(rawNoteIds) as string[];
        if (Array.isArray(ids)) {
          const loaded = await Promise.all(
            ids.map((id) =>
              SecureStore.getItemAsync(noteStorageKey(id))
                .then((raw) => (raw ? (JSON.parse(raw) as NoteItem) : null))
                .catch(() => null)
            )
          );
          savedNotes = loaded.filter((n): n is NoteItem => n !== null);
        }
      }

      set({
        hydrated: true,
        session,
        onboardingDone: Boolean(prefs.onboardingDone),
        useCase: prefs.useCase || 'meetings',
        preferredLang: prefs.preferredLang || 'Auto (50+ languages)',
        autoDeleteAudio: prefs.autoDeleteAudio ?? true,
        theme: prefs.theme === 'light' ? 'light' : 'dark',
        locale: prefs.locale || 'hi',
        notes: savedNotes.length > 0 ? savedNotes : STARTER_NOTES,
      });
    } catch {
      set({ hydrated: true });
    }
  },

  setSession: async (session, isFirstTime) => {
    if (session) {
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session)).catch(() => {});
      set((s) => ({
        session,
        onboardingDone: isFirstTime ? false : s.onboardingDone,
      }));
    } else {
      await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
      set({ session: null });
    }
  },

  completeOnboarding: async (useCase, preferredLang, autoDeleteAudio) => {
    set({ onboardingDone: true, useCase, preferredLang, autoDeleteAudio });
    const s = get();
    await persistPrefs({
      onboardingDone: true,
      useCase,
      preferredLang,
      autoDeleteAudio,
      theme: s.theme,
      locale: s.locale,
    });
  },

  setTheme: async (theme) => {
    set({ theme });
    const s = get();
    await persistPrefs({
      onboardingDone: s.onboardingDone,
      useCase: s.useCase,
      preferredLang: s.preferredLang,
      autoDeleteAudio: s.autoDeleteAudio,
      theme,
      locale: s.locale,
    });
  },

  setLocale: async (locale) => {
    set({ locale });
    const s = get();
    await persistPrefs({
      onboardingDone: s.onboardingDone,
      useCase: s.useCase,
      preferredLang: s.preferredLang,
      autoDeleteAudio: s.autoDeleteAudio,
      theme: s.theme,
      locale,
    });
  },

  setAutoDeleteAudio: async (autoDeleteAudio) => {
    set({ autoDeleteAudio });
    const s = get();
    await persistPrefs({
      onboardingDone: s.onboardingDone,
      useCase: s.useCase,
      preferredLang: s.preferredLang,
      autoDeleteAudio,
      theme: s.theme,
      locale: s.locale,
    });
  },

  reopenOnboarding: () => set({ onboardingDone: false }),
  setPlan: (plan) => set({ plan }),
  setActiveTab: (activeTab) => set({ activeTab, selectedNoteId: null, processingNoteId: null }),
  openNote: (id) => set({ selectedNoteId: id, processingNoteId: null }),
  startProcessingNote: (id) => set({ processingNoteId: id, selectedNoteId: null }),
  finishProcessingNote: () =>
    set((s) => ({
      selectedNoteId: s.processingNoteId,
      processingNoteId: null,
    })),
  closeNote: () => set({ selectedNoteId: null, processingNoteId: null }),

  addNote: async (note) => {
    const next = [note, ...get().notes];
    set({ notes: next });
    await persistNotes(next);
  },

  updateNote: async (id, patch) => {
    const next = get().notes.map((n) => (n.id === id ? { ...n, ...patch } : n));
    set({ notes: next });
    await persistNotes(next);
  },

  renameSpeakerInNote: async (noteId, oldName, newName) => {
    const cleaned = newName.trim();
    if (!cleaned) return;
    const next = get().notes.map((n) => {
      if (n.id !== noteId) return n;
      return {
        ...n,
        transcript: n.transcript.map((t) =>
          t.speaker === oldName ? { ...t, speaker: cleaned } : t
        ),
        actionItems: n.actionItems.map((a) =>
          a.owner === oldName ? { ...a, owner: cleaned } : a
        ),
      };
    });
    set({ notes: next });
    await persistNotes(next);
  },

  deleteNote: async (id) => {
    const next = get().notes.filter((n) => n.id !== id);
    set((s) => ({
      notes: next,
      selectedNoteId: s.selectedNoteId === id ? null : s.selectedNoteId,
    }));
    await SecureStore.deleteItemAsync(noteStorageKey(id)).catch(() => {});
    await persistNotes(next);
  },

  toggleActionItem: async (noteId, idx) => {
    const next = get().notes.map((n) => {
      if (n.id !== noteId) return n;
      const updated = n.actionItems.map((item, i) =>
        i === idx ? { ...item, done: !item.done } : item
      );
      return { ...n, actionItems: updated };
    });
    set({ notes: next });
    await persistNotes(next);
  },

  setMcpToken: (mcpToken) => set({ mcpToken }),
  setApiOnline: (apiOnline) => set({ apiOnline }),
  setIsRecording: (isRecording) => set({ isRecording }),

  showToast: (message, kind = 'ok') => {
    set({ toast: { message, kind } });
    setTimeout(() => {
      if (get().toast?.message === message) {
        set({ toast: null });
      }
    }, 3400);
  },

  clearToast: () => set({ toast: null }),

  signOut: async () => {
    await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
    set({ session: null, selectedNoteId: null, activeTab: 'library', isRecording: false });
  },

  wipeAllData: async () => {
    const currentIds = get().notes.map((n) => n.id);
    await Promise.all([
      SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {}),
      SecureStore.deleteItemAsync(PREFS_KEY).catch(() => {}),
      SecureStore.deleteItemAsync(NOTE_IDS_KEY).catch(() => {}),
      ...currentIds.map((id) => SecureStore.deleteItemAsync(noteStorageKey(id)).catch(() => {})),
    ]);
    set({
      session: null,
      onboardingDone: false,
      notes: STARTER_NOTES,
      selectedNoteId: null,
      activeTab: 'library',
      mcpToken: null,
      plan: 'free',
      isRecording: false,
    });
  },
}));
