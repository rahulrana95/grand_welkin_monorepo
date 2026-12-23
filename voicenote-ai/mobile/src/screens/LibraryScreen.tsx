import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Audio } from 'expo-av';
import {
  CheckCircle2,
  Cloud,
  Download,
  FileAudio,
  MessageSquare,
  Mic,
  Play,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import { type NoteCategory, type NoteItem, useAppStore } from '../store/useAppStore';
import { formatDuration } from '../utils/validation';

interface Props {
  palette: Palette;
  locale: LocaleMeta;
}

const CATEGORIES: Array<{ key: 'all' | NoteCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'meeting', label: 'Meetings' },
  { key: 'dictation', label: 'Dictations' },
  { key: 'import', label: 'Imports' },
  { key: 'whatsapp', label: 'WhatsApp' },
];

export function LibraryScreen({ palette, locale }: Props) {
  const { notes, plan, openNote, deleteNote, setActiveTab, showToast } = useAppStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | NoteCategory>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const totalMinutes = useMemo(() => {
    const secs = notes.reduce((sum, n) => sum + (n.duration_seconds || 0), 0);
    return Math.ceil(secs / 60);
  }, [notes]);

  const quotaLimit = plan === 'pro' ? 1200 : 120;
  const quotaPct = Math.min(100, Math.round((totalMinutes / quotaLimit) * 100));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (category !== 'all' && n.category !== category) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.language.toLowerCase().includes(q) ||
        n.scratchpad.toLowerCase().includes(q) ||
        n.transcript.some((t) => t.text.toLowerCase().includes(q))
      );
    });
  }, [notes, query, category]);

  async function toggleQuickPlay(note: NoteItem) {
    try {
      if (playingId === note.id) {
        await soundRef.current?.stopAsync().catch(() => {});
        await soundRef.current?.unloadAsync().catch(() => {});
        soundRef.current = null;
        setPlayingId(null);
        return;
      }
      if (!note.uri) {
        showToast('Open note to view transcript — record a voice note for audio playback.', 'warn');
        return;
      }
      await soundRef.current?.unloadAsync().catch(() => {});
      const { sound } = await Audio.Sound.createAsync({ uri: note.uri }, { shouldPlay: true });
      soundRef.current = sound;
      setPlayingId(note.id);
      sound.setOnPlaybackStatusUpdate((st) => {
        if ('didJustFinish' in st && st.didJustFinish) {
          setPlayingId(null);
        }
      });
    } catch {
      setPlayingId(null);
      showToast('Audio playback failed on this file.', 'err');
    }
  }

  function confirmDelete(note: NoteItem) {
    Alert.alert(
      'Delete Note',
      `Permanently remove "${note.title}" from this device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (playingId === note.id) {
              await soundRef.current?.stopAsync().catch(() => {});
              setPlayingId(null);
            }
            await deleteNote(note.id);
            showToast('Note deleted', 'ok');
          },
        },
      ]
    );
  }

  function iconFor(cat: NoteCategory) {
    if (cat === 'dictation') return Sparkles;
    if (cat === 'import') return Download;
    if (cat === 'whatsapp') return MessageSquare;
    return FileAudio;
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
    >
      {/* Monthly Quota Pill */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 12,
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>
            {plan === 'pro' ? 'Pro Plan · 1,200 min/mo' : 'Free Plan · 120 min/mo'}
          </Text>
          <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '700' }}>
            {totalMinutes} / {quotaLimit} min
          </Text>
        </View>
        <View style={{ height: 6, borderRadius: 999, backgroundColor: palette.subtle, overflow: 'hidden' }}>
          <View
            style={{
              width: `${quotaPct}%`,
              height: '100%',
              backgroundColor: quotaPct > 85 ? palette.record : palette.accent,
              borderRadius: 999,
            }}
          />
        </View>
      </View>

      {/* Search Bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: palette.surface,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: palette.border,
          paddingHorizontal: 12,
        }}
      >
        <Search size={16} color={palette.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search titles, transcripts, Hinglish..."
          placeholderTextColor={palette.muted}
          style={{ flex: 1, color: palette.ink, fontSize: 14, paddingVertical: 10 }}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')}>
            <X size={16} color={palette.muted} />
          </Pressable>
        )}
      </View>

      {/* Filter Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {CATEGORIES.map((c) => {
          const active = category === c.key;
          return (
            <Pressable
              key={c.key}
              onPress={() => setCategory(c.key)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: active ? palette.accentSoft : palette.subtle,
                borderWidth: 1,
                borderColor: active ? palette.accent : palette.border,
              }}
            >
              <Text
                style={{
                  color: active ? palette.accent : palette.muted,
                  fontSize: 12,
                  fontWeight: active ? '700' : '500',
                }}
              >
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Notes List */}
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '700' }}>
            {locale.strings.library} ({filtered.length})
          </Text>
          <Pressable
            onPress={() => setActiveTab('record')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
              backgroundColor: palette.accentSoft,
            }}
          >
            <Mic size={13} color={palette.accent} />
            <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>New Note</Text>
          </Pressable>
        </View>

        {filtered.length === 0 ? (
          <View
            style={{
              backgroundColor: palette.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: palette.border,
              padding: 24,
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '600' }}>
              No matching notes
            </Text>
            <Text style={{ color: palette.muted, fontSize: 12, textAlign: 'center' }}>
              Try clearing your search filter or record a new voice note.
            </Text>
            <Pressable
              onPress={() => {
                setQuery('');
                setCategory('all');
              }}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 10,
                backgroundColor: palette.accent,
              }}
            >
              <Text style={{ color: palette.accentFg, fontSize: 12, fontWeight: '700' }}>
                Clear Filters
              </Text>
            </Pressable>
          </View>
        ) : (
          filtered.map((n) => {
            const Icon = iconFor(n.category);
            const isPlaying = playingId === n.id;
            return (
              <Pressable
                key={n.id}
                onPress={() => openNote(n.id)}
                style={{
                  backgroundColor: palette.surface,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: palette.border,
                  padding: 14,
                  gap: 10,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: palette.subtle,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={17} color={palette.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '700' }} numberOfLines={1}>
                      {n.title}
                    </Text>
                    <Text style={{ color: palette.muted, fontSize: 12 }}>
                      {n.sourceLabel} · {n.language} · {formatDuration(n.duration_seconds)}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel={`Delete ${n.title}`}
                    onPress={() => confirmDelete(n)}
                    style={{ padding: 6 }}
                  >
                    <Trash2 size={15} color={palette.muted} />
                  </Pressable>
                </View>

                {n.scratchpad ? (
                  <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 17 }} numberOfLines={2}>
                    {n.scratchpad}
                  </Text>
                ) : null}

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 6,
                        backgroundColor: n.syncedToCloud ? palette.okSoft : palette.warnSoft,
                      }}
                    >
                      {n.syncedToCloud ? (
                        <CheckCircle2 size={11} color={palette.ok} />
                      ) : (
                        <Cloud size={11} color={palette.warn} />
                      )}
                      <Text
                        style={{
                          color: n.syncedToCloud ? palette.ok : palette.warn,
                          fontSize: 10,
                          fontWeight: '700',
                        }}
                      >
                        {n.syncedToCloud ? 'Synced' : 'Local .m4a'}
                      </Text>
                    </View>
                    <Text style={{ color: palette.muted, fontSize: 11 }}>{n.createdAt}</Text>
                  </View>

                  {n.uri ? (
                    <Pressable
                      onPress={() => toggleQuickPlay(n)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                        backgroundColor: isPlaying ? palette.record : palette.accent,
                      }}
                    >
                      {isPlaying ? (
                        <Square size={11} color="#FFFFFF" />
                      ) : (
                        <Play size={11} color={palette.accentFg} />
                      )}
                      <Text
                        style={{
                          color: isPlaying ? '#FFFFFF' : palette.accentFg,
                          fontSize: 11,
                          fontWeight: '700',
                        }}
                      >
                        {isPlaying ? 'Stop' : 'Play'}
                      </Text>
                    </Pressable>
                  ) : (
                    <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
                      Open →
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}
