/**
 * VoiceNote AI — Pixel-Faithful Multi-Screen Mobile App
 * Matches every screen of our approved Mantine + Tamagui design mocks:
 * 1.1 Bot-Free Onboarding -> Auth -> 1.2 Home + Quick Dictate -> 1.3 Live Capture + Watchdog ->
 * 2.1 Blended Summary / 2.2 Transcript / 2.3 Bottom Sheets -> 3.1 Ask My Notes ->
 * 4.2 Unified Import -> 6.1 PPP Paywall / 6.2 Privacy & Native.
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
import { ProcessingScreen } from './screens/ProcessingScreen';
import { AskScreen } from './screens/AskScreen';
import { SettingsProScreen } from './screens/SettingsProScreen';
import { BottomNav } from './components/BottomNav';

function AppShell() {
  const {
    hydrated,
    session,
    onboardingDone,
    theme,
    locale,
    activeTab,
    setActiveTab,
    selectedNoteId,
    processingNoteId,
    finishProcessingNote,
    notes,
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
        'Finish or discard your active recording before switching tabs.',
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
          backgroundColor: palette.surface,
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

  const processingNote = processingNoteId
    ? notes.find((n) => n.id === processingNoteId) || null
    : null;
  const selectedNote = selectedNoteId ? notes.find((n) => n.id === selectedNoteId) || null : null;

  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme={theme}>
      <SafeAreaView style={{ flex: 1, backgroundColor: palette.surface, paddingTop: androidTopPad }}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />

        {/* Subtle Floating Toast */}
        {toast && (
          <Pressable
            onPress={clearToast}
            style={{
              marginHorizontal: 16,
              marginTop: 6,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 10,
              backgroundColor:
                toast.kind === 'err'
                  ? palette.recordSoft
                  : toast.kind === 'warn'
                    ? palette.warnSoft
                    : palette.okSoft,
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
                fontWeight: '600',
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
            <View style={{ flex: 1 }}>
              {processingNote ? (
                <ProcessingScreen
                  note={processingNote}
                  palette={palette}
                  onComplete={finishProcessingNote}
                />
              ) : selectedNote ? (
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

            {!selectedNote && !processingNote && (
              <BottomNav
                activeTab={activeTab}
                onSelect={handleTabSelect}
                palette={palette}
                locale={localeMeta}
              />
            )}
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
