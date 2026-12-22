import { create } from 'zustand';

export type LocaleCode = 'en' | 'hi' | 'ar';
export type ViewMode = 'web' | 'mobile';

interface AppStore {
  locale: LocaleCode;
  view: ViewMode;
  token: string | null;
  userEmail: string | null;
  needsOnboarding: boolean;
  activeNoteId: string | null;
  recording: boolean;
  recSeconds: number;
  scratchpad: string;
  liveMarks: string[];
  watchdogSilent: boolean;
  setLocale: (loc: LocaleCode) => void;
  setView: (view: ViewMode) => void;
  setSession: (token: string, email: string, isFirstTime: boolean) => void;
  clearAuth: () => void;
  finishOnboarding: () => void;
  setActiveNoteId: (id: string) => void;
  toggleRecording: () => void;
  tickRecording: () => void;
  setScratchpad: (text: string) => void;
  addMark: (kind: string) => void;
  toggleWatchdog: () => void;
}

export const useAppStore = create<AppStore>((set) => ({
  locale: 'en',
  view: 'web',
  token: null,
  userEmail: null,
  needsOnboarding: false,
  activeNoteId: null,
  recording: false,
  recSeconds: 42 * 60 + 18,
  scratchpad: 'Cap AI + STT COGS below 30% on Pro plan',
  liveMarks: ['12:04 · Key · Keep AI + STT COGS below 30%'],
  watchdogSilent: false,
  setLocale: (locale) => set({ locale }),
  setView: (view) => set({ view }),
  setSession: (token, userEmail, isFirstTime) =>
    set({ token, userEmail, needsOnboarding: isFirstTime }),
  clearAuth: () => set({ token: null, userEmail: null, needsOnboarding: false, activeNoteId: null }),
  finishOnboarding: () => set({ needsOnboarding: false }),
  setActiveNoteId: (activeNoteId) => set({ activeNoteId }),
  toggleRecording: () => set((s) => ({ recording: !s.recording })),
  tickRecording: () => set((s) => ({ recSeconds: s.recSeconds + 1 })),
  setScratchpad: (scratchpad) => set({ scratchpad }),
  addMark: (kind) =>
    set((s) => {
      const m = Math.floor(s.recSeconds / 60);
      const sec = s.recSeconds % 60;
      const stamp = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
      return { liveMarks: [`${stamp} · ${kind} · Marked live`, ...s.liveMarks] };
    }),
  toggleWatchdog: () => set((s) => ({ watchdogSilent: !s.watchdogSilent })),
}));
