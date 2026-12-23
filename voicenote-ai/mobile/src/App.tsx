/**
 * VoiceNote AI — Complete Multi-Screen Mobile App
 * Exact Mantine + Tamagui Design Mocks (Light & Subtle Dark), 12 Locales + RTL,
 * Validated Auth + 3-Step Onboarding, Real .m4a Capture + Live dB Waveform + Watchdog,
 * Import Hub (SSRF-Safe), Note Detail (Audio + Summary/Transcript/Rewrite/Export/Share),
 * Cross-Library Ask My Notes, Dodo Payments PPP, MCP Server, and GDPR Controls.
 */

import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  SafeAreaView,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { TamaguiProvider } from 'tamagui';
import { Mic, Moon, ShieldCheck, Sun } from 'lucide-react-native';
import tamaguiConfig from '../tamagui.config';
import { VN_PALETTES, getLocaleMeta } from './theme/tokens';
import { type MainTab, useAppStore } from './store/useAppStore';
import { checkApiHealth } from './services/api';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './screens/AuthScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { RecordScreen } from './screens/RecordScreen';
import { ImportScreen } from './screens/ImportScreen';
import { NoteDetailScreen } from './screens/NoteDetailScreen';
import { AskScreen } from './screens/AskScreen';
import { SettingsProScreen } from './screens/SettingsProScreen';
import { BottomNav } from './components/BottomNav';

function AppShell() {
  const {
    hydrated,
    session,
    onboardingDone,
    theme,
    setTheme,
    locale,
    activeTab,
    setActiveTab,
    selectedNoteId,
    notes,
    apiOnline,
    setApiOnline,
    isRecording,
    toast,
    clearToast,
    hydrate,
  } = useAppStore();

  useEffect(() => {
    hydrate();
    checkApiHealth().then((r) => setApiOnline(r.ok));
  }, [hydrate, setApiOnline]);

  const palette = VN_PALETTES[theme];
  const localeMeta = getLocaleMeta(locale);
  const androidTopPad = Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : 0;

  function handleTabSelect(nextTab: MainTab) {
    if (isRecording && nextTab !== 'record') {
      Alert.alert(
        'Recording in Progress',
        'Stop & Save or Discard your active recording before switching tabs.',
        [{ text: 'Stay on Recorder', style: 'cancel' }]
      );
      return;
    }
    setActiveTab(nextTab);
  }

  if (!hydrated) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: palette.bg,
          paddingTop: androidTopPad,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color={palette.accent} />
        <Text style={{ color: palette.muted, fontSize: 13 }}>Loading VoiceNote AI...</Text>
      </SafeAreaView>
    );
  }

  const selectedNote = selectedNoteId ? notes.find((n) => n.id === selectedNoteId) || null : null;

  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme={theme}>
      <SafeAreaView style={{ flex: 1, backgroundColor: palette.bg, paddingTop: androidTopPad }}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />

        {/* Toast Banner */}
        {toast && (
          <Pressable
            onPress={clearToast}
            style={{
              marginHorizontal: 14,
              marginTop: 8,
              paddingHorizontal: 12,
              paddingVertical: 9,
              borderRadius: 10,
              backgroundColor:
                toast.kind === 'err'
                  ? palette.recordSoft
                  : toast.kind === 'warn'
                    ? palette.warnSoft
                    : palette.okSoft,
              borderWidth: 1,
              borderColor:
                toast.kind === 'err'
                  ? palette.record
                  : toast.kind === 'warn'
                    ? palette.warn
                    : palette.ok,
            }}
          >
            <Text
              style={{
                color:
                  toast.kind === 'err'
                    ? palette.record
                    : toast.kind === 'warn'
                      ? palette.warn
                      : palette.ok,
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              {toast.message}
            </Text>
          </Pressable>
        )}

        {!onboardingDone && !session ? (
          <OnboardingScreen palette={palette} />
        ) : !session ? (
          <AuthScreen palette={palette} />
        ) : (
          <View style={{ flex: 1 }}>
            {/* Top App Header */}
            <View
              style={{
                flexDirection: localeMeta.rtl ? 'row-reverse' : 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 16,
                paddingVertical: 11,
                backgroundColor: palette.surface,
                borderBottomWidth: 1,
                borderBottomColor: palette.border,
              }}
            >
              <View
                style={{
                  flexDirection: localeMeta.rtl ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  gap: 9,
                }}
              >
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    backgroundColor: palette.cta,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Mic size={15} color={palette.ctaFg} />
                </View>
                <View>
                  <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '700' }}>
                    VoiceNote AI
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <ShieldCheck size={11} color={palette.ok} />
                    <Text style={{ color: palette.muted, fontSize: 10 }}>
                      {localeMeta.strings.tagline} · {apiOnline ? 'API Live' : 'Offline-Safe'}
                    </Text>
                  </View>
                </View>
              </View>

              <Pressable
                accessibilityLabel="Switch Light or Dark Mode"
                onPress={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                style={{
                  padding: 8,
                  borderRadius: 10,
                  backgroundColor: palette.subtle,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                {theme === 'dark' ? (
                  <Sun size={15} color={palette.ink} />
                ) : (
                  <Moon size={15} color={palette.ink} />
                )}
              </Pressable>
            </View>

            {/* Active Screen */}
            <View style={{ flex: 1 }}>
              {selectedNote ? (
                <NoteDetailScreen note={selectedNote} palette={palette} />
              ) : activeTab === 'library' ? (
                <LibraryScreen palette={palette} locale={localeMeta} />
              ) : activeTab === 'import' ? (
                <ImportScreen palette={palette} locale={localeMeta} />
              ) : activeTab === 'record' ? (
                <RecordScreen palette={palette} locale={localeMeta} />
              ) : activeTab === 'ask' ? (
                <AskScreen palette={palette} locale={localeMeta} />
              ) : (
                <SettingsProScreen palette={palette} locale={localeMeta} />
              )}
            </View>

            {/* Persistent Bottom Navigation */}
            <BottomNav
              activeTab={activeTab}
              onSelect={handleTabSelect}
              palette={palette}
              locale={localeMeta}
            />
          </View>
        )}
      </SafeAreaView>
    </TamaguiProvider>
  );
}

export default function MobileApp() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
