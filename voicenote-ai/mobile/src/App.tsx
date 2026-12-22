/**
 * VoiceNote AI — Mobile App (Expo React Native + Tamagui + React Query + Zustand)
 * Connects directly to EXPO_PUBLIC_API_URL so iOS TestFlight and Android APK builds
 * sync live with the deployed VoiceNote AI backend.
 */

import React, { useState } from 'react';
import { SafeAreaView, ScrollView } from 'react-native';
import { Button, Card, Input, Paragraph, Separator, Text, XStack, YStack } from 'tamagui';
import { AlertTriangle, CheckCircle2, Flag, Mic, ShieldCheck, Sparkles } from 'lucide-react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.voicenote.grandwelkin.com';

interface SyncNote {
  id: string;
  title: string;
  language: string;
  duration_seconds: number;
}

export default function MobileApp() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('priya@example.com');
  const [notes, setNotes] = useState<SyncNote[]>([]);
  const [mode, setMode] = useState<'record' | 'dictate'>('record');
  const [recording, setRecording] = useState(false);
  const [watchdogSilent, setWatchdogSilent] = useState(false);
  const [scratchpad, setScratchpad] = useState('Cap AI + STT COGS below 30% on Pro');
  const [marks, setMarks] = useState<string[]>(['04:12 · Key · Keep COGS < 30%']);
  const [askAnswer, setAskAnswer] = useState<string | null>(null);

  async function signInWithGoogleDemo() {
    const res = await fetch(`${API_URL}/v1/auth/oauth/google`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, email_verified: true }),
    });
    const data = await res.json();
    if (data.access_token) {
      setToken(data.access_token);
      const sync = await fetch(`${API_URL}/voicenote.v1.SyncService/PullDelta`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${data.access_token}` },
        body: JSON.stringify({ cursor_seq: 0, limit: 50 }),
      }).then((r) => r.json());
      setNotes((sync.events || []).map((e: { payload_json: SyncNote }) => e.payload_json));
    }
  }

  async function askGroundedNotes() {
    if (!token) return;
    const res = await fetch(`${API_URL}/voicenote.v1.AiService/AskNotes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ query: 'What is our Pro pricing and AI COGS cap?' }),
    }).then((r) => r.json());
    setAskAnswer(res.answer || 'Not found in your notes.');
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
                iOS + Android Native
              </Text>
            </XStack>
          </XStack>

          {!token ? (
            <Card bordered padding="$4" backgroundColor="#181B21">
              <YStack space="$3">
                <Text color="#F3F4F6" fontSize="$5" fontWeight="600">
                  Sign in to sync with live backend
                </Text>
                <Paragraph color="#9CA3AF" fontSize="$2">
                  Backend: {API_URL}
                </Paragraph>
                <Input value={email} onChangeText={setEmail} placeholder="you@example.com" />
                <Button theme="active" onPress={signInWithGoogleDemo}>
                  Continue with Google
                </Button>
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
                    {mode === 'record'
                      ? 'AVAudioEngine / Foreground Mic Capture'
                      : '1-Tap Clean Dictation (Filler Stripped)'}
                  </Text>
                  <XStack space="$2">
                    <Button flex={1} theme="active" onPress={() => setRecording((r) => !r)}>
                      {recording ? 'Stop & Queue Upload' : 'Start Recording'}
                    </Button>
                    <Button onPress={() => setWatchdogSilent((w) => !w)}>Watchdog</Button>
                  </XStack>
                  <Input
                    value={scratchpad}
                    onChangeText={setScratchpad}
                    placeholder="Granola-style live scratchpad bullets..."
                  />
                  <Button
                    icon={Flag}
                    onPress={() => setMarks((m) => [`Live · Key · ${scratchpad.slice(0, 32)}`, ...m])}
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
            </YStack>
          )}
        </YStack>
      </ScrollView>
    </SafeAreaView>
  );
}
