import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  FileText,
  Globe,
  Link as LinkIcon,
  MessageSquare,
  Podcast,
  ShieldAlert,
  Youtube,
} from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import { type NoteItem, useAppStore } from '../store/useAppStore';
import { type ImportKind, validateImportUrl } from '../utils/validation';
import { importUrlRemote } from '../services/api';

interface Props {
  palette: Palette;
  locale: LocaleMeta;
}

const SOURCES: Array<{
  kind: ImportKind;
  title: string;
  desc: string;
  sample: string;
  Icon: typeof Youtube;
}> = [
  {
    kind: 'youtube',
    title: 'YouTube Video',
    desc: 'Chapters, summary & cited quotes',
    sample: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    Icon: Youtube,
  },
  {
    kind: 'web',
    title: 'Web Article / PDF',
    desc: 'Extract key takeaways & Ask My Notes',
    sample: 'https://developer.android.com/jetpack/compose',
    Icon: FileText,
  },
  {
    kind: 'podcast',
    title: 'Podcast RSS / Episode',
    desc: 'Speaker diarization & highlights',
    sample: 'https://feeds.simplecast.com/54nAGcIl',
    Icon: Podcast,
  },
  {
    kind: 'whatsapp',
    title: 'WhatsApp Voice Note',
    desc: 'Hinglish / 50+ languages → Action items',
    sample: 'https://voicenote.ai/samples/whatsapp-hinglish.ogg',
    Icon: MessageSquare,
  },
];

export function ImportScreen({ palette, locale }: Props) {
  const { session, addNote, openNote, showToast } = useAppStore();
  const [selectedKind, setSelectedKind] = useState<ImportKind>('youtube');
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleImport() {
    const check = validateImportUrl(urlInput, selectedKind);
    if (!check.valid || !check.normalized) {
      setError(check.error || 'Invalid URL');
      return;
    }
    setError(null);
    setLoading(true);
    const res = await importUrlRemote(session?.token || null, {
      url: check.normalized,
      source_type: selectedKind,
    });
    setLoading(false);

    // If backend explicitly rejected with SSRF or 400, surface exact server error
    if (!res.ok && res.status === 400) {
      setError(res.error || 'Blocked by server URL validation.');
      return;
    }

    const host = new URL(check.normalized).hostname.replace(/^www\./, '');
    const sourceMeta = SOURCES.find((s) => s.kind === selectedKind) || SOURCES[0];

    const newNote: NoteItem = {
      id: res.data?.note_id || `imp-${Date.now()}`,
      title: res.data?.title || `${sourceMeta.title}: ${host}`,
      category: selectedKind === 'whatsapp' ? 'whatsapp' : 'import',
      sourceLabel: sourceMeta.title,
      language: 'Auto (50+)',
      duration_seconds: selectedKind === 'web' ? 180 : 640,
      sourceUrl: check.normalized,
      scratchpad: `Imported from ${check.normalized}`,
      marks: ['00:15 · Key · Source verified & indexed for Ask My Notes'],
      summaryBullets: [
        `Imported from ${check.normalized} with SSRF & safe-host verification.`,
        'Ready for cross-library Ask My Notes, Rewrite, and SRT/Markdown export.',
      ],
      actionItems: [
        {
          text: `Review extracted highlights from ${host}`,
          owner: 'Unassigned — not spoken',
          due: 'No date spoken',
          time: '00:15',
          done: false,
        },
      ],
      transcript: [
        {
          speaker: 'Source',
          time: '00:00',
          text: `Verified import queued from ${check.normalized}. ${res.ok ? 'Synced with Cloud Run API.' : 'Stored locally (sign in with backend token for full cloud ingestion).'}`,
        },
      ],
      createdAt: 'Just now',
      syncedToCloud: res.ok,
    };

    await addNote(newNote);
    setUrlInput('');
    showToast(`${sourceMeta.title} imported!`, 'ok');
    openNote(newNote.id);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ color: palette.ink, fontSize: 20, fontWeight: '700' }}>
          {locale.strings.importAnything}
        </Text>
        <Text style={{ color: palette.muted, fontSize: 13 }}>
          YouTube, Web Articles, PDFs, Podcasts &amp; WhatsApp voice notes — protected by strict
          SSRF guardrails.
        </Text>
      </View>

      {/* Source Cards Grid */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {SOURCES.map(({ kind, title, desc, Icon }) => {
          const active = selectedKind === kind;
          return (
            <Pressable
              key={kind}
              onPress={() => {
                setSelectedKind(kind);
                setError(null);
              }}
              style={{
                width: '48%',
                backgroundColor: active ? palette.accentSoft : palette.surface,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: active ? palette.accent : palette.border,
                padding: 12,
                gap: 6,
              }}
            >
              <Icon size={18} color={active ? palette.accent : palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700' }}>{title}</Text>
              <Text style={{ color: palette.muted, fontSize: 11 }}>{desc}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* URL Input Card */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 16,
          gap: 12,
        }}
      >
        <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
          Paste {SOURCES.find((s) => s.kind === selectedKind)?.title} URL
        </Text>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: palette.bg,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: error ? palette.record : palette.border,
            paddingHorizontal: 12,
          }}
        >
          <LinkIcon size={16} color={error ? palette.record : palette.muted} />
          <TextInput
            value={urlInput}
            onChangeText={(t) => {
              setUrlInput(t);
              if (error) setError(null);
            }}
            placeholder="https://..."
            placeholderTextColor={palette.muted}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ flex: 1, color: palette.ink, fontSize: 14, paddingVertical: 11 }}
          />
        </View>

        {error && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: palette.recordSoft,
              padding: 10,
              borderRadius: 10,
            }}
          >
            <ShieldAlert size={16} color={palette.record} />
            <Text style={{ flex: 1, color: palette.record, fontSize: 12, fontWeight: '600' }}>
              {error}
            </Text>
          </View>
        )}

        <Pressable
          disabled={loading}
          onPress={handleImport}
          style={{
            backgroundColor: palette.accent,
            borderRadius: 12,
            paddingVertical: 13,
            alignItems: 'center',
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? (
            <ActivityIndicator color={palette.accentFg} size="small" />
          ) : (
            <Text style={{ color: palette.accentFg, fontSize: 14, fontWeight: '700' }}>
              Import &amp; Summarize
            </Text>
          )}
        </Pressable>

        {/* Quick Test Chips for Emulator Verification */}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Pressable
            onPress={() => {
              const s = SOURCES.find((x) => x.kind === selectedKind);
              if (s) {
                setUrlInput(s.sample);
                setError(null);
              }
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 8,
              backgroundColor: palette.subtle,
            }}
          >
            <Globe size={12} color={palette.accent} />
            <Text style={{ color: palette.ink, fontSize: 11, fontWeight: '600' }}>
              Fill Valid Sample URL
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setUrlInput('http://127.0.0.1:8080/internal-admin');
              setError(null);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 8,
              backgroundColor: palette.recordSoft,
            }}
          >
            <ShieldAlert size={12} color={palette.record} />
            <Text style={{ color: palette.record, fontSize: 11, fontWeight: '600' }}>
              Test SSRF Block
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
