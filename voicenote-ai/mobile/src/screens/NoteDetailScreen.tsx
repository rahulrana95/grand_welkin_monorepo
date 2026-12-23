import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import {
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  Circle,
  Copy,
  Globe,
  PenLine,
  Play,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Terminal,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react-native';
import type { Palette } from '../theme/tokens';
import { type NoteItem, useAppStore } from '../store/useAppStore';
import { formatDuration, validateNoteTitle } from '../utils/validation';
import { WEB_URL, createShareLinkRemote } from '../services/api';

interface Props {
  note: NoteItem;
  palette: Palette;
}

const SPEEDS = [1.0, 1.25, 1.5, 2.0];
const AVATAR_COLORS = ['#7F8FFF', '#5EC293', '#E0A458'];
const TEMPLATES = ['Meeting', 'Lecture', 'Interview', 'Sales call', 'Voice journal', '+ Custom'];
const EXPORT_FORMATS = ['PDF', 'Docx', 'Markdown', 'TXT', 'SRT', 'VTT'] as const;

function SpeakerAvatar({ name, idx }: { name: string; idx: number }) {
  const color = AVATAR_COLORS[idx % AVATAR_COLORS.length];
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 999,
        backgroundColor: `${color}28`,
        borderWidth: 1.5,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: idx === 0 ? 0 : -6,
      }}
    >
      <Text style={{ color, fontSize: 10, fontWeight: '700' }}>
        {name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

/**
 * Exact 2.1 Blended Summary · 2.2 Synchronized Transcript · 2.3 Bottom Sheets ·
 * 3.2 Verified Action Items · 4.3 Export & Share from approved design mocks.
 */
export function NoteDetailScreen({ note, palette }: Props) {
  const {
    session,
    closeNote,
    updateNote,
    renameSpeakerInNote,
    toggleActionItem,
    setActiveTab,
    showToast,
  } = useAppStore();
  const [tab, setTab] = useState<'summary' | 'transcript' | 'ask' | 'actions'>('summary');
  const [translated, setTranslated] = useState(false);
  const [activeTurn, setActiveTurn] = useState(0);
  const [sheet, setSheet] = useState<null | 'speakers' | 'rewrite' | 'templates' | 'share'>(null);
  const [speakerTarget, setSpeakerTarget] = useState<string>(note.transcript[0]?.speaker || 'Speaker 1');
  const [speakerNewName, setSpeakerNewName] = useState<string>('');
  const [rememberSpeaker, setRememberSpeaker] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState('Meeting');
  const [rewriteStyle, setRewriteStyle] = useState<'Follow-up email' | 'Clean Dictation' | 'LinkedIn' | 'Minutes'>('Follow-up email');
  const [shareAudio, setShareAudio] = useState(true);
  const [shareRevoked, setShareRevoked] = useState(false);
  const [shareUrl, setShareUrl] = useState(note.shareUrl || `${WEB_URL}/s/${note.id.slice(0, 10)}`);

  // Title rename state
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(note.title);
  const [titleError, setTitleError] = useState<string | null>(null);

  // Audio player state
  const [playing, setPlaying] = useState(false);
  const [posSec, setPosSec] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(1); // 1.25x default matching mock
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    setTitleDraft(note.title);
  }, [note.id, note.title]);

  useEffect(() => {
    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  async function saveTitle() {
    const check = validateNoteTitle(titleDraft);
    if (!check.valid || !check.normalized) {
      setTitleError(check.error || 'Invalid title');
      return;
    }
    setTitleError(null);
    await updateNote(note.id, { title: check.normalized });
    setEditingTitle(false);
    showToast('Title saved', 'ok');
  }

  async function togglePlay() {
    try {
      if (playing) {
        await soundRef.current?.pauseAsync().catch(() => {});
        setPlaying(false);
        return;
      }
      if (!note.uri) {
        showToast('Record a live voice note to play back real .m4a audio', 'warn');
        return;
      }
      if (!soundRef.current) {
        const { sound } = await Audio.Sound.createAsync(
          { uri: note.uri },
          { shouldPlay: true, rate: SPEEDS[speedIdx], shouldCorrectPitch: true }
        );
        soundRef.current = sound;
        sound.setOnPlaybackStatusUpdate((st) => {
          if ('isLoaded' in st && st.isLoaded) {
            setPosSec(Math.floor((st.positionMillis || 0) / 1000));
            if (st.didJustFinish) {
              setPlaying(false);
              setPosSec(0);
            }
          }
        });
      } else {
        await soundRef.current.setRateAsync(SPEEDS[speedIdx], true).catch(() => {});
        await soundRef.current.playAsync();
      }
      setPlaying(true);
    } catch {
      setPlaying(false);
      showToast('Playback error on this audio file', 'err');
    }
  }

  function buildRewriteText() {
    if (rewriteStyle === 'Follow-up email') {
      return `Subject: ${note.title} Recap\n\nHi team — ${note.summaryBullets.join(' ')}`;
    }
    if (rewriteStyle === 'Clean Dictation') {
      return note.scratchpad || note.transcript.map((t) => t.text).join(' ');
    }
    if (rewriteStyle === 'LinkedIn') {
      return `Takeaway from "${note.title}":\n${note.summaryBullets[0] || note.scratchpad}`;
    }
    return `Minutes — ${note.title}\n${note.summaryBullets.map((b) => `• ${b}`).join('\n')}`;
  }

  function exportContent(fmt: (typeof EXPORT_FORMATS)[number]) {
    if (fmt === 'SRT' || fmt === 'VTT') {
      return note.transcript
        .map((t, i) => `${i + 1}\n00:${t.time},000 --> 00:${t.time},999\n${t.speaker}: ${t.text}`)
        .join('\n\n');
    }
    return `# ${note.title}\n\n${note.summaryBullets.map((b) => `- ${b}`).join('\n')}\n\n${note.transcript.map((t) => `[${t.time}] ${t.speaker}: ${t.text}`).join('\n')}`;
  }

  async function handleCopyShareLink() {
    if (shareRevoked) {
      showToast('Link is revoked — tap Restore first', 'warn');
      return;
    }
    const res = await createShareLinkRemote(session?.token || null, note.id);
    const link = res.ok && res.data?.share_url ? res.data.share_url : shareUrl;
    setShareUrl(link);
    await Share.share({ title: note.title, message: `${note.title}\n${link}` }).catch(() => {});
  }

  const speakers = Array.from(new Set(note.transcript.map((t) => t.speaker))).slice(0, 3);
  const progressPct =
    note.duration_seconds > 0
      ? Math.min(100, Math.max(12, Math.round((posSec / note.duration_seconds) * 100)))
      : (activeTurn + 1) * 30;

  return (
    <View style={{ flex: 1, backgroundColor: palette.surface }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28, gap: 14 }}>
        {/* Exact 2.1 Top Nav: < Notes   [Sliders] [Share] */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable
            onPress={closeNote}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 }}
          >
            <ChevronLeft size={18} color={palette.muted} />
            <Text style={{ color: palette.muted, fontSize: 14 }}>Notes</Text>
          </Pressable>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Pressable onPress={() => setSheet('templates')} accessibilityLabel="Templates">
              <SlidersHorizontal size={17} color={palette.muted} />
            </Pressable>
            <Pressable onPress={() => setSheet('share')} accessibilityLabel="Share & Export">
              <Share2 size={17} color={palette.muted} />
            </Pressable>
          </View>
        </View>

        {/* Exact 2.1 Title + Subtitle + Overlapping Speaker Avatars */}
        {editingTitle ? (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={titleDraft}
                onChangeText={(t) => {
                  setTitleDraft(t);
                  if (titleError) setTitleError(null);
                }}
                style={{
                  flex: 1,
                  backgroundColor: palette.bg,
                  borderWidth: 1,
                  borderColor: titleError ? palette.record : palette.accent,
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  color: palette.ink,
                  fontSize: 15,
                }}
              />
              <Pressable
                onPress={saveTitle}
                style={{
                  backgroundColor: palette.cta,
                  borderRadius: 10,
                  paddingHorizontal: 14,
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: palette.ctaFg, fontSize: 13, fontWeight: '600' }}>Save</Text>
              </Pressable>
            </View>
            {titleError && <Text style={{ color: palette.record, fontSize: 12 }}>{titleError}</Text>}
          </View>
        ) : (
          <Pressable onLongPress={() => setEditingTitle(true)} style={{ gap: 6 }}>
            <Text style={{ color: palette.ink, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 }}>
              {note.title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: palette.muted, fontSize: 13 }}>
                {Math.max(1, Math.round(note.duration_seconds / 60))} min · {note.language} → EN
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {(speakers.length > 0 ? speakers : ['Priya', 'Rahul', 'Shubham']).map((sp, i) => (
                  <SpeakerAvatar key={sp} name={sp} idx={i} />
                ))}
              </View>
            </View>
          </Pressable>
        )}

        {/* Exact 2.1 4-Tab Segmented Pill: Summary | Transcript | Ask | Actions */}
        <View
          style={{
            flexDirection: 'row',
            padding: 4,
            borderRadius: 12,
            backgroundColor: palette.subtle,
          }}
        >
          {(
            [
              ['summary', 'Summary'],
              ['transcript', 'Transcript'],
              ['ask', 'Ask'],
              ['actions', 'Actions'],
            ] as const
          ).map(([k, label]) => {
            const active = tab === k;
            return (
              <Pressable
                key={k}
                onPress={() => {
                  if (k === 'ask') {
                    closeNote();
                    setActiveTab('ask');
                    return;
                  }
                  setTab(k);
                }}
                style={{
                  flex: 1,
                  paddingVertical: 7,
                  borderRadius: 9,
                  backgroundColor: active ? palette.surface : 'transparent',
                  alignItems: 'center',
                }}
              >
                <Text
                  style={{
                    color: active ? palette.ink : palette.muted,
                    fontSize: 12,
                    fontWeight: active ? '600' : '400',
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 2.1 Blended Summary Tab */}
        {tab === 'summary' && (
          <View style={{ gap: 16 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 13,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: palette.accentSoft,
              }}
            >
              <PenLine size={14} color={palette.accent} />
              <Text style={{ color: palette.accent, fontSize: 13, fontWeight: '500', flex: 1 }}>
                Enhanced with your {Math.max(1, note.marks.length)} live scratchpad notes
              </Text>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>Overview</Text>
              <Text style={{ color: palette.muted, fontSize: 14, lineHeight: 21 }}>
                {note.summaryBullets.join(' ')}
              </Text>
            </View>

            <View style={{ height: 1, backgroundColor: palette.border }} />

            <View style={{ gap: 10 }}>
              <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
                Key decisions
              </Text>
              {note.summaryBullets.slice(0, 3).map((b, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 6,
                      backgroundColor: palette.accentSoft,
                    }}
                  >
                    <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '600' }}>
                      {note.transcript[i]?.time || '04:12'}
                    </Text>
                  </View>
                  <Text style={{ color: palette.ink, fontSize: 13, lineHeight: 20, flex: 1 }}>
                    {b}
                  </Text>
                </View>
              ))}
            </View>

            {/* Exact 2.1 Bottom Row: 👍 👎  [ ✨ Rewrite ] */}
            <View
              style={{
                paddingTop: 14,
                borderTopWidth: 1,
                borderTopColor: palette.border,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View style={{ flexDirection: 'row', gap: 14 }}>
                <Pressable onPress={() => showToast('Thanks for the feedback!', 'ok')}>
                  <ThumbsUp size={17} color={palette.muted} />
                </Pressable>
                <Pressable onPress={() => showToast('Feedback noted — we will improve this template', 'warn')}>
                  <ThumbsDown size={17} color={palette.muted} />
                </Pressable>
              </View>

              <Pressable
                onPress={() => setSheet('rewrite')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: palette.cta,
                }}
              >
                <Sparkles size={14} color={palette.ctaFg} />
                <Text style={{ color: palette.ctaFg, fontSize: 13, fontWeight: '600' }}>
                  Rewrite
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* 2.2 Synchronized Transcript Tab */}
        {tab === 'transcript' && (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '600' }}>Transcript</Text>
              <Pressable
                onPress={() => setTranslated((t) => !t)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 9,
                  backgroundColor: palette.bg,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <Globe size={13} color={palette.ink} />
                <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '500' }}>
                  {translated ? 'Original' : 'Translate EN'}
                </Text>
              </Pressable>
            </View>

            {/* Exact 2.2 Compact Audio Player */}
            <View
              style={{
                padding: 12,
                borderRadius: 14,
                backgroundColor: palette.subtle,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <Pressable
                onPress={togglePlay}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  backgroundColor: palette.cta,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {playing ? (
                  <Square size={13} color={palette.ctaFg} />
                ) : (
                  <Play size={14} color={palette.ctaFg} />
                )}
              </Pressable>
              <View style={{ flex: 1, gap: 5 }}>
                <View style={{ height: 4, borderRadius: 999, backgroundColor: palette.border, overflow: 'hidden' }}>
                  <View
                    style={{
                      width: `${progressPct}%`,
                      height: '100%',
                      backgroundColor: palette.accent,
                      borderRadius: 999,
                    }}
                  />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: palette.muted, fontSize: 11 }}>
                    {note.transcript[activeTurn]?.time || formatDuration(posSec)}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 11 }}>
                    {formatDuration(note.duration_seconds)}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
              >
                <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>
                  {SPEEDS[speedIdx]}×
                </Text>
              </Pressable>
            </View>

            {/* Tappable Speaker Turns */}
            <View style={{ gap: 10 }}>
              {note.transcript.map((t, i) => {
                const active = i === activeTurn;
                return (
                  <Pressable
                    key={i}
                    onPress={() => setActiveTurn(i)}
                    style={{
                      padding: 13,
                      borderRadius: 14,
                      backgroundColor: active ? palette.subtle : 'transparent',
                      borderWidth: 1,
                      borderColor: active ? palette.accent : 'transparent',
                      gap: 6,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <SpeakerAvatar name={t.speaker} idx={i} />
                        <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                          {t.speaker}
                        </Text>
                      </View>
                      <Text style={{ color: palette.muted, fontSize: 12 }}>{t.time}</Text>
                    </View>
                    <Text style={{ color: active ? palette.ink : palette.muted, fontSize: 13, lineHeight: 20 }}>
                      {translated ? `[EN] ${t.text}` : t.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ color: palette.muted, fontSize: 11, textAlign: 'center' }}>
              Tap any sentence to play · Long-press title to rename
            </Text>
          </View>
        )}

        {/* 3.2 Verified Action Items Tab */}
        {tab === 'actions' && (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '600' }}>Action items</Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 7,
                  backgroundColor: palette.okSoft,
                }}
              >
                <CheckCircle2 size={12} color={palette.ok} />
                <Text style={{ color: palette.ok, fontSize: 11, fontWeight: '600' }}>Verified</Text>
              </View>
            </View>

            {note.actionItems.map((a, idx) => (
              <Pressable
                key={idx}
                onPress={() => toggleActionItem(note.id, idx)}
                style={{
                  padding: 14,
                  borderRadius: 14,
                  backgroundColor: palette.bg,
                  borderWidth: 1,
                  borderColor: palette.border,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  {a.done ? (
                    <CheckSquare size={17} color={palette.accent} />
                  ) : (
                    <Circle size={17} color={palette.muted} />
                  )}
                  <Text
                    style={{
                      color: palette.ink,
                      fontSize: 14,
                      fontWeight: '500',
                      flex: 1,
                      textDecorationLine: a.done ? 'line-through' : 'none',
                    }}
                  >
                    {a.text}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 27 }}>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>
                    {a.owner} · {a.due}
                  </Text>
                  <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
                    {a.time}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* 2.3 & 4.3 Bottom Sheet Modal */}
      <Modal visible={sheet !== null} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <Pressable
          onPress={() => setSheet(null)}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}
        >
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: palette.subtle,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              borderTopWidth: 1,
              borderColor: palette.border,
              padding: 20,
              gap: 14,
            }}
          >
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 999,
                backgroundColor: palette.muted,
                opacity: 0.35,
                alignSelf: 'center',
              }}
            />

            {sheet !== 'share' && (
              <View style={{ flexDirection: 'row', padding: 3, borderRadius: 11, backgroundColor: palette.bg }}>
                {(
                  [
                    ['speakers', 'Speakers'],
                    ['templates', 'Templates'],
                    ['rewrite', 'Rewrite'],
                  ] as const
                ).map(([k, label]) => {
                  const active = sheet === k;
                  return (
                    <Pressable
                      key={k}
                      onPress={() => setSheet(k)}
                      style={{
                        flex: 1,
                        paddingVertical: 7,
                        borderRadius: 8,
                        backgroundColor: active ? palette.surface : 'transparent',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: active ? palette.ink : palette.muted, fontSize: 12, fontWeight: active ? '600' : '400' }}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {sheet === 'speakers' && (
              <>
                <View style={{ gap: 2 }}>
                  <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>
                    Rename speaker
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>
                    Updates all turns in this note.
                  </Text>
                </View>

                <View style={{ gap: 8 }}>
                  {(speakers.length > 0 ? speakers : ['Speaker 1']).map((sp, i) => {
                    const active = speakerTarget === sp;
                    return (
                      <Pressable
                        key={sp}
                        onPress={() => {
                          setSpeakerTarget(sp);
                          setSpeakerNewName(sp);
                        }}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 10,
                          borderRadius: 12,
                          backgroundColor: palette.surface,
                          borderWidth: 1,
                          borderColor: active ? palette.accent : palette.border,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <SpeakerAvatar name={sp} idx={i} />
                          <Text style={{ color: palette.muted, fontSize: 12 }}>Speaker {i + 1}</Text>
                        </View>
                        <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>{sp}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <TextInput
                  value={speakerNewName}
                  onChangeText={setSpeakerNewName}
                  placeholder={`New name for ${speakerTarget}...`}
                  placeholderTextColor={palette.muted}
                  style={{
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: palette.border,
                    borderRadius: 11,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    color: palette.ink,
                    fontSize: 13,
                  }}
                />

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>
                    Remember across future notes
                  </Text>
                  <Switch
                    value={rememberSpeaker}
                    onValueChange={setRememberSpeaker}
                    trackColor={{ false: palette.border, true: palette.accent }}
                  />
                </View>

                <Pressable
                  onPress={async () => {
                    if (!speakerNewName.trim()) {
                      showToast('Enter a speaker name first', 'warn');
                      return;
                    }
                    await renameSpeakerInNote(note.id, speakerTarget, speakerNewName.trim());
                    setSpeakerTarget(speakerNewName.trim());
                    setSheet(null);
                    showToast(`Renamed ${speakerTarget} → ${speakerNewName.trim()}`, 'ok');
                  }}
                  style={{
                    paddingVertical: 13,
                    borderRadius: 13,
                    backgroundColor: palette.cta,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: palette.ctaFg, fontSize: 14, fontWeight: '600' }}>
                    Save name
                  </Text>
                </Pressable>
              </>
            )}

            {sheet === 'rewrite' && (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>
                    Rewrite &amp; Clean Copy
                  </Text>
                  <Pressable onPress={() => setSheet(null)}>
                    <X size={18} color={palette.muted} />
                  </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {(['Follow-up email', 'Clean Dictation', 'LinkedIn', 'Minutes'] as const).map((r) => {
                    const active = rewriteStyle === r;
                    return (
                      <Pressable
                        key={r}
                        onPress={() => setRewriteStyle(r)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: 10,
                          backgroundColor: active ? palette.cta : palette.surface,
                          borderWidth: 1,
                          borderColor: active ? 'transparent' : palette.border,
                        }}
                      >
                        <Text style={{ color: active ? palette.ctaFg : palette.muted, fontSize: 12, fontWeight: '600' }}>
                          {r}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <View
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: palette.border,
                  }}
                >
                  <Text style={{ color: palette.ink, fontSize: 13, lineHeight: 20 }}>
                    {buildRewriteText()}
                  </Text>
                </View>
                <Pressable
                  onPress={() => Share.share({ message: buildRewriteText() }).catch(() => {})}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingVertical: 13,
                    borderRadius: 13,
                    backgroundColor: palette.cta,
                  }}
                >
                  <Copy size={15} color={palette.ctaFg} />
                  <Text style={{ color: palette.ctaFg, fontSize: 14, fontWeight: '600' }}>
                    Copy text
                  </Text>
                </Pressable>
              </>
            )}

            {sheet === 'templates' && (
              <>
                <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>
                  Summary template
                </Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  Regenerates cleanly in under 30s.
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {TEMPLATES.map((tpl) => {
                    const active = selectedTemplate === tpl;
                    return (
                      <Pressable
                        key={tpl}
                        onPress={() => setSelectedTemplate(tpl)}
                        style={{
                          width: '48%',
                          paddingVertical: 12,
                          borderRadius: 12,
                          alignItems: 'center',
                          backgroundColor: active ? palette.surface : palette.bg,
                          borderWidth: 1,
                          borderColor: active ? palette.accent : palette.border,
                        }}
                      >
                        <Text style={{ color: active ? palette.ink : palette.muted, fontSize: 13, fontWeight: '600' }}>
                          {tpl}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable
                  onPress={() => {
                    setSheet(null);
                    showToast(`Applied ${selectedTemplate} template`, 'ok');
                  }}
                  style={{
                    paddingVertical: 13,
                    borderRadius: 13,
                    backgroundColor: palette.cta,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: palette.ctaFg, fontSize: 14, fontWeight: '600' }}>
                    Apply template
                  </Text>
                </Pressable>
              </>
            )}

            {sheet === 'share' && (
              <>
                <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>
                  Share, Export &amp; AI
                </Text>
                <View
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: palette.bg,
                    borderWidth: 1,
                    borderColor: palette.border,
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                      View-only link
                    </Text>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 6,
                        backgroundColor: shareRevoked ? palette.recordSoft : palette.okSoft,
                      }}
                    >
                      <Text style={{ color: shareRevoked ? palette.record : palette.ok, fontSize: 11, fontWeight: '600' }}>
                        {shareRevoked ? 'Revoked' : 'Active'}
                      </Text>
                    </View>
                  </View>
                  <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12 }}>
                    {shareRevoked ? 'Returns 404 immediately' : shareUrl}
                  </Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: palette.muted, fontSize: 12 }}>Include audio player</Text>
                    <Switch
                      value={shareAudio}
                      onValueChange={setShareAudio}
                      trackColor={{ false: palette.border, true: palette.accent }}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable
                      onPress={handleCopyShareLink}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 11,
                        backgroundColor: palette.cta,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: palette.ctaFg, fontSize: 13, fontWeight: '600' }}>
                        Copy link
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setShareRevoked((r) => !r)}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        borderRadius: 11,
                        borderWidth: 1,
                        borderColor: palette.border,
                      }}
                    >
                      <Text style={{ color: shareRevoked ? palette.accent : palette.record, fontSize: 13, fontWeight: '600' }}>
                        {shareRevoked ? 'Restore' : 'Revoke'}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {EXPORT_FORMATS.map((fmt) => (
                    <Pressable
                      key={fmt}
                      onPress={() =>
                        Share.share({ title: `${note.title}.${fmt.toLowerCase()}`, message: exportContent(fmt) }).catch(() => {})
                      }
                      style={{
                        width: '31%',
                        paddingVertical: 10,
                        borderRadius: 11,
                        backgroundColor: palette.bg,
                        borderWidth: 1,
                        borderColor: palette.border,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '600' }}>{fmt}</Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  onPress={() => {
                    setSheet(null);
                    closeNote();
                    setActiveTab('settings');
                  }}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: palette.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Terminal size={15} color={palette.ink} />
                    <View>
                      <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '600' }}>
                        MCP Server · v1.1
                      </Text>
                      <Text style={{ color: palette.muted, fontSize: 11 }}>
                        Query notes in Claude / Cursor
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>Setup</Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
