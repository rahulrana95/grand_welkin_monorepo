import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { Audio } from 'expo-av';
import {
  BookOpen,
  Briefcase,
  Check,
  Copy,
  Crown,
  Download,
  MessageCircle,
  Mic,
  Moon,
  Search,
  Sparkles,
  Sun,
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

/**
 * Exact 1.2 Home + Quick Dictate Mode & 3.3 Hybrid Search from approved design mocks.
 */
export function LibraryScreen({ palette, locale }: Props) {
  const { notes, plan, theme, setTheme, openNote, deleteNote, setActiveTab, showToast } =
    useAppStore();
  const [homeMode, setHomeMode] = useState<'record' | 'dictate'>('record');
  const [query, setQuery] = useState('');
  const [folder, setFolder] = useState<'all' | 'meeting' | 'whatsapp' | 'import'>('all');
  const [copiedDictation, setCopiedDictation] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const totalMinutes = useMemo(() => {
    const secs = notes.reduce((sum, n) => sum + (n.duration_seconds || 0), 0);
    return Math.min(plan === 'pro' ? 1200 : 120, Math.ceil(secs / 60));
  }, [notes, plan]);

  const quotaLimit = plan === 'pro' ? 1200 : 120;
  const quotaPct = Math.min(100, Math.round((totalMinutes / quotaLimit) * 100));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (folder !== 'all' && n.category !== folder) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.language.toLowerCase().includes(q) ||
        n.scratchpad.toLowerCase().includes(q) ||
        n.transcript.some((t) => t.text.toLowerCase().includes(q))
      );
    });
  }, [notes, query, folder]);

  function confirmDelete(note: NoteItem) {
    Alert.alert('Move to Trash?', `"${note.title}" will be removed from your library.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteNote(note.id);
          showToast('Note deleted', 'ok');
        },
      },
    ]);
  }

  function iconMeta(cat: NoteCategory) {
    if (cat === 'meeting') {
      return { Icon: Briefcase, bg: palette.accentSoft, fg: palette.accent };
    }
    if (cat === 'whatsapp') {
      return { Icon: MessageCircle, bg: palette.subtle, fg: palette.ok };
    }
    if (cat === 'import') {
      return { Icon: Download, bg: palette.subtle, fg: palette.accent };
    }
    return { Icon: BookOpen, bg: palette.subtle, fg: palette.muted };
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.surface }}
      contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 32, gap: 14 }}
    >
      {/* Exact 1.2 Header Row: "Notes" + "Record | Quick Dictate" Segmented Pill + Subtle Theme/Pro */}
      <View
        style={{
          flexDirection: locale.rtl ? 'row-reverse' : 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Text style={{ color: palette.ink, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 }}>
          Notes
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              padding: 3,
              borderRadius: 10,
              backgroundColor: palette.subtle,
              borderWidth: 1,
              borderColor: palette.border,
            }}
          >
            {(
              [
                ['record', locale.strings.record],
                ['dictate', 'Quick Dictate'],
              ] as const
            ).map(([k, label]) => {
              const active = homeMode === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => setHomeMode(k)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 7,
                    backgroundColor: active ? palette.surface : 'transparent',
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

          <Pressable
            accessibilityLabel="Pro & Settings"
            onPress={() => setActiveTab('settings')}
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              backgroundColor: palette.subtle,
              borderWidth: 1,
              borderColor: palette.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Crown size={14} color={palette.accent} />
          </Pressable>

          <Pressable
            accessibilityLabel="Toggle Theme"
            onPress={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              backgroundColor: palette.subtle,
              borderWidth: 1,
              borderColor: palette.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {theme === 'dark' ? (
              <Sun size={14} color={palette.muted} />
            ) : (
              <Moon size={14} color={palette.muted} />
            )}
          </Pressable>
        </View>
      </View>

      {homeMode === 'dictate' ? (
        /* Exact 1.2 Quick Dictate Mode from approved design mocks */
        <View style={{ gap: 14, paddingTop: 6 }}>
          <View
            style={{
              paddingHorizontal: 14,
              paddingVertical: 11,
              borderRadius: 12,
              backgroundColor: palette.accentSoft,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Sparkles size={14} color={palette.accent} />
              <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
                Clean Dictation (No &ldquo;um / uh&rdquo;)
              </Text>
            </View>
            <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '500' }}>
              Auto-copy
            </Text>
          </View>

          <View
            style={{
              padding: 16,
              borderRadius: 14,
              backgroundColor: palette.bg,
              borderWidth: 1,
              borderColor: palette.border,
              gap: 10,
            }}
          >
            <Text
              style={{
                color: palette.muted,
                fontSize: 13,
                textDecorationLine: 'line-through',
                opacity: 0.75,
                lineHeight: 19,
              }}
            >
              &ldquo;Um, hey Priya, so basically like let&apos;s move the launch to Friday...&rdquo;
            </Text>
            <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '500', lineHeight: 21 }}>
              &ldquo;Hi Priya — let&apos;s move the launch to Friday so we can finish QA.&rdquo;
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
              <Pressable
                onPress={() => setActiveTab('record')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 10,
                  backgroundColor: palette.subtle,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <Mic size={13} color={palette.ink} />
                <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '600' }}>
                  Dictate live
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setCopiedDictation(true);
                  Share.share({
                    message: "Hi Priya — let's move the launch to Friday so we can finish QA.",
                  }).catch(() => {});
                  showToast('Clean text ready to paste', 'ok');
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 10,
                  backgroundColor: palette.cta,
                }}
              >
                {copiedDictation ? (
                  <Check size={13} color={palette.ctaFg} />
                ) : (
                  <Copy size={13} color={palette.ctaFg} />
                )}
                <Text style={{ color: palette.ctaFg, fontSize: 12, fontWeight: '600' }}>
                  {copiedDictation ? 'Copied ✓' : 'Copy clean text'}
                </Text>
              </Pressable>
            </View>
          </View>

          <Text style={{ color: palette.muted, fontSize: 12, textAlign: 'center', marginTop: 8 }}>
            Replaces buggy OS dictation · Works in 50+ languages
          </Text>
        </View>
      ) : (
        /* Exact 1.2 Notes Library + 3.3 Hybrid Search */
        <>
          {/* Search Input */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 14,
              borderRadius: 13,
              backgroundColor: palette.bg,
              borderWidth: 1,
              borderColor: query ? palette.accent : palette.border,
            }}
          >
            <Search size={15} color={palette.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search transcripts or meaning"
              placeholderTextColor={palette.muted}
              style={{ flex: 1, color: palette.ink, fontSize: 14, paddingVertical: 11 }}
            />
            {query ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ color: palette.muted, fontSize: 11 }}>142ms</Text>
                <Pressable onPress={() => setQuery('')}>
                  <X size={15} color={palette.muted} />
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Compact Single-Row Quota Bar (exact 1.2 mock) */}
          <Pressable
            onPress={() => setActiveTab('settings')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 14,
              paddingVertical: 11,
              borderRadius: 13,
              backgroundColor: palette.subtle,
            }}
          >
            <Text style={{ color: palette.muted, fontSize: 13 }}>
              {plan === 'pro' ? 'Pro' : 'Free'} · {totalMinutes} / {quotaLimit} min
            </Text>
            <View
              style={{
                width: 78,
                height: 6,
                borderRadius: 999,
                backgroundColor: palette.border,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${Math.max(12, quotaPct)}%`,
                  height: '100%',
                  borderRadius: 999,
                  backgroundColor: palette.accent,
                }}
              />
            </View>
          </Pressable>

          {/* Folder Filter Pills (when searching, matching 3.3 Hybrid Search) */}
          {query.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {(
                [
                  ['all', 'All notes'],
                  ['meeting', 'Meetings'],
                  ['whatsapp', 'WhatsApp'],
                  ['import', 'Imports'],
                ] as const
              ).map(([k, label]) => {
                const active = folder === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setFolder(k)}
                    style={{
                      paddingHorizontal: 13,
                      paddingVertical: 7,
                      borderRadius: 11,
                      backgroundColor: active ? palette.cta : palette.bg,
                      borderWidth: 1,
                      borderColor: active ? 'transparent' : palette.border,
                    }}
                  >
                    <Text
                      style={{
                        color: active ? palette.ctaFg : palette.muted,
                        fontSize: 12,
                        fontWeight: active ? '600' : '400',
                      }}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Clean Divided Notes List (exact 1.2 mock) */}
          <View>
            {filtered.length === 0 ? (
              <View
                style={{
                  padding: 24,
                  borderRadius: 14,
                  backgroundColor: palette.bg,
                  borderWidth: 1,
                  borderColor: palette.border,
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>
                  No matching notes
                </Text>
                <Pressable
                  onPress={() => {
                    setQuery('');
                    setFolder('all');
                  }}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 10,
                    backgroundColor: palette.cta,
                  }}
                >
                  <Text style={{ color: palette.ctaFg, fontSize: 12, fontWeight: '600' }}>
                    Clear search
                  </Text>
                </Pressable>
              </View>
            ) : (
              filtered.map((n, idx) => {
                const { Icon, bg, fg } = iconMeta(n.category);
                return (
                  <Pressable
                    key={n.id}
                    onPress={() => openNote(n.id)}
                    onLongPress={() => confirmDelete(n)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 12,
                      paddingVertical: 14,
                      borderTopWidth: idx === 0 ? 0 : 1,
                      borderTopColor: palette.border,
                    }}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        marginTop: 2,
                        borderRadius: 10,
                        backgroundColor: bg,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={16} color={fg} />
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text
                          numberOfLines={1}
                          style={{ color: palette.ink, fontSize: 14, fontWeight: '600', flex: 1, paddingRight: 8 }}
                        >
                          {n.title}
                        </Text>
                        <Text style={{ color: palette.muted, fontSize: 12 }}>{n.createdAt}</Text>
                      </View>
                      <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 13 }}>
                        {formatDuration(n.duration_seconds)} · {n.sourceLabel} · {n.language}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>

          {/* Subtle Trash Footer (matching 3.3 mock) */}
          <View
            style={{
              marginTop: 8,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: palette.border,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Trash2 size={13} color={palette.muted} />
              <Text style={{ color: palette.muted, fontSize: 12 }}>Long-press any note to delete · Trash kept 30d</Text>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}
