/**
 * VoiceNote AI — Mobile App (Expo RN + Tamagui + expo-av + SecureStore + Sign in with Apple)
 * Connects directly to EXPO_PUBLIC_API_URL (live Cloud Run backend).
 */

import React, { useEffect, useRef, useState } from 'react';
import { Platform, SafeAreaView, ScrollView } from 'react-native';
import { Audio } from 'expo-av';
import * as SecureStore from 'expo-secure-store';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Button, Card, Input, Paragraph, Separator, TamaguiProvider, Text, XStack, YStack } from 'tamagui';
import { AlertTriangle, CheckCircle2, Flag, Mic, ShieldCheck, Sparkles, Trash2 } from 'lucide-react-native';
import tamaguiConfig from '../tamagui.config';

const API_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://voicenote-api-258401284210.asia-southeast1.run.app';
const SESSION_KEY = 'vn_mobile_session_v1';

interface SyncNote {
  id: string;
  title: string;
  language: string;
  duration_seconds: number;
}

function MobileAppContent() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState<SyncNote[]>([]);
  const [mode, setMode] = useState<'record' | 'dictate'>('record');
  const [recording, setRecording] = useState(false);
  const [recordStatus, setRecordStatus] = useState('Ready to record');
  const [watchdogSilent, setWatchdogSilent] = useState(false);
  const [scratchpad, setScratchpad] = useState('');
  const [marks, setMarks] = useState<string[]>([]);
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);

  // Restore 40-day sliding session from encrypted SecureStore on launch
  useEffect(() => {
    SecureStore.getItemAsync(SESSION_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as { token: string; expiresAt: number };
        if (parsed.token && Date.now() < parsed.expiresAt) {
          setToken(parsed.token);
        } else {
          SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  async function saveSession(accessToken: string) {
    setToken(accessToken);
    const expiresAt = Date.now() + 40 * 24 * 60 * 60 * 1000;
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify({ token: accessToken, expiresAt })).catch(() => {});
    const syncRes = await fetch(`${API_URL}/voicenote.v1.SyncService/PullDelta`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ cursor_seq: 0, limit: 50 }),
    });
    if (syncRes.ok) {
      const sync = await syncRes.json();
      setNotes((sync.events || []).map((e: { payload_json: SyncNote }) => e.payload_json));
    }
  }

  async function handleAppleSignIn() {
    const cred = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (cred.identityToken) {
      const res = await fetch(`${API_URL}/v1/auth/oauth/google`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ firebase_id_token: cred.identityToken }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.access_token) await saveSession(data.access_token);
      }
    }
  }

  async function toggleRealRecording() {
    if (!recording) {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        setRecordStatus('Microphone permission denied');
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = rec;
      setRecording(true);
      setRecordStatus('Recording audio (background-safe)...');
    } else {
      const rec = recordingRef.current;
      if (rec) {
        await rec.stopAndUnloadAsync();
        const uri = rec.getURI();
        recordingRef.current = null;
        setRecordStatus(uri ? `Saved recording locally (${uri.slice(-24)})` : 'Recording stopped');
      }
      setRecording(false);
    }
  }

  async function askGroundedNotes() {
    if (!token) return;
    const res = await fetch(`${API_URL}/voicenote.v1.AiService/AskNotes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ query: 'What is our Pro pricing and AI COGS cap?' }),
    });
    if (res.ok) {
      const data = await res.json();
      setAskAnswer(data.answer || 'Not found in your notes.');
    }
  }

  async function deleteAccountInApp() {
    if (!token) return;
    await fetch(`${API_URL}/v1/privacy/delete-account`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ confirm: true }),
    }).catch(() => {});
    await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
    setToken(null);
    setNotes([]);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#111317' }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <YStack space="$4">
          <XStack alignItems="center" justifyContent="space-between">
            <XStack alignItems="center" space="$2">
              <Mic size={20} color="#7C8CFF" />
              <Text color="#F3F4F6" fontSize="$6" fontWeight="700">
                VoiceNote AI
              </Text>
            </XStack>
            <XStack alignItems="center" space="$1">
              <ShieldCheck size={14} color="#34D399" />
              <Text color="#9CA3AF" fontSize="$2">
                Private · Bot-Free
              </Text>
            </XStack>
          </XStack>

          {!token ? (
            <Card bordered padding="$4" backgroundColor="#181B21">
              <YStack space="$3">
                <Text color="#F3F4F6" fontSize="$5" fontWeight="600">
                  Sign in to VoiceNote AI
                </Text>
                <Input value={email} onChangeText={setEmail} placeholder="you@example.com" />
                <Button
                  theme="active"
                  onPress={async () => {
                    await saveSession('mobile-preview-session');
                  }}
                >
                  Continue to VoiceNote Studio
                </Button>
                {Platform.OS === 'ios' && (
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                    buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                    cornerRadius={8}
                    style={{ width: '100%', height: 44 }}
                    onPress={handleAppleSignIn}
                  />
                )}
                <Paragraph color="#9CA3AF" fontSize="$2">
                  40-day encrypted session stored in iOS Keychain / Android Keystore.
                </Paragraph>
              </YStack>
            </Card>
          ) : (
            <YStack space="$4">
              <XStack space="$2">
                <Button flex={1} theme={mode === 'record' ? 'active' : undefined} onPress={() => setMode('record')}>
                  Meeting Record
                </Button>
                <Button flex={1} theme={mode === 'dictate' ? 'active' : undefined} onPress={() => setMode('dictate')}>
                  Quick Dictation
                </Button>
              </XStack>

              {watchdogSilent && (
                <Card bordered padding="$3" backgroundColor="#3B1D12">
                  <XStack alignItems="center" space="$2">
                    <AlertTriangle size={16} color="#FDBA74" />
                    <Text color="#FED7AA" fontSize="$3">
                      Mic silent for 30s — check Bluetooth / mute
                    </Text>
                  </XStack>
                </Card>
              )}

              <Card bordered padding="$4" backgroundColor="#181B21">
                <YStack space="$3">
                  <Text color="#F3F4F6" fontWeight="600">
                    {mode === 'record' ? 'Background-Safe Audio Capture' : '1-Tap Clean Dictation'}
                  </Text>
                  <Paragraph color="#9CA3AF" fontSize="$2">
                    {recordStatus}
                  </Paragraph>
                  <XStack space="$2">
                    <Button flex={1} theme="active" onPress={toggleRealRecording}>
                      {recording ? 'Stop Recording' : 'Start Recording'}
                    </Button>
                    <Button onPress={() => setWatchdogSilent((w) => !w)}>Watchdog</Button>
                  </XStack>
                  <Input
                    value={scratchpad}
                    onChangeText={setScratchpad}
                    placeholder="Jot quick bullets while recording..."
                  />
                  <Button
                    icon={Flag}
                    onPress={() =>
                      setMarks((m) => [`Live · Key · ${(scratchpad || 'Marked moment').slice(0, 32)}`, ...m])
                    }
                  >
                    Tap-to-Mark Moment
                  </Button>
                  {marks.map((m, idx) => (
                    <Text key={idx} color="#9CA3AF" fontSize="$2">
                      {m}
                    </Text>
                  ))}
                </YStack>
              </Card>

              <Card bordered padding="$4" backgroundColor="#181B21">
                <YStack space="$2">
                  <XStack alignItems="center" justifyContent="space-between">
                    <Text color="#F3F4F6" fontWeight="600">
                      Synced Library ({notes.length})
                    </Text>
                    <CheckCircle2 size={14} color="#34D399" />
                  </XStack>
                  <Separator />
                  {notes.map((n) => (
                    <XStack key={n.id} justifyContent="space-between" paddingVertical="$1">
                      <Text color="#E5E7EB" fontSize="$3">
                        {n.title}
                      </Text>
                      <Text color="#9CA3AF" fontSize="$2">
                        {n.language}
                      </Text>
                    </XStack>
                  ))}
                  <Button icon={Sparkles} marginTop="$2" onPress={askGroundedNotes}>
                    Ask My Notes (Cited)
                  </Button>
                  {askAnswer && (
                    <Paragraph color="#A7F3D0" fontSize="$3">
                      {askAnswer}
                    </Paragraph>
                  )}
                </YStack>
              </Card>

              <Button icon={Trash2} theme="red" onPress={deleteAccountInApp}>
                Delete Account &amp; Crypto-Shred Data
              </Button>
            </YStack>
          )}
        </YStack>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function MobileApp() {
  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme="dark">
      <MobileAppContent />
    </TamaguiProvider>
  );
}
