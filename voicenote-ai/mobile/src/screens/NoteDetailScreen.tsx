import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Download,
  Edit3,
  Link as LinkIcon,
  Play,
  Share2,
  Sparkles,
  Square,
  Square as EmptyBox,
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

export function NoteDetailScreen({ note, palette }: Props) {
  const { session, closeNote, updateNote, toggleActionItem, showToast } = useAppStore();
  const [tab, setTab] = useState<'summary' | 'transcript' | 'rewrite' | 'export'>('summary');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(note.title);
  const [titleError, setTitleError] = useState<string | null>(null);

  // Audio player state
  const [playing, setPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);

  // Rewrite & Export state
  const [rewriteStyle, setRewriteStyle] = useState<'email' | 'clean' | 'slack' | 'linkedin'>('email');
  const [exportFormat, setExportFormat] = useState<'srt' | 'md' | 'txt' | 'json'>('srt');
  const [shareUrl, setShareUrl] = useState<string | null>(note.shareUrl || null);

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
    showToast('Title updated', 'ok');
  }

  async function togglePlay() {
    try {
      if (playing) {
        await soundRef.current?.pauseAsync().catch(() => {});
        setPlaying(false);
        return;
      }
      if (!note.uri) {
        showToast('Starter/imported note has no local .m4a — record a voice note to play audio.', 'warn');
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
            setPositionSec(Math.floor((st.positionMillis || 0) / 1000));
            if (st.didJustFinish) {
              setPlaying(false);
              setPositionSec(0);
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
      showToast('Could not play audio file.', 'err');
    }
  }

  async function cycleSpeed() {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    if (soundRef.current) {
      await soundRef.current.setRateAsync(SPEEDS[nextIdx], true).catch(() => {});
    }
  }

  function buildRewrite(): string {
    const bullets = note.summaryBullets.map((b) => `• ${b}`).join('\n');
    if (rewriteStyle === 'email') {
      return `Subject: Recap — ${note.title}\n\nHi team,\n\nHere are the verified takeaways from "${note.title}":\n${bullets}\n\nNext steps:\n${note.actionItems.map((a) => `- ${a.text} (${a.owner})`).join('\n')}\n\nBest,\nSent via VoiceNote AI`;
    }
    if (rewriteStyle === 'clean') {
      return `${note.scratchpad || note.transcript.map((t) => t.text).join(' ')}\n\n(Clean Dictation: fillers stripped, punctuation restored, ready to paste.)`;
    }
    if (rewriteStyle === 'slack') {
      return `*${note.title}* (${formatDuration(note.duration_seconds)})\n${bullets}`;
    }
    return `Key insight from "${note.title}":\n\n${note.summaryBullets[0] || note.scratchpad}\n\n#VoiceNoteAI #Productivity`;
  }

  function buildExport(): string {
    if (exportFormat === 'srt') {
      return note.transcript
        .map(
          (t, i) =>
            `${i + 1}\n00:${t.time},000 --> 00:${t.time},999\n${t.speaker}: ${t.text}`
        )
        .join('\n\n');
    }
    if (exportFormat === 'md') {
      return `# ${note.title}\n\n**Source:** ${note.sourceLabel} · **Language:** ${note.language}\n\n## Summary\n${note.summaryBullets.map((b) => `- ${b}`).join('\n')}\n\n## Transcript\n${note.transcript.map((t) => `- **[${t.time}] ${t.speaker}:** ${t.text}`).join('\n')}`;
    }
    if (exportFormat === 'txt') {
      return `${note.title}\n${'='.repeat(24)}\n${note.transcript.map((t) => `[${t.time}] ${t.speaker}: ${t.text}`).join('\n')}`;
    }
    return JSON.stringify(
      {
        id: note.id,
        title: note.title,
        language: note.language,
        duration_seconds: note.duration_seconds,
        summary: note.summaryBullets,
        action_items: note.actionItems,
        transcript: note.transcript,
      },
      null,
      2
    );
  }

  async function handleCreateShareLink() {
    const res = await createShareLinkRemote(session?.token || null, note.id);
    const link =
      res.ok && res.data?.share_url
        ? res.data.share_url
        : `${WEB_URL}/s/${note.id.slice(0, 12)}`;
    setShareUrl(link);
    await updateNote(note.id, { shareUrl: link });
    showToast('View-only share link ready', 'ok');
    await Share.share({
      title: note.title,
      message: `${note.title} — View-only VoiceNote AI recap:\n${link}`,
    }).catch(() => {});
  }

  const pct =
    note.duration_seconds > 0
      ? Math.min(100, Math.round((positionSec / note.duration_seconds) * 100))
      : 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
    >
      {/* Top Bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable
          onPress={closeNote}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 10,
            paddingVertical: 7,
            borderRadius: 10,
            backgroundColor: palette.subtle,
          }}
        >
          <ArrowLeft size={16} color={palette.ink} />
          <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>Library</Text>
        </Pressable>

        <Pressable
          onPress={() => setEditingTitle((e) => !e)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 7,
            borderRadius: 10,
            backgroundColor: palette.subtle,
          }}
        >
          <Edit3 size={14} color={palette.muted} />
          <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>Rename</Text>
        </Pressable>
      </View>

      {/* Title & Metadata */}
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
                backgroundColor: palette.surface,
                borderWidth: 1.5,
                borderColor: titleError ? palette.record : palette.accent,
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 9,
                color: palette.ink,
                fontSize: 15,
              }}
            />
            <Pressable
              onPress={saveTitle}
              style={{
                backgroundColor: palette.accent,
                borderRadius: 10,
                paddingHorizontal: 14,
                justifyContent: 'center',
              }}
            >
              <Check size={18} color={palette.accentFg} />
            </Pressable>
          </View>
          {titleError && <Text style={{ color: palette.record, fontSize: 12 }}>{titleError}</Text>}
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          <Text style={{ color: palette.ink, fontSize: 20, fontWeight: '700' }}>{note.title}</Text>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            {note.sourceLabel} · {note.language} · {formatDuration(note.duration_seconds)}
          </Text>
        </View>
      )}

      {/* Interactive Audio Player */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Pressable
          onPress={togglePlay}
          style={{
            width: 40,
            height: 40,
            borderRadius: 999,
            backgroundColor: playing ? palette.record : palette.cta,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {playing ? (
            <Square size={15} color="#FFFFFF" />
          ) : (
            <Play size={16} color={palette.ctaFg} />
          )}
        </Pressable>

        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ height: 5, borderRadius: 999, backgroundColor: palette.subtle, overflow: 'hidden' }}>
            <View
              style={{
                width: `${pct}%`,
                height: '100%',
                backgroundColor: palette.accent,
                borderRadius: 999,
              }}
            />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: palette.muted, fontSize: 11 }}>{formatDuration(positionSec)}</Text>
            <Text style={{ color: palette.muted, fontSize: 11 }}>
              {formatDuration(note.duration_seconds)}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={cycleSpeed}
          style={{
            paddingHorizontal: 9,
            paddingVertical: 5,
            borderRadius: 8,
            backgroundColor: palette.subtle,
          }}
        >
          <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '700' }}>
            {SPEEDS[speedIdx]}×
          </Text>
        </Pressable>
      </View>

      {/* 4-Tab Bar */}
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
        {(
          [
            ['summary', 'Summary'],
            ['transcript', 'Transcript'],
            ['rewrite', 'Rewrite'],
            ['export', 'Export'],
          ] as const
        ).map(([k, label]) => {
          const active = tab === k;
          return (
            <Pressable
              key={k}
              onPress={() => setTab(k)}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: 9,
                backgroundColor: active ? palette.surface : 'transparent',
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  color: active ? palette.ink : palette.muted,
                  fontSize: 12,
                  fontWeight: active ? '700' : '500',
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Tab Content */}
      {tab === 'summary' && (
        <View
          style={{
            backgroundColor: palette.surface,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: palette.border,
            padding: 16,
            gap: 14,
          }}
        >
          {note.scratchpad ? (
            <View
              style={{
                backgroundColor: palette.accentSoft,
                borderRadius: 10,
                padding: 10,
                gap: 4,
              }}
            >
              <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '700' }}>
                BLENDED WITH YOUR LIVE SCRATCHPAD
              </Text>
              <Text style={{ color: palette.ink, fontSize: 12 }}>{note.scratchpad}</Text>
            </View>
          ) : null}

          <View style={{ gap: 8 }}>
            <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
              Quote-Verified Takeaways
            </Text>
            {note.summaryBullets.map((b, i) => (
              <Text key={i} style={{ color: palette.ink, fontSize: 13, lineHeight: 19 }}>
                • {b}
              </Text>
            ))}
          </View>

          <View style={{ gap: 8 }}>
            <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
              Action Items (Grounded)
            </Text>
            {note.actionItems.map((a, idx) => (
              <Pressable
                key={idx}
                onPress={() => toggleActionItem(note.id, idx)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: 10,
                  borderRadius: 10,
                  backgroundColor: palette.bg,
                }}
              >
                {a.done ? (
                  <CheckSquare size={17} color={palette.ok} />
                ) : (
                  <EmptyBox size={17} color={palette.muted} />
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      color: palette.ink,
                      fontSize: 13,
                      textDecorationLine: a.done ? 'line-through' : 'none',
                    }}
                  >
                    {a.text}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 11 }}>
                    {a.owner} · {a.due} · [{a.time}]
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {tab === 'transcript' && (
        <View style={{ gap: 10 }}>
          {note.transcript.map((t, i) => (
            <View
              key={i}
              style={{
                backgroundColor: palette.surface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: palette.border,
                padding: 14,
                gap: 6,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700' }}>
                  {t.speaker}
                </Text>
                <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
                  {t.time}
                </Text>
              </View>
              <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>{t.text}</Text>
            </View>
          ))}
        </View>
      )}

      {tab === 'rewrite' && (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(
              [
                ['email', 'Follow-Up Email'],
                ['clean', 'Clean Dictation'],
                ['slack', 'Slack / WhatsApp'],
                ['linkedin', 'LinkedIn Post'],
              ] as const
            ).map(([k, label]) => {
              const active = rewriteStyle === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => setRewriteStyle(k)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    backgroundColor: active ? palette.accent : palette.subtle,
                  }}
                >
                  <Text
                    style={{
                      color: active ? palette.accentFg : palette.ink,
                      fontSize: 12,
                      fontWeight: '600',
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View
            style={{
              backgroundColor: palette.surface,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: palette.border,
              padding: 14,
            }}
          >
            <Text style={{ color: palette.ink, fontSize: 13, lineHeight: 20 }}>
              {buildRewrite()}
            </Text>
          </View>

          <Pressable
            onPress={() =>
              Share.share({ title: note.title, message: buildRewrite() }).catch(() => {})
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: palette.accent,
              borderRadius: 12,
              paddingVertical: 13,
            }}
          >
            <Share2 size={16} color={palette.accentFg} />
            <Text style={{ color: palette.accentFg, fontSize: 14, fontWeight: '700' }}>
              Share / Copy Rewrite
            </Text>
          </Pressable>
        </View>
      )}

      {tab === 'export' && (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['srt', 'md', 'txt', 'json'] as const).map((fmt) => {
              const active = exportFormat === fmt;
              return (
                <Pressable
                  key={fmt}
                  onPress={() => setExportFormat(fmt)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 10,
                    alignItems: 'center',
                    backgroundColor: active ? palette.accent : palette.subtle,
                  }}
                >
                  <Text
                    style={{
                      color: active ? palette.accentFg : palette.ink,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    .{fmt.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View
            style={{
              backgroundColor: palette.surface,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: palette.border,
              padding: 14,
            }}
          >
            <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>
              {buildExport()}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable
              onPress={() =>
                Share.share({ title: `${note.title}.${exportFormat}`, message: buildExport() }).catch(
                  () => {}
                )
              }
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: palette.subtle,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 12,
                paddingVertical: 12,
              }}
            >
              <Download size={15} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700' }}>
                Export .{exportFormat.toUpperCase()}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleCreateShareLink}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: palette.accent,
                borderRadius: 12,
                paddingVertical: 12,
              }}
            >
              <LinkIcon size={15} color={palette.accentFg} />
              <Text style={{ color: palette.accentFg, fontSize: 13, fontWeight: '700' }}>
                Public Share Link
              </Text>
            </Pressable>
          </View>

          {shareUrl && (
            <View
              style={{
                backgroundColor: palette.okSoft,
                borderRadius: 10,
                padding: 10,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Sparkles size={14} color={palette.ok} />
              <Text style={{ flex: 1, color: palette.ok, fontSize: 12 }}>{shareUrl}</Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}
