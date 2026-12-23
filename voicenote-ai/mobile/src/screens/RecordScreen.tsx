import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import {
  AlertTriangle,
  Check,
  Flag,
  HelpCircle,
  Pause,
  PenLine,
  Play,
  Square,
} from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import { type NoteItem, useAppStore } from '../store/useAppStore';
import { formatDuration, validateDurationSeconds } from '../utils/validation';
import { completeUploadRemote, initUploadRemote, uploadAudioBytesRemote } from '../services/api';

interface Props {
  palette: Palette;
  locale: LocaleMeta;
}

const BAR_HEIGHTS = [26, 52, 38, 78, 48, 86, 62, 94, 44, 72, 58, 90, 64, 40, 74, 52, 34];

/**
 * Exact 1.3 Live Capture + Scratchpad + Watchdog from approved design mocks.
 */
export function RecordScreen({ palette }: Props) {
  const {
    session,
    preferredLang,
    addNote,
    startProcessingNote,
    setActiveTab,
    setIsRecording,
    showToast,
  } = useAppStore();
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [dbLevel, setDbLevel] = useState(-45);
  const [silentStreakSec, setSilentStreakSec] = useState(0);
  const [silenceAlert, setSilenceAlert] = useState(false);
  const [scratchpad, setScratchpad] = useState('');
  const [marks, setMarks] = useState<Array<{ time: string; note: string }>>([]);

  const recordingRef = useRef<Audio.Recording | null>(null);
  const barsRef = useRef<Animated.Value[]>(
    BAR_HEIGHTS.map((h) => new Animated.Value(h / 100))
  );

  useEffect(() => {
    setIsRecording(recording);
    return () => setIsRecording(false);
  }, [recording, setIsRecording]);

  useEffect(() => {
    return () => {
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => {});
        recordingRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!recording || paused) return;
    const id = setInterval(() => {
      setElapsed((s) => s + 1);
      setSilentStreakSec((prev) => (dbLevel <= -52 ? prev + 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [recording, paused, dbLevel]);

  useEffect(() => {
    const active = recording && !paused && !silenceAlert;
    const level = active ? Math.max(0.25, Math.min(1, (dbLevel + 60) / 50)) : 0.16;
    Animated.parallel(
      barsRef.current.map((bar, i) => {
        const base = BAR_HEIGHTS[i] / 100;
        const target = active ? Math.max(0.18, Math.min(1, base * level * (0.7 + 0.3 * Math.sin(elapsed + i)))) : 0.15;
        return Animated.timing(bar, { toValue: target, duration: 220, useNativeDriver: false });
      })
    ).start();
  }, [recording, paused, silenceAlert, dbLevel, elapsed]);

  const showWatchdog = silenceAlert || (recording && !paused && silentStreakSec >= 10);

  async function startCapture() {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        showToast('Microphone permission denied. Enable Mic in Settings.', 'err');
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });
      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync({
        ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
        isMeteringEnabled: true,
      });
      rec.setOnRecordingStatusUpdate((st) => {
        if (st.isRecording && typeof st.metering === 'number') {
          setDbLevel(Math.round(st.metering));
        }
      });
      await rec.startAsync();
      recordingRef.current = rec;
      setElapsed(0);
      setSilentStreakSec(0);
      setPaused(false);
      setRecording(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Mic error', 'err');
    }
  }

  async function togglePause() {
    if (!recording) {
      await startCapture();
      return;
    }
    const rec = recordingRef.current;
    if (!rec) return;
    try {
      if (paused) {
        await rec.startAsync();
        setPaused(false);
      } else {
        await rec.pauseAsync();
        setPaused(true);
      }
    } catch {
      setPaused((p) => !p);
    }
  }

  async function finishAndSave() {
    if (!recording) {
      await startCapture();
      return;
    }
    const duration = Math.max(1, elapsed);
    const check = validateDurationSeconds(duration);
    if (!check.valid) {
      showToast(check.error || 'Recording too short', 'warn');
      return;
    }

    let uri: string | null = null;
    try {
      if (recordingRef.current) {
        await recordingRef.current.stopAndUnloadAsync();
        uri = recordingRef.current.getURI() || null;
        recordingRef.current = null;
      }
    } catch {
      recordingRef.current = null;
    }

    setRecording(false);
    setPaused(false);
    setSilenceAlert(false);

    const title = `Voice Note (${formatDuration(duration)})`;
    let syncedToCloud = false;
    let cloudTranscript: NoteItem['transcript'] = [];
    let cloudSummaryBullets: string[] = [];
    let cloudActions: NoteItem['actionItems'] = [];

    if (session?.token && session.token !== 'emulator-verified-session') {
      const init = await initUploadRemote(session.token, {
        filename: `${Date.now()}.m4a`,
        content_type: 'audio/mp4',
        duration_seconds: duration,
        language: preferredLang,
      });
      if (init.ok && init.data?.upload_id) {
        if (uri && init.data.upload_url) {
          await uploadAudioBytesRemote(init.data.upload_url, uri, session.token);
        }
        const done = await completeUploadRemote(session.token, {
          upload_id: init.data.upload_id,
          title,
          mime_type: 'audio/mp4',
          scratchpad,
          marks: marks.map((m) => `${m.time} · ${m.note}`),
        });
        syncedToCloud = done.ok;
        if (done.ok && done.data?.transcript_segments && done.data.transcript_segments.length > 0) {
          cloudTranscript = done.data.transcript_segments.map((s) => ({
            speaker: s.speaker_label || 'Speaker 1',
            time: formatDuration(Math.floor((s.start_ms || 0) / 1000)),
            text: s.text,
          }));
        }
        if (done.ok && done.data?.ai_summary) {
          const sum = done.data.ai_summary;
          if (sum.summary) cloudSummaryBullets.push(sum.summary);
          for (const d of sum.decisions || []) {
            if (d.text) cloudSummaryBullets.push(d.text);
          }
          cloudActions = (sum.action_items || []).map((a) => ({
            text: a.title,
            owner: a.owner || 'Unassigned — not spoken',
            due: a.due_date || 'No date spoken',
            time: '00:00',
            done: false,
          }));
        }
      }
    }

    const newNote: NoteItem = {
      id: `note-${Date.now()}`,
      title,
      category: 'meeting',
      sourceLabel: syncedToCloud ? 'Cloud Transcribed (.m4a)' : 'Mobile .m4a',
      language: preferredLang.split(' ')[0] || 'Auto',
      duration_seconds: duration,
      uri,
      scratchpad: scratchpad.trim(),
      marks: marks.map((m) => `${m.time} · ${m.note}`),
      summaryBullets:
        cloudSummaryBullets.length > 0
          ? cloudSummaryBullets
          : scratchpad.trim()
            ? scratchpad.split('\n').map((s) => s.trim()).filter(Boolean)
            : ['Captured background-safe recording with zero meeting bots.'],
      actionItems:
        cloudActions.length > 0
          ? cloudActions
          : [
              {
                text: 'Review recording & share recap',
                owner: 'Unassigned — not spoken',
                due: 'No date spoken',
                time: formatDuration(Math.min(duration, 2)),
                done: false,
              },
            ],
      transcript:
        cloudTranscript.length > 0
          ? cloudTranscript
          : [
              {
                speaker: 'Speaker 1',
                time: '00:00',
                text: scratchpad.trim() || `Saved real audio clip (${formatDuration(duration)}). Tap Play above to listen.`,
              },
            ],
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      syncedToCloud,
    };

    await addNote(newNote);
    setScratchpad('');
    setMarks([]);
    showToast('Uploading & processing note...', 'ok');
    startProcessingNote(newNote.id);
  }

  function addMark(kind: 'Key' | 'Task' | 'Ask') {
    const snippet = scratchpad.trim().slice(0, 32) || `${kind} moment marked`;
    setMarks((prev) => [{ time: formatDuration(elapsed), note: `${kind}: ${snippet}` }, ...prev]);
    showToast(`Marked ${kind} at ${formatDuration(elapsed)}`, 'ok');
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.surface }}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: 14,
        paddingBottom: 24,
        flexGrow: 1,
        justifyContent: 'space-between',
        gap: 14,
      }}
    >
      <View style={{ gap: 14 }}>
        {/* Exact 1.3 Dynamic Island Live Pill + Back to Notes */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable
            onPress={() => {
              if (recording) {
                showToast('Finish or pause/discard recording first', 'warn');
                return;
              }
              setActiveTab('library');
            }}
          >
            <Text style={{ color: palette.muted, fontSize: 13 }}>‹ Notes</Text>
          </Pressable>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 14,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: '#0C0D10',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.1)',
            }}
          >
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 999,
                backgroundColor: recording ? palette.record : palette.muted,
              }}
            />
            <Text style={{ color: '#E2E5EC', fontSize: 12, fontWeight: '600' }}>
              {formatDuration(elapsed)}
            </Text>
          </View>
          <View style={{ width: 44 }} />
        </View>

        {/* Exact 1.3 Top Metadata + Test 0dB Alert Pill */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            30s chunk #{Math.floor(elapsed / 30) + 1} · BG Safe
          </Text>
          <Pressable
            onPress={() => setSilenceAlert((s) => !s)}
            style={{
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 7,
              backgroundColor: showWatchdog ? palette.warnSoft : 'transparent',
              borderWidth: 1,
              borderColor: showWatchdog ? 'transparent' : palette.border,
            }}
          >
            <Text style={{ color: showWatchdog ? palette.warn : palette.muted, fontSize: 11, fontWeight: '600' }}>
              {showWatchdog ? 'Clear alert' : 'Test 0dB alert'}
            </Text>
          </Pressable>
        </View>

        {/* 0 dB Silence Watchdog Banner */}
        {showWatchdog && (
          <View
            style={{
              padding: 11,
              borderRadius: 12,
              backgroundColor: palette.warnSoft,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <AlertTriangle size={15} color={palette.warn} />
            <Text style={{ color: palette.warn, fontSize: 12, fontWeight: '600', flex: 1 }}>
              Mic silent for 30s — check Bluetooth/mute
            </Text>
          </View>
        )}

        {/* Exact 1.3 Large Light-Weight Timer */}
        <Text
          style={{
            textAlign: 'center',
            color: palette.ink,
            fontSize: 42,
            fontWeight: '300',
            letterSpacing: -1,
            fontVariant: ['tabular-nums'],
            marginTop: 4,
          }}
        >
          {formatDuration(elapsed)}
        </Text>

        {/* Exact 1.3 Thin Accent Waveform */}
        <View
          style={{
            height: 48,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {barsRef.current.map((val, i) => (
            <Animated.View
              key={i}
              style={{
                width: 4,
                borderRadius: 999,
                backgroundColor: palette.accent,
                opacity: paused || showWatchdog ? 0.22 : 0.9,
                height: val.interpolate({ inputRange: [0, 1], outputRange: [6, 44] }),
              }}
            />
          ))}
        </View>

        {/* Exact 1.3 Granola-Style Live Scratchpad */}
        <View
          style={{
            padding: 12,
            borderRadius: 14,
            backgroundColor: palette.bg,
            borderWidth: 1,
            borderColor: palette.border,
            gap: 6,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <PenLine size={13} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '600' }}>
                Live scratchpad
              </Text>
            </View>
            <Text style={{ color: palette.muted, fontSize: 11 }}>Blends into summary</Text>
          </View>
          <TextInput
            value={scratchpad}
            onChangeText={setScratchpad}
            multiline
            placeholder="• Push for <30% COGS cap&#10;• Confirm Watch background mode"
            placeholderTextColor={palette.muted}
            style={{
              color: palette.ink,
              fontSize: 13,
              lineHeight: 19,
              minHeight: 54,
              textAlignVertical: 'top',
            }}
          />
        </View>

        {/* Exact 1.3 3-Column Tap-to-Mark Buttons: Key | Task | Ask */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              ['Key', Flag],
              ['Task', Check],
              ['Ask', HelpCircle],
            ] as const
          ).map(([label, Icon]) => (
            <Pressable
              key={label}
              onPress={() => addMark(label)}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: palette.bg,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <Icon size={13} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '600' }}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Live Marks List */}
        {marks.length > 0 && (
          <View style={{ gap: 6 }}>
            {marks.slice(0, 4).map((m, idx) => (
              <View
                key={idx}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingHorizontal: 11,
                  paddingVertical: 8,
                  borderRadius: 10,
                  backgroundColor: palette.bg,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
                  {m.time}
                </Text>
                <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 12, flex: 1 }}>
                  {m.note}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Exact 1.3 Bottom Buttons: Pause | Finish (vn-cta) */}
      <View style={{ flexDirection: 'row', gap: 10, paddingTop: 8 }}>
        <Pressable
          onPress={togglePause}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 13,
            borderRadius: 13,
            backgroundColor: palette.subtle,
            borderWidth: 1,
            borderColor: palette.border,
          }}
        >
          {!recording || paused ? (
            <Play size={15} color={palette.ink} />
          ) : (
            <Pause size={15} color={palette.ink} />
          )}
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>
            {!recording ? 'Start' : paused ? 'Resume' : 'Pause'}
          </Text>
        </Pressable>

        <Pressable
          onPress={finishAndSave}
          onLongPress={() => {
            if (!recording) return;
            Alert.alert('Discard Recording?', 'Audio and marks will be discarded.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Discard',
                style: 'destructive',
                onPress: async () => {
                  await recordingRef.current?.stopAndUnloadAsync().catch(() => {});
                  recordingRef.current = null;
                  setRecording(false);
                  setPaused(false);
                  setElapsed(0);
                  setMarks([]);
                },
              },
            ]);
          }}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 13,
            borderRadius: 13,
            backgroundColor: palette.cta,
          }}
        >
          <Square size={14} color={palette.ctaFg} />
          <Text style={{ color: palette.ctaFg, fontSize: 14, fontWeight: '600' }}>
            {recording ? 'Finish' : 'Start & Record'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
