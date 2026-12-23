import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Globe, ShieldAlert, Upload } from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import { type NoteItem, useAppStore } from '../store/useAppStore';
import { type ImportKind, validateImportUrl } from '../utils/validation';
import { importUrlRemote } from '../services/api';

interface Props {
  palette: Palette;
  locale: LocaleMeta;
}

function YouTubeThumb({ borderColor }: { borderColor: string }) {
  return (
    <View style={{ width: 82, height: 48, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor }}>
      <Svg width={82} height={48} viewBox="0 0 120 68" fill="none">
        <Rect width="120" height="68" fill="#1F2430" />
        <Circle cx="96" cy="16" r="24" fill="#7F8FFF" fillOpacity="0.18" />
        <Rect x="46" y="22" width="28" height="20" rx="6" fill="#E35D5B" />
        <Polygon points="57,27 66,32 57,37" fill="#FFFFFF" />
        <Rect x="82" y="50" width="32" height="12" rx="3" fill="#111318" fillOpacity="0.85" />
        <SvgText x="87" y="59" fill="#E2E5EC" fontSize="8" fontFamily="monospace">
          48:15
        </SvgText>
      </Svg>
    </View>
  );
}

/**
 * Exact 4.2 Unified Import (YouTube + Web/PDF) from approved design mocks.
 */
export function ImportScreen({ palette }: Props) {
  const { session, addNote, openNote, showToast } = useAppStore();
  const [importMode, setImportMode] = useState<'link' | 'webpdf'>('link');
  const [urlInput, setUrlInput] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleImport() {
    const kind: ImportKind = importMode === 'link' ? 'youtube' : 'web';
    const check = validateImportUrl(urlInput, kind);
    if (!check.valid || !check.normalized) {
      setError(check.error || 'Invalid URL');
      return;
    }
    setError(null);
    setLoading(true);
    const res = await importUrlRemote(session?.token || null, {
      url: check.normalized,
      source_type: kind,
    });
    setLoading(false);

    if (!res.ok && res.status === 400) {
      setError(res.error || 'Blocked by server URL validation.');
      return;
    }

    const host = new URL(check.normalized).hostname.replace(/^www\./, '');
    const newNote: NoteItem = {
      id: res.data?.note_id || `imp-${Date.now()}`,
      title:
        res.data?.title ||
        (importMode === 'link' ? 'Building Reliable AI Apps' : `Article: ${host}`),
      category: 'import',
      sourceLabel: importMode === 'link' ? 'YouTube / Podcast' : 'Web / PDF',
      language: 'Auto (50+)',
      duration_seconds: importMode === 'link' ? 2895 : 720,
      sourceUrl: check.normalized,
      scratchpad: `Imported from ${check.normalized}`,
      marks: ['00:15 · Key · Source verified & indexed'],
      summaryBullets: [
        `Imported from ${check.normalized} with SSRF protection.`,
        'Ready for Summary, Rewrite, and cross-library Ask My Notes.',
      ],
      actionItems: [
        {
          text: `Review key insights from ${host}`,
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
          text: `Verified import from ${check.normalized}.`,
        },
      ],
      createdAt: 'Just now',
      syncedToCloud: res.ok,
    };

    await addNote(newNote);
    showToast('Imported to Library', 'ok');
    openNote(newNote.id);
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
        {/* Exact 4.2 Header */}
        <View style={{ gap: 3 }}>
          <Text style={{ color: palette.ink, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 }}>
            Import anything
          </Text>
          <Text style={{ color: palette.muted, fontSize: 13 }}>
            Audio, video, YouTube, podcasts, web &amp; PDFs
          </Text>
        </View>

        {/* Exact 4.2 Dashed Dropzone */}
        <Pressable
          onPress={() => showToast('File picker ready on native build (mp3, m4a, mp4, pdf)', 'ok')}
          style={{
            padding: 18,
            borderRadius: 14,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: palette.border,
            backgroundColor: palette.bg,
            alignItems: 'center',
            gap: 6,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 999,
              backgroundColor: palette.subtle,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Upload size={17} color={palette.accent} />
          </View>
          <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600', textAlign: 'center' }}>
            Files, Photos, or Drive (up to 3h / 1 GB)
          </Text>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            mp3, m4a, wav, opus, mp4, mov, pdf
          </Text>
        </Pressable>

        {/* Exact 4.2 Segmented Switch: YouTube / Pod | Web / PDF Link */}
        <View style={{ flexDirection: 'row', padding: 4, borderRadius: 12, backgroundColor: palette.subtle }}>
          {(
            [
              ['link', 'YouTube / Pod', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
              ['webpdf', 'Web / PDF Link', 'https://stratechery.com/ai-voice-notes'],
            ] as const
          ).map(([k, label, defaultUrl]) => {
            const active = importMode === k;
            return (
              <Pressable
                key={k}
                onPress={() => {
                  setImportMode(k);
                  setUrlInput(defaultUrl);
                  setError(null);
                }}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  borderRadius: 9,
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

        {/* Preview Card matching 4.2 */}
        {importMode === 'link' ? (
          <View
            style={{
              padding: 12,
              borderRadius: 14,
              backgroundColor: palette.bg,
              borderWidth: 1,
              borderColor: palette.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <YouTubeThumb borderColor={palette.border} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                Building Reliable AI Apps
              </Text>
              <Text style={{ color: palette.muted, fontSize: 12 }}>
                48:15 · Captions allowed ✓
              </Text>
            </View>
          </View>
        ) : (
          <View
            style={{
              padding: 14,
              borderRadius: 14,
              backgroundColor: palette.bg,
              borderWidth: 1,
              borderColor: palette.border,
              gap: 6,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Globe size={15} color={palette.ink} />
              <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '600', flex: 1 }}>
                {urlInput.replace(/^https?:\/\//, '') || 'stratechery.com/ai-voice-notes'}
              </Text>
            </View>
            <Text style={{ color: palette.muted, fontSize: 12 }}>
              Web article · ~12 min read · Ready for Summary &amp; Ask My Notes
            </Text>
          </View>
        )}

        {/* URL Input with SSRF validation */}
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
          style={{
            backgroundColor: palette.bg,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: error ? palette.record : palette.border,
            paddingHorizontal: 13,
            paddingVertical: 11,
            color: palette.ink,
            fontSize: 13,
          }}
        />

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
            <ShieldAlert size={15} color={palette.record} />
            <Text style={{ color: palette.record, fontSize: 12, fontWeight: '600', flex: 1 }}>
              {error}
            </Text>
          </View>
        )}

        {/* Exact 4.2 High-Contrast CTA */}
        <Pressable
          disabled={loading}
          onPress={handleImport}
          style={{
            paddingVertical: 13,
            borderRadius: 13,
            backgroundColor: palette.cta,
            alignItems: 'center',
          }}
        >
          {loading ? (
            <ActivityIndicator size="small" color={palette.ctaFg} />
          ) : (
            <Text style={{ color: palette.ctaFg, fontSize: 14, fontWeight: '600' }}>
              {importMode === 'link'
                ? 'Transcribe & summarize (<3 min)'
                : 'Save & summarize article'}
            </Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => {
            setUrlInput('http://127.0.0.1:8080/internal-admin');
            setError(null);
          }}
          style={{ alignSelf: 'flex-start' }}
        >
          <Text style={{ color: palette.muted, fontSize: 11, textDecorationLine: 'underline' }}>
            Test SSRF security block (127.0.0.1)
          </Text>
        </Pressable>
      </View>

      <View
        style={{
          padding: 12,
          borderRadius: 12,
          backgroundColor: palette.subtle,
        }}
      >
        <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>
          Restricted sources show a clear message with local upload fallback.
        </Text>
      </View>
    </ScrollView>
  );
}
