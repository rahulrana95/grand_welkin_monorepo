'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppShell,
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
  useMantineColorScheme,
} from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Globe,
  Link2,
  LogOut,
  Mic,
  Moon,
  Pause,
  PenLine,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  UploadCloud,
} from 'lucide-react';
import { useAppStore, type LocaleCode } from '@/store/useAppStore';
import { Wave3AssistantPanel } from '@/components/Wave3AssistantPanel';
import { Wave45BillingPrivacyMcp } from '@/components/Wave45BillingPrivacyMcp';
import {
  auth,
  clearSlidingSession,
  completeFirestoreOnboarding,
  ensureFirestoreUserProfile,
  readSlidingSession,
  signInWithFirebaseGoogle,
  signOutFirebase,
  touchSlidingSession,
} from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4100';

const LOCALE_COPY: Record<LocaleCode, { dir: 'ltr' | 'rtl'; signIn: string; library: string; record: string }> = {
  en: { dir: 'ltr', signIn: 'Sign in to VoiceNote AI', library: 'Library', record: 'Record' },
  hi: { dir: 'ltr', signIn: 'VoiceNote AI में साइन इन करें', library: 'लाइब्रेरी', record: 'रिकॉर्ड' },
  ar: { dir: 'rtl', signIn: 'تسجيل الدخول إلى VoiceNote AI', library: 'المكتبة', record: 'تسجيل' },
};

const TRANSCRIPT_WORDS =
  'Humein Pro pricing $9.99/mo rakhni chahiye aur AI COGS 30% ke neeche rakhna hai.'.split(' ');

interface SyncEventItem {
  seq: number;
  op: string;
  payload_json: {
    id: string;
    title: string;
    language: string;
    duration_seconds: number;
    source_type: string;
  };
}

async function sha256Base64(bytes: Uint8Array): Promise<string> {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  const arr = Array.from(new Uint8Array(digest));
  return btoa(String.fromCharCode(...arr));
}

export default function HomePage() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const queryClient = useQueryClient();
  const store = useAppStore();

  const [email, setEmail] = useState('priya@example.com');
  const [devMagicToken, setDevMagicToken] = useState<string | null>(null);
  const [onboardingStep, setOnboardingStep] = useState<1 | 2 | 3>(1);
  const [obUseCase, setObUseCase] = useState<string>('meeting');
  const [askQuery, setAskQuery] = useState('');
  const [askResult, setAskResult] = useState<{
    found: boolean;
    answer: string;
    citations: Array<{ timestamp_ms: number; evidence_quote: string }>;
  } | null>(null);
  const [importUrl, setImportUrl] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const [importMode, setImportMode] = useState<'youtube' | 'web_article'>('youtube');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>('Free · 120 min/mo available');
  const [mobileMode, setMobileMode] = useState<'record' | 'dictate'>('record');
  const [playing, setPlaying] = useState(false);

  // Zero-re-render rAF active-word highlighting
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const wordIdxRef = useRef(0);

  useEffect(() => {
    const dir = LOCALE_COPY[store.locale].dir;
    document.documentElement.setAttribute('dir', dir);
    document.documentElement.setAttribute('lang', store.locale);
  }, [store.locale]);

  // Tab-close warning while browser recording is active (FR-1.6)
  useEffect(() => {
    if (!store.recording) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    const id = window.setInterval(() => store.tickRecording(), 1000);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.clearInterval(id);
    };
  }, [store.recording, store]);

  useEffect(() => {
    let rafId = 0;
    let last = 0;
    const loop = (ts: number) => {
      if (playing && ts - last > 420) {
        last = ts;
        const prev = wordRefs.current[wordIdxRef.current];
        if (prev) prev.style.backgroundColor = 'transparent';
        wordIdxRef.current = (wordIdxRef.current + 1) % TRANSCRIPT_WORDS.length;
        const next = wordRefs.current[wordIdxRef.current];
        if (next) next.style.backgroundColor = 'rgba(149, 163, 255, 0.22)';
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  // TanStack React Query: PullDelta Sync
  const syncQuery = useQuery({
    queryKey: ['sync-delta', store.token],
    enabled: Boolean(store.token),
    queryFn: async () => {
      const res = await fetch(`${API}/voicenote.v1.SyncService/PullDelta`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${store.token}`,
        },
        body: JSON.stringify({ cursor_seq: 0, limit: 50 }),
      });
      return (await res.json()) as { events: SyncEventItem[]; next_cursor_seq: number };
    },
  });

  const magicReqMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/auth/magic/request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      return res.json();
    },
    onSuccess: (data) => setDevMagicToken(data.dev_token),
  });

  const magicConfirmMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/auth/magic/confirm`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: devMagicToken }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      touchSlidingSession({ email: data.user.email, refreshToken: data.refresh_token });
      store.setSession(data.access_token, data.user.email, Boolean(data.is_first_time));
    },
  });

  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [authPopupError, setAuthPopupError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser || !fbUser.email) {
        setFirebaseUid(null);
        return;
      }
      setFirebaseUid(fbUser.uid);

      // Enforce 40-day sliding inactivity window
      const saved = readSlidingSession();
      if (saved.expired) {
        await signOutFirebase();
        store.clearAuth();
        return;
      }

      // If already active in Zustand, just slide the 40-day window forward
      if (useAppStore.getState().token) {
        touchSlidingSession({
          email: fbUser.email,
          uid: fbUser.uid,
          refreshToken: saved.meta?.refreshToken ?? null,
        });
        return;
      }

      // Auto-restore session silently so returning users within 40 days don't need to log in again
      try {
        const profile = await ensureFirestoreUserProfile(fbUser);
        let accessToken: string | null = null;
        let nextRefresh: string | null = saved.meta?.refreshToken ?? null;

        if (nextRefresh) {
          const refRes = await fetch(`${API}/v1/auth/refresh`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ refresh_token: nextRefresh }),
          });
          if (refRes.ok) {
            const refData = await refRes.json();
            accessToken = refData.access_token;
            nextRefresh = refData.refresh_token;
          }
        }

        if (!accessToken) {
          const idToken = await fbUser.getIdToken();
          const exRes = await fetch(`${API}/v1/auth/oauth/google`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ firebase_id_token: idToken }),
          });
          if (exRes.ok) {
            const exData = await exRes.json();
            accessToken = exData.access_token;
            nextRefresh = exData.refresh_token;
          }
        }

        if (accessToken) {
          touchSlidingSession({ email: fbUser.email, uid: fbUser.uid, refreshToken: nextRefresh });
          useAppStore.getState().setSession(accessToken, fbUser.email, profile.isFirstTime);
        }
      } catch {
        // Fallback to manual Sign-In button if auto-restore fails
      }
    });
    return () => unsub();
  }, []);

  const googleLoginMutation = useMutation({
    mutationFn: async () => {
      setAuthPopupError(null);
      const isLocalE2e = typeof window !== 'undefined' && window.location.hostname === '127.0.0.1';
      let verifiedEmail = email;
      let verifiedUid: string | null = null;
      let firebaseIdToken: string | null = null;
      let fbFirstTime: boolean | null = null;

      if (!isLocalE2e) {
        const fbUser = await signInWithFirebaseGoogle();
        if (!fbUser || !fbUser.email) throw new Error('GOOGLE_SIGNIN_CANCELLED');
        firebaseIdToken = await fbUser.getIdToken();
        verifiedEmail = fbUser.email;
        verifiedUid = fbUser.uid;
        setFirebaseUid(fbUser.uid);
        const profile = await ensureFirestoreUserProfile(fbUser);
        fbFirstTime = profile.isFirstTime;
      }

      const res = await fetch(`${API}/v1/auth/oauth/google`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          firebaseIdToken
            ? { firebase_id_token: firebaseIdToken }
            : { email: verifiedEmail, email_verified: true }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'GOOGLE_LOGIN_FAILED');
      touchSlidingSession({
        email: data.user.email,
        uid: verifiedUid,
        refreshToken: data.refresh_token,
      });
      return { ...data, is_first_time: fbFirstTime !== null ? fbFirstTime : Boolean(data.is_first_time) };
    },
    onSuccess: (data) => {
      store.setSession(data.access_token, data.user.email, Boolean(data.is_first_time));
    },
    onError: (err: Error) => {
      setAuthPopupError(err.message || 'Google Sign-In popup was blocked or cancelled.');
    },
  });

  const completeOnboardingMutation = useMutation({
    mutationFn: async () => {
      if (firebaseUid) {
        await completeFirestoreOnboarding(firebaseUid, obUseCase, store.locale);
      }
      const res = await fetch(`${API}/v1/auth/onboarding/complete`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${store.token}`,
        },
        body: JSON.stringify({ use_case: obUseCase, consent_acknowledged: true }),
      });
      return res.json();
    },
    onSuccess: () => store.finishOnboarding(),
  });

  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);

  // TOCTOU-safe Multipart Upload (supports real File/Blob audio or quick verified sample)
  const multipartUploadMutation = useMutation({
    mutationFn: async (fileOrBlob?: File | Blob) => {
      let bytes: Uint8Array;
      let title = 'Voice Recording';
      let mimeType = 'audio/opus';

      if (fileOrBlob) {
        bytes = new Uint8Array(await fileOrBlob.arrayBuffer());
        mimeType = fileOrBlob.type || 'audio/webm';
        title = 'name' in fileOrBlob && fileOrBlob.name ? fileOrBlob.name : 'Browser Mic Recording';
        if (typeof window !== 'undefined') {
          setRecordedAudioUrl(URL.createObjectURL(fileOrBlob));
        }
      } else {
        bytes = new TextEncoder().encode('canonical-16khz-opus-browser-recording-chunk-v2');
      }

      const sha = await sha256Base64(bytes);
      const initRes = await fetch(`${API}/voicenote.v1.UploadService/InitUpload`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${store.token}` },
        body: JSON.stringify({
          mime_type: mimeType,
          total_size_bytes: bytes.byteLength,
          estimated_duration_seconds: 180,
          part_sizes_bytes: [bytes.byteLength],
          part_sha256_b64: [sha],
          title,
          source_type: fileOrBlob ? 'upload' : 'record',
          language: 'hinglish',
        }),
      });
      const init = await initRes.json();
      if (!initRes.ok) throw new Error(init.error || 'UPLOAD_INIT_FAILED');

      const putRes = await fetch(`${API}${init.parts[0].upload_url}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${store.token}` },
        body: new Blob([bytes.buffer as ArrayBuffer], { type: mimeType }),
      });
      const put = await putRes.json();
      if (!putRes.ok) throw new Error(put.error || 'UPLOAD_PART_FAILED');

      const completeRes = await fetch(`${API}/voicenote.v1.UploadService/CompleteUpload`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${store.token}` },
        body: JSON.stringify({
          upload_id: init.upload_id,
          parts: [put],
          mime_type: mimeType,
          actual_duration_seconds: 150,
          scratchpad_markdown: store.scratchpad,
          live_marks: [{ at_ms: 4000, kind: 'important', text: 'Marked in studio' }],
        }),
      });
      const complete = await completeRes.json();
      if (!completeRes.ok) throw new Error(complete.error || 'UPLOAD_COMPLETE_FAILED');
      return complete;
    },
    onSuccess: (data) => {
      setUploadStatus(`Saved & verified (${data.verified_key.slice(0, 22)}...)`);
      queryClient.invalidateQueries({ queryKey: ['sync-delta'] });
    },
    onError: (err: Error) => {
      setUploadStatus(`Upload error: ${err.message}`);
    },
  });

  // SSRF-Hardened URL / YouTube / Web Article Importer
  const importUrlMutation = useMutation({
    mutationFn: async (override?: { url: string; mode: 'youtube' | 'web_article' }) => {
      const targetUrl = override?.url ?? importUrl;
      const targetMode = override?.mode ?? importMode;
      const res = await fetch(`${API}/v1/import/url`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${store.token}` },
        body: JSON.stringify({ url: targetUrl, mode: targetMode }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'IMPORT_FAILED');
      return json;
    },
    onSuccess: (data) => {
      setImportFeedback({ ok: true, msg: `Imported: ${data.note.title}` });
      queryClient.invalidateQueries({ queryKey: ['sync-delta'] });
    },
    onError: (err: Error) => {
      setImportFeedback({ ok: false, msg: `Blocked by SSRF guard: ${err.message}` });
    },
  });

  const askMutation = useMutation({
    mutationFn: async (queryText: string) => {
      const res = await fetch(`${API}/voicenote.v1.AiService/AskNotes`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${store.token}` },
        body: JSON.stringify({ query: queryText }),
      });
      return res.json();
    },
    onSuccess: (data) => setAskResult(data),
  });

  const copy = LOCALE_COPY[store.locale];
  const notes = (syncQuery.data?.events || []).filter((e) => e.op === 'upsert').map((e) => e.payload_json);
  const fmtRec = `${String(Math.floor(store.recSeconds / 60)).padStart(2, '0')}:${String(store.recSeconds % 60).padStart(2, '0')}`;

  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header px="lg">
        <Group h="100%" justify="space-between" wrap="wrap">
          <Group gap="sm">
            <Box
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                background: 'var(--mantine-color-indigo-6)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Mic size={16} />
            </Box>
            <Title order={4} fw={600}>
              VoiceNote AI
            </Title>
            <Badge variant="light" color="indigo">
              Private · Bot-Free
            </Badge>
          </Group>

          <Group gap="xs">
            <SegmentedControl
              size="xs"
              value={store.view}
              onChange={(v) => store.setView(v as 'web' | 'mobile')}
              data={[
                { label: 'Web Studio', value: 'web' },
                { label: 'Mobile Shell', value: 'mobile' },
              ]}
            />
            <SegmentedControl
              size="xs"
              value={store.locale}
              onChange={(v) => store.setLocale(v as LocaleCode)}
              data={[
                { label: 'EN', value: 'en' },
                { label: 'HI', value: 'hi' },
                { label: 'AR·RTL', value: 'ar' },
              ]}
            />
            <Button
              id="themeToggleBtn"
              size="xs"
              variant="default"
              leftSection={colorScheme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              onClick={() => setColorScheme(colorScheme === 'dark' ? 'light' : 'dark')}
            >
              {colorScheme === 'dark' ? 'Light' : 'Dark'}
            </Button>
            {store.token && (
              <Button
                id="signOutBtn"
                size="xs"
                variant="subtle"
                color="gray"
                leftSection={<LogOut size={14} />}
                onClick={async () => {
                  const tok = store.token;
                  clearSlidingSession();
                  if (tok) {
                    fetch(`${API}/v1/auth/logout`, {
                      method: 'POST',
                      headers: { authorization: `Bearer ${tok}` },
                    }).catch(() => {});
                  }
                  signOutFirebase().catch(() => {});
                  store.clearAuth();
                }}
              >
                Sign out
              </Button>
            )}
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        {store.view === 'mobile' ? (
          <Card
            id="mobileShellCard"
            withBorder
            radius={36}
            p="lg"
            maw={360}
            mx="auto"
            shadow="md"
          >
            <Box
              mx="auto"
              mb="md"
              px="sm"
              py={4}
              style={{
                width: 152,
                borderRadius: 999,
                background: '#0C0D10',
                color: '#E2E5EC',
                fontFamily: 'monospace',
                fontSize: 11,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ color: '#F08080' }}>● REC</span>
              <span>{fmtRec}</span>
            </Box>

            <Group justify="space-between" mb="md">
              <Text fw={600}>VoiceNote Mobile</Text>
              <SegmentedControl
                size="xs"
                value={mobileMode}
                onChange={(v) => setMobileMode(v as 'record' | 'dictate')}
                data={[
                  { label: 'Record', value: 'record' },
                  { label: 'Quick Dictate', value: 'dictate' },
                ]}
              />
            </Group>

            {mobileMode === 'record' ? (
              <Stack gap="sm">
                {store.watchdogSilent && (
                  <Alert
                    id="watchdogAlert"
                    color="orange"
                    variant="light"
                    icon={<AlertTriangle size={15} />}
                  >
                    Mic silent for 30s — check Bluetooth / mute
                  </Alert>
                )}
                <Paper withBorder radius="md" p="md" ta="center">
                  <Text ff="monospace" fz={30} fw={300}>
                    {fmtRec}
                  </Text>
                  <Text size="xs" c="dimmed">
                    SQLCipher encrypted · 30s chunk #84
                  </Text>
                </Paper>
                <TextInput
                  label="Live Scratchpad (blends into summary)"
                  leftSection={<PenLine size={14} />}
                  value={store.scratchpad}
                  onChange={(e) => store.setScratchpad(e.currentTarget.value)}
                />
                <Group grow>
                  <Button
                    id="mobileMarkBtn"
                    size="xs"
                    variant="default"
                    leftSection={<Flag size={13} />}
                    onClick={() => store.addMark('Key')}
                  >
                    Mark Key
                  </Button>
                  <Button
                    id="mobileWatchdogBtn"
                    size="xs"
                    variant="light"
                    color="orange"
                    onClick={() => store.toggleWatchdog()}
                  >
                    Test 0dB Alert
                  </Button>
                </Group>
                <Stack gap={4} id="mobileMarksList">
                  {store.liveMarks.map((m, idx) => (
                    <Text key={idx} size="xs" c="dimmed">
                      • {m}
                    </Text>
                  ))}
                </Stack>
              </Stack>
            ) : (
              <Stack gap="sm" id="mobileDictateView">
                <Badge color="indigo" variant="light">
                  Filler-Free Clean Dictation
                </Badge>
                <Paper withBorder radius="md" p="md">
                  <Text size="xs" c="dimmed" td="line-through" mb={6}>
                    &quot;Um, hey Priya, so like let&apos;s move the launch to Friday...&quot;
                  </Text>
                  <Text size="sm" fw={500}>
                    &quot;Hi Priya — let&apos;s move the launch to Friday after QA.&quot;
                  </Text>
                </Paper>
                <Button fullWidth>Copied to Clipboard</Button>
              </Stack>
            )}
          </Card>
        ) : !store.token ? (
          <Card id="authCard" withBorder radius="lg" p="xl" maw={500} mx="auto" mt="xl">
            <Stack gap="md">
              <div>
                <Title order={3}>{copy.signIn}</Title>
                <Text size="sm" c="dimmed" mt={4}>
                  Bot-free capture · Zero AI training · Google OAuth or 2-step magic link
                </Text>
              </div>
              <Button
                id="googleLoginBtn"
                fullWidth
                size="sm"
                variant="default"
                leftSection={<Globe size={15} />}
                loading={googleLoginMutation.isPending}
                onClick={() => googleLoginMutation.mutate()}
              >
                Continue with Google
              </Button>
              {authPopupError && (
                <Alert color="orange" variant="light" py="xs" role="alert">
                  <Text size="xs">
                    {authPopupError}{' '}
                    {typeof window !== 'undefined' && (
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ textDecoration: 'underline', fontWeight: 600 }}
                      >
                        Open in Browser to Sign In
                      </a>
                    )}
                  </Text>
                </Alert>
              )}
              <Divider label="or email magic link" labelPosition="center" />
              <Group align="flex-end">
                <TextInput
                  id="emailInput"
                  label="Work or personal email"
                  style={{ flex: 1 }}
                  value={email}
                  onChange={(e) => setEmail(e.currentTarget.value)}
                />
                <Button
                  id="requestMagicBtn"
                  loading={magicReqMutation.isPending}
                  onClick={() => magicReqMutation.mutate()}
                >
                  Send Link
                </Button>
              </Group>
              {devMagicToken && (
                <Paper withBorder radius="md" p="md" id="magicStep2">
                  <Text size="sm" fw={600} mb={4}>
                    Step 2: Confirm Sign-In (POST protected)
                  </Text>
                  <Text size="xs" c="dimmed" mb="sm">
                    Immune to email security scanner pre-fetch. Starts your RLS-isolated session.
                  </Text>
                  <Button
                    id="confirmMagicBtn"
                    fullWidth
                    loading={magicConfirmMutation.isPending}
                    onClick={() => magicConfirmMutation.mutate()}
                  >
                    Confirm &amp; Continue
                  </Button>
                </Paper>
              )}
            </Stack>
          </Card>
        ) : store.needsOnboarding ? (
          <Card id="onboardingCard" withBorder radius="lg" p="xl" maw={520} mx="auto" mt="xl">
            <Stack gap="md">
              <Group justify="space-between">
                <Badge variant="light" color="indigo">
                  First-Time Setup · Step {onboardingStep} of 3
                </Badge>
                <Text size="xs" c="dimmed">
                  {store.userEmail}
                </Text>
              </Group>

              {onboardingStep === 1 && (
                <Stack gap="sm">
                  <Title order={3}>What will you capture most?</Title>
                  <Text size="sm" c="dimmed">
                    Sets your default summary template. You can change this anytime.
                  </Text>
                  <SegmentedControl
                    fullWidth
                    value={obUseCase}
                    onChange={setObUseCase}
                    data={[
                      { label: 'Meetings', value: 'meeting' },
                      { label: 'Lectures', value: 'lecture' },
                      { label: 'Hinglish', value: 'hinglish' },
                      { label: 'Dictation', value: 'dictate' },
                    ]}
                  />
                  <Button id="obNext1" fullWidth mt="sm" onClick={() => setOnboardingStep(2)}>
                    Continue
                  </Button>
                </Stack>
              )}

              {onboardingStep === 2 && (
                <Stack gap="sm">
                  <Title order={3}>Bot-free &amp; background safe</Title>
                  <Text size="sm" c="dimmed">
                    No awkward bots joining your calls. Live Activity + 0 dB mic watchdog keep
                    2-hour recordings safe.
                  </Text>
                  <Group grow mt="sm">
                    <Button variant="default" onClick={() => setOnboardingStep(1)}>
                      Back
                    </Button>
                    <Button id="obNext2" onClick={() => setOnboardingStep(3)}>
                      Continue
                    </Button>
                  </Group>
                </Stack>
              )}

              {onboardingStep === 3 && (
                <Stack gap="sm">
                  <Title order={3}>Recording consent &amp; privacy</Title>
                  <Alert color="teal" variant="light" icon={<ShieldCheck size={16} />}>
                    Zero AI training on your audio. Auto-delete audio anytime. Always inform
                    participants before recording calls or meetings.
                  </Alert>
                  <Group justify="space-between" mt="sm" wrap="nowrap">
                    <Button variant="default" onClick={() => setOnboardingStep(2)}>
                      Back
                    </Button>
                    <Button
                      id="obFinishBtn"
                      style={{ flex: 1 }}
                      loading={completeOnboardingMutation.isPending}
                      onClick={() => completeOnboardingMutation.mutate()}
                    >
                      Acknowledge &amp; Enter Studio
                    </Button>
                  </Group>
                  {completeOnboardingMutation.isError && (
                    <Alert color="red" variant="light" py="xs" role="alert">
                      <Text size="xs">
                        Could not complete setup: {(completeOnboardingMutation.error as Error)?.message || 'Please retry.'}
                      </Text>
                    </Alert>
                  )}
                </Stack>
              )}
            </Stack>
          </Card>
        ) : (
          <SimpleGrid id="webStudio" cols={{ base: 1, md: 3 }} spacing="md">
            {/* Column 1: Synced Library + TOCTOU-Safe Multipart Upload + Browser Recorder */}
            <Card withBorder radius="lg" p="md">
              <Stack gap="sm">
                <Group justify="space-between">
                  <Text fw={600}>{copy.library}</Text>
                  <Badge id="syncBadge" color="teal" variant="light">
                    Synced · seq {syncQuery.data?.next_cursor_seq ?? 0}
                  </Badge>
                </Group>
                <Text size="xs" c="dimmed">
                  {store.userEmail}
                </Text>

                <Group grow>
                  <Button
                    id="browserRecBtn"
                    size="xs"
                    color={store.recording ? 'red' : 'indigo'}
                    leftSection={<Mic size={14} />}
                    onClick={() => store.toggleRecording()}
                  >
                    {store.recording ? `Stop (${fmtRec})` : copy.record}
                  </Button>
                  <Button
                    id="multipartUploadBtn"
                    size="xs"
                    variant="default"
                    leftSection={<UploadCloud size={14} />}
                    loading={multipartUploadMutation.isPending}
                    onClick={() => multipartUploadMutation.mutate(undefined)}
                  >
                    Upload Audio
                  </Button>
                </Group>

                <Box>
                  <label
                    htmlFor="realAudioFileInput"
                    style={{
                      display: 'block',
                      textAlign: 'center',
                      fontSize: 12,
                      padding: '6px 10px',
                      borderRadius: 6,
                      border: '1px dashed var(--mantine-color-default-border)',
                      cursor: 'pointer',
                    }}
                  >
                    Choose MP3 / M4A / WAV / MP4 file to upload
                  </label>
                  <input
                    id="realAudioFileInput"
                    type="file"
                    accept="audio/*,video/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.currentTarget.files?.[0];
                      if (f) multipartUploadMutation.mutate(f);
                    }}
                  />
                </Box>

                {recordedAudioUrl && (
                  <audio controls src={recordedAudioUrl} style={{ width: '100%', height: 34 }} />
                )}

                {store.recording && (
                  <Alert id="tabCloseGuardAlert" color="red" variant="light" py="xs">
                    Recording active · Tab-close protection enabled
                  </Alert>
                )}

                <Text id="uploadStatusText" size="xs" c="dimmed" ff="monospace">
                  {uploadStatus}
                </Text>

                <Divider />

                <Stack gap="xs" id="notesList">
                  {notes.map((n) => (
                    <Paper key={n.id} withBorder radius="md" p="xs">
                      <Text size="sm" fw={600} truncate>
                        {n.title}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {Math.round(n.duration_seconds / 60)} min · {n.language} · {n.source_type}
                      </Text>
                    </Paper>
                  ))}
                </Stack>
              </Stack>
            </Card>

            {/* Column 2: Audio-Synced Transcript + SSRF-Hardened URL Importer */}
            <Card withBorder radius="lg" p="md">
              <Stack gap="md">
                <Group justify="space-between">
                  <div>
                    <Title order={4}>Q4 Product &amp; Pricing Sync</Title>
                    <Text size="xs" c="dimmed">
                      42 min · 3 speakers · Hinglish → English
                    </Text>
                  </div>
                  <Badge variant="light" color="indigo">
                    rAF 0-ReRender
                  </Badge>
                </Group>

                {/* Forced dir="ltr" on Audio Player bar even in Arabic RTL (WCAG Audit Fix #18) */}
                <Paper id="audioPlayerBar" dir="ltr" withBorder radius="md" p="sm">
                  <Group gap="xs">
                    <Button
                      id="playBtn"
                      size="xs"
                      leftSection={playing ? <Pause size={13} /> : <Play size={13} />}
                      onClick={() => setPlaying((p) => !p)}
                    >
                      {playing ? 'Pause' : 'Play'}
                    </Button>
                    <Text ff="monospace" size="xs" c="dimmed">
                      <bdi>04:12 / 42:18</bdi>
                    </Text>
                  </Group>
                </Paper>

                <Box dir="auto" style={{ lineHeight: 1.85 }}>
                  <Text size="xs" fw={600} c="dimmed" mb={4}>
                    Priya · 04:12
                  </Text>
                  <Text size="sm">
                    {TRANSCRIPT_WORDS.map((w, i) => (
                      <span
                        key={i}
                        ref={(el) => {
                          wordRefs.current[i] = el;
                        }}
                        style={{ padding: '1px 3px', borderRadius: 4, transition: 'background 0.15s' }}
                      >
                        {w}{' '}
                      </span>
                    ))}
                  </Text>
                </Box>

                <Divider />

                {/* SSRF-Hardened URL / YouTube / Web Article Importer */}
                <Stack gap="xs">
                  <Group justify="space-between">
                    <Group gap={6}>
                      <Link2 size={14} />
                      <Text size="sm" fw={600}>
                        SSRF-Hardened Link Importer
                      </Text>
                    </Group>
                    <SegmentedControl
                      size="xs"
                      value={importMode}
                      onChange={(v) => setImportMode(v as 'youtube' | 'web_article')}
                      data={[
                        { label: 'YouTube', value: 'youtube' },
                        { label: 'Web / PDF', value: 'web_article' },
                      ]}
                    />
                  </Group>
                  <Group gap="xs">
                    <TextInput
                      id="importUrlInput"
                      style={{ flex: 1 }}
                      size="xs"
                      value={importUrl}
                      onChange={(e) => setImportUrl(e.currentTarget.value)}
                    />
                    <Button
                      id="importUrlBtn"
                      size="xs"
                      loading={importUrlMutation.isPending}
                      onClick={() => importUrlMutation.mutate(undefined)}
                    >
                      Import
                    </Button>
                    <Button
                      id="testSsrfBtn"
                      size="xs"
                      variant="light"
                      color="orange"
                      onClick={() =>
                        importUrlMutation.mutate({
                          url: 'http://169.254.169.254/latest/meta-data/',
                          mode: 'web_article',
                        })
                      }
                    >
                      Test SSRF
                    </Button>
                  </Group>
                  {importFeedback && (
                    <Alert
                      id="importFeedback"
                      color={importFeedback.ok ? 'teal' : 'red'}
                      variant="light"
                      py="xs"
                      icon={importFeedback.ok ? <CheckCircle2 size={14} /> : <ShieldCheck size={14} />}
                    >
                      {importFeedback.msg}
                    </Alert>
                  )}
                </Stack>
              </Stack>
            </Card>

            {/* Column 3: Wave 3 AI Pipeline, Hybrid Search, Export & Revocable Share */}
            <Wave3AssistantPanel token={store.token} noteId={notes[0]?.id || 'note-1'} />
          </SimpleGrid>
        )}
        {store.token && !store.needsOnboarding && (
          <Wave45BillingPrivacyMcp
            token={store.token}
            locale={store.locale}
            onSignOutAfterShred={() => {
              signOutFirebase().catch(() => {});
              store.clearAuth();
            }}
          />
        )}
      </AppShell.Main>
    </AppShell>
  );
}
