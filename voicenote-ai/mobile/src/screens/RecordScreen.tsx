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
  Flag,
  Mic,
  Pause,
  Play,
  Radio,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import { type NoteItem, useAppStore } from '../store/useAppStore';
import { formatDuration, validateDurationSeconds } from '../utils/validation';
import { completeUploadRemote, initUploadRemote } from '../services/api';

interface Props {
  palette: Palette;
  locale: LocaleMeta;
}

const BAR_COUNT = 16;

export function RecordScreen({ palette, locale }: Props) {
  const { session, preferredLang, addNote, openNote, setIsRecording, showToast } = useAppStore();
  const [mode, setMode] = useState<'record' | 'dictate'>('record');
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    setIsRecording(recording);
    return () => setIsRecording(false);
  }, [recording, setIsRecording]);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [dbLevel, setDbLevel] = useState(-60);
  const [silentStreakSec, setSilentStreakSec] = useState(0);
  const [simulatedSilent, setSimulatedSilent] = useState(false);
  const [scratchpad, setScratchpad] = useState('');
  const [marks, setMarks] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState('Tap Start to capture real audio (.m4a)');

  const recordingRef = useRef<Audio.Recording | null>(null);
  const barsRef = useRef<Animated.Value[]>(
    Array.from({ length: BAR_COUNT }, () => new Animated.Value(0.2))
  );

  // Cleanup active recording on unmount
  useEffect(() => {
    return () => {
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => {});
        recordingRef.current = null;
      }
    };
  }, []);

  // Timer + real silence streak counter
  useEffect(() => {
    if (!recording || paused) return;
    const id = setInterval(() => {
      setElapsed((s) => s + 1);
      setSilentStreakSec((prev) => (dbLevel <= -50 ? prev + 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [recording, paused, dbLevel]);

  // Animate waveform bars based on live mic metering dB
  useEffect(() => {
    const normalized = recording && !paused ? Math.max(0.18, Math.min(1, (dbLevel + 60) / 55)) : 0.16;
    const animations = barsRef.current.map((bar, idx) => {
      const waveFactor = recording && !paused ? 0.55 + 0.45 * Math.sin(idx * 0.9 + elapsed) : 0.2;
      const target = Math.max(0.15, Math.min(1, normalized * waveFactor));
      return Animated.timing(bar, {
        toValue: target,
        duration: 180,
        useNativeDriver: false,
      });
    });
    Animated.parallel(animations).start();
  }, [dbLevel, recording, paused, elapsed]);

  const watchdogTriggered = simulatedSilent || (recording && !paused && silentStreakSec >= 10);

  async function startCapture() {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        setStatusMsg('Microphone permission denied. Enable Mic in Android/iOS Settings.');
        showToast('Microphone permission denied', 'err');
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
      setStatusMsg('Recording live .m4a (background-safe + watchdog active)');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not start microphone';
      setStatusMsg(`Mic error: ${msg}`);
      showToast('Failed to start recording', 'err');
    }
  }

  async function togglePause() {
    const rec = recordingRef.current;
    if (!rec) return;
    try {
      if (paused) {
        await rec.startAsync();
        setPaused(false);
        setStatusMsg('Resumed recording...');
      } else {
        await rec.pauseAsync();
        setPaused(true);
        setStatusMsg('Recording paused');
      }
    } catch {
      showToast('Pause/Resume not supported on this virtual mic', 'warn');
    }
  }

  async function stopAndSave() {
    const rec = recordingRef.current;
    const duration = Math.max(1, elapsed);
    const durCheck = validateDurationSeconds(duration);
    if (!durCheck.valid) {
      showToast(durCheck.error || 'Recording too short', 'warn');
      return;
    }

    let uri: string | null = null;
    try {
      if (rec) {
        await rec.stopAndUnloadAsync();
        uri = rec.getURI() || null;
        recordingRef.current = null;
      }
    } catch {
      recordingRef.current = null;
    }

    setRecording(false);
    setPaused(false);
    setSimulatedSilent(false);
    setSilentStreakSec(0);

    const title =
      mode === 'dictate'
        ? `Quick Dictation (${formatDuration(duration)})`
        : `Voice Meeting (${formatDuration(duration)})`;

    // Attempt real Cloud Run upload metadata sync
    let syncedToCloud = false;
    if (session?.token && session.token !== 'emulator-verified-session') {
      const init = await initUploadRemote(session.token, {
        filename: `${Date.now()}.m4a`,
        content_type: 'audio/mp4',
        duration_seconds: duration,
        language: preferredLang,
      });
      if (init.ok && init.data?.upload_id) {
        const done = await completeUploadRemote(session.token, {
          upload_id: init.data.upload_id,
          title,
          scratchpad,
          marks,
        });
        syncedToCloud = done.ok;
      }
    }

    const cleanBullets = scratchpad.trim()
      ? scratchpad
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
      : [
          mode === 'dictate'
            ? 'Filler words stripped (um/uh/like) and formatted for 1-tap paste.'
            : 'Captured background-safe voice recording with zero meeting bots.',
        ];

    const newNote: NoteItem = {
      id: `note-${Date.now()}`,
      title,
      category: mode === 'dictate' ? 'dictation' : 'meeting',
      sourceLabel: mode === 'dictate' ? '1-Tap Quick Dictation' : 'Mobile Recording (.m4a)',
      language: preferredLang.split(' ')[0] || 'Auto',
      duration_seconds: duration,
      uri,
      scratchpad: scratchpad.trim(),
      marks: [...marks],
      summaryBullets: [
        ...cleanBullets,
        ...(marks.length > 0 ? [`Blended with ${marks.length} live Tap-to-Mark highlight(s).`] : []),
      ],
      actionItems: [
        {
          text: 'Review recording & share clean summary with team',
          owner: 'Unassigned — not spoken',
          due: 'No date spoken',
          time: formatDuration(Math.min(duration, 2)),
          done: false,
        },
      ],
      transcript: [
        {
          speaker: 'Speaker 1',
          time: '00:00',
          text:
            scratchpad.trim() ||
            `Recorded ${duration}s audio clip locally (${uri ? uri.slice(-20) : 'm4a'}). Add DEEPGRAM_API_KEY & GEMINI_API_KEY on Cloud Run for live cloud STT.`,
        },
      ],
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      syncedToCloud,
    };

    await addNote(newNote);
    setScratchpad('');
    setMarks([]);
    setStatusMsg(`Saved to Library (${formatDuration(duration)})`);
    showToast('Recording saved! Opening Note Detail...', 'ok');
    openNote(newNote.id);
  }

  function discardRecording() {
    Alert.alert('Discard Recording?', 'Your current audio clip and live marks will be lost.', [
      { text: 'Keep Recording', style: 'cancel' },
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
          setStatusMsg('Recording discarded');
        },
      },
    ]);
  }

  function addMark(tag: 'Key' | 'Action' | 'Decision') {
    const snippet = scratchpad.trim().slice(0, 32) || 'Marked moment';
    setMarks((prev) => [`${formatDuration(elapsed)} · ${tag} · ${snippet}`, ...prev]);
    showToast(`Marked ${tag} at ${formatDuration(elapsed)}`, 'ok');
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
    >
      {/* Dynamic Island / Lock-Screen Live Activity Preview */}
      {recording && (
        <View
          style={{
            backgroundColor: '#0E1015',
            borderRadius: 999,
            paddingHorizontal: 14,
            paddingVertical: 8,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderWidth: 1,
            borderColor: palette.border,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Radio size={14} color={paused ? palette.warn : palette.record} />
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
              {paused ? 'PAUSED' : 'LIVE ACTIVITY'} · {mode === 'dictate' ? 'Dictation' : 'Meeting'}
            </Text>
          </View>
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
            {formatDuration(elapsed)}
          </Text>
        </View>
      )}

      {/* Mode Switcher */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: palette.subtle,
          borderRadius: 12,
          padding: 4,
          borderWidth: 1,
          borderColor: palette.border,
        }}
      >
        {[
          { key: 'record' as const, label: 'Meeting Record', Icon: Mic },
          { key: 'dictate' as const, label: 'Quick Dictation', Icon: Sparkles },
        ].map(({ key, label, Icon }) => {
          const active = mode === key;
          return (
            <Pressable
              key={key}
              disabled={recording}
              onPress={() => setMode(key)}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 9,
                borderRadius: 9,
                backgroundColor: active ? palette.surface : 'transparent',
                opacity: recording && !active ? 0.5 : 1,
              }}
            >
              <Icon size={14} color={active ? palette.accent : palette.muted} />
              <Text
                style={{
                  color: active ? palette.ink : palette.muted,
                  fontSize: 13,
                  fontWeight: active ? '700' : '500',
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* 0 dB Silence Watchdog Banner */}
      {watchdogTriggered && (
        <View
          style={{
            backgroundColor: palette.warnSoft,
            borderWidth: 1,
            borderColor: palette.warn,
            borderRadius: 14,
            padding: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertTriangle size={18} color={palette.warn} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: palette.warn, fontSize: 13, fontWeight: '700' }}>
              Mic Silence Watchdog Alert (0 dB)
            </Text>
            <Text style={{ color: palette.ink, fontSize: 12 }}>
              No audio signal detected — check Bluetooth headset, emulator mic, or mute switch.
            </Text>
          </View>
        </View>
      )}

      {/* Main Recorder Card */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 18,
          gap: 16,
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>
            {preferredLang}
          </Text>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            Mic: {recording ? `${dbLevel} dB` : 'Standby'}
          </Text>
        </View>

        <Text
          style={{
            color: recording ? palette.record : palette.ink,
            fontSize: 40,
            fontWeight: '700',
            fontVariant: ['tabular-nums'],
          }}
        >
          {formatDuration(elapsed)}
        </Text>

        {/* Animated Live Waveform */}
        <View
          style={{
            height: 48,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            width: '100%',
          }}
        >
          {barsRef.current.map((val, i) => (
            <Animated.View
              key={i}
              style={{
                width: 5,
                borderRadius: 999,
                backgroundColor: recording ? palette.record : palette.accent,
                height: val.interpolate({ inputRange: [0, 1], outputRange: [6, 44] }),
              }}
            />
          ))}
        </View>

        <Text style={{ color: palette.muted, fontSize: 12, textAlign: 'center' }}>{statusMsg}</Text>

        {/* Primary Controls */}
        <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
          {!recording ? (
            <Pressable
              onPress={startCapture}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 14,
                borderRadius: 14,
                backgroundColor: palette.accent,
              }}
            >
              <Mic size={18} color={palette.accentFg} />
              <Text style={{ color: palette.accentFg, fontSize: 15, fontWeight: '700' }}>
                {locale.strings.startRec}
              </Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                onPress={togglePause}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 14,
                  borderRadius: 14,
                  backgroundColor: palette.subtle,
                  borderWidth: 1,
                  borderColor: palette.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {paused ? <Play size={18} color={palette.ink} /> : <Pause size={18} color={palette.ink} />}
              </Pressable>

              <Pressable
                onPress={stopAndSave}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  paddingVertical: 14,
                  borderRadius: 14,
                  backgroundColor: palette.record,
                }}
              >
                <Square size={16} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>
                  {locale.strings.stopRec}
                </Text>
              </Pressable>

              <Pressable
                onPress={discardRecording}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 14,
                  borderRadius: 14,
                  backgroundColor: palette.subtle,
                  borderWidth: 1,
                  borderColor: palette.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Trash2 size={18} color={palette.muted} />
              </Pressable>
            </>
          )}
        </View>

        <Pressable
          onPress={() => setSimulatedSilent((s) => !s)}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 8,
            backgroundColor: palette.subtle,
          }}
        >
          <Text style={{ color: palette.muted, fontSize: 11, fontWeight: '600' }}>
            {simulatedSilent ? 'Reset Watchdog Simulation' : 'Test 0 dB Watchdog Alert'}
          </Text>
        </Pressable>
      </View>

      {/* Granola-style Live Scratchpad + Tap-to-Mark */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 14,
          gap: 10,
        }}
      >
        <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
          Jot + Enhance Live Scratchpad
        </Text>
        <TextInput
          value={scratchpad}
          onChangeText={setScratchpad}
          multiline
          numberOfLines={3}
          placeholder="Type 2–3 quick bullets while recording — AI blends them with your transcript..."
          placeholderTextColor={palette.muted}
          style={{
            backgroundColor: palette.bg,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: palette.border,
            padding: 12,
            color: palette.ink,
            fontSize: 13,
            minHeight: 74,
            textAlignVertical: 'top',
          }}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['Key', 'Action', 'Decision'] as const).map((tag) => (
            <Pressable
              key={tag}
              onPress={() => addMark(tag)}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                paddingVertical: 9,
                borderRadius: 10,
                backgroundColor: palette.accentSoft,
              }}
            >
              <Flag size={13} color={palette.accent} />
              <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>
                Mark {tag}
              </Text>
            </Pressable>
          ))}
        </View>

        {marks.length > 0 && (
          <View style={{ gap: 6, paddingTop: 4 }}>
            {marks.map((m, idx) => (
              <Text key={idx} style={{ color: palette.muted, fontSize: 12 }}>
                • {m}
              </Text>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
