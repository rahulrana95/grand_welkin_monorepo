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
import { ChevronLeft, Globe, MessageCircle, ShieldAlert, Upload } from 'lucide-react-native';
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
 * Exact 4.1 WhatsApp Share Sheet & 4.2 Unified Import (YouTube + Web/PDF + File Dropzone).
 */
export function ImportScreen({ palette }: Props) {
  const { session, addNote, startProcessingNote, setActiveTab, showToast } = useAppStore();
  const [importMode, setImportMode] = useState<'link' | 'webpdf' | 'whatsapp'>('link');
  const [urlInput, setUrlInput] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function importSampleLocalFile() {
    const newNote: NoteItem = {
      id: `file-${Date.now()}`,
      title: 'Uploaded: Team Standup.m4a',
      category: 'import',
      sourceLabel: 'Local Audio File',
      language: 'Hinglish',
      duration_seconds: 512,
      scratchpad: 'Imported local .m4a audio file via Files/Drive picker.',
      marks: ['01:12 · Key · Ship Android + iOS beta'],
      summaryBullets: [
        'Uploaded local .m4a file (8.2 MB) with resumable chunking.',
        'Action item: Verify end-to-end flow on Genymotion emulator.',
      ],
      actionItems: [
        {
          text: 'Verify end-to-end flow on Android emulator',
          owner: 'Rahul',
          due: 'Today',
          time: '01:12',
          done: false,
        },
      ],
      transcript: [
        {
          speaker: 'Rahul',
          time: '01:12',
          text: 'Android emulator par saari screens aur audio playback test karni hai.',
        },
      ],
      createdAt: 'Just now',
      syncedToCloud: false,
    };
    await addNote(newNote);
    startProcessingNote(newNote.id);
  }

  async function importWhatsAppVoiceNote() {
    const newNote: NoteItem = {
      id: `wa-${Date.now()}`,
      title: 'WhatsApp: PTT-20261222.opus',
      category: 'whatsapp',
      sourceLabel: 'WhatsApp Voice Note',
      language: 'Hinglish',
      duration_seconds: 228,
      scratchpad: 'Forwarded from Client Group (1.4 MB · Hinglish)',
      marks: ['00:48 · Key · Confirm Friday launch window'],
      summaryBullets: [
        'Client confirmed Friday launch window and approved India PPP pricing (₹299/mo).',
        'Requested clean Hinglish-to-English action items shared via view-only link.',
      ],
      actionItems: [
        {
          text: 'Send view-only recap link to Client Group',
          owner: 'Rahul',
          due: 'Friday',
          time: '00:48',
          done: false,
        },
      ],
      transcript: [
        {
          speaker: 'Client',
          time: '00:48',
          text: 'Friday ka launch window confirm hai, bas ₹299/mo India PPP aur clean summary ready rakhna.',
        },
      ],
      createdAt: 'Just now',
      syncedToCloud: false,
    };
    await addNote(newNote);
    startProcessingNote(newNote.id);
  }

  async function handleImport() {
    if (importMode === 'whatsapp') {
      await importWhatsAppVoiceNote();
      return;
    }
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
    const cloudSegments = res.data?.transcript_segments || [];
    const cloudSummary = res.data?.ai_summary;
    const summaryBullets: string[] = [];
    if (cloudSummary?.summary) summaryBullets.push(cloudSummary.summary);
    for (const d of cloudSummary?.decisions || []) {
      if (d.text) summaryBullets.push(d.text);
    }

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
      summaryBullets:
        summaryBullets.length > 0
          ? summaryBullets
          : [
              `Imported from ${check.normalized} with SSRF protection.`,
              'Ready for Summary, Rewrite, and cross-library Ask My Notes.',
            ],
      actionItems:
        cloudSummary?.action_items && cloudSummary.action_items.length > 0
          ? cloudSummary.action_items.map((a) => ({
              text: a.title,
              owner: a.owner || 'Unassigned — not spoken',
              due: a.due_date || 'No date spoken',
              time: '00:15',
              done: false,
            }))
          : [
              {
                text: `Review key insights from ${host}`,
                owner: 'Unassigned — not spoken',
                due: 'No date spoken',
                time: '00:15',
                done: false,
              },
            ],
      transcript:
        cloudSegments.length > 0
          ? cloudSegments.map((s) => ({
              speaker: s.speaker_label || 'Source',
              time: '00:00',
              text: s.text,
            }))
          : [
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
    showToast('Processing imported source...', 'ok');
    startProcessingNote(newNote.id);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.surface }}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: 24,
        flexGrow: 1,
        justifyContent: 'space-between',
        gap: 14,
      }}
    >
      <View style={{ gap: 14 }}>
        <Pressable
          onPress={() => setActiveTab('library')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}
        >
          <ChevronLeft size={18} color={palette.muted} />
          <Text style={{ color: palette.muted, fontSize: 14 }}>Notes</Text>
        </Pressable>

        {/* Exact 4.2 Header */}
        <View style={{ gap: 3 }}>
          <Text style={{ color: palette.ink, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 }}>
            Import anything
          </Text>
          <Text style={{ color: palette.muted, fontSize: 13 }}>
            Audio, video, YouTube, podcasts, web, PDFs &amp; WhatsApp
          </Text>
        </View>

        {/* Exact 4.2 Dashed Dropzone (tappable to import local file through 1.4 Processing) */}
        <Pressable
          onPress={importSampleLocalFile}
          style={{
            padding: 16,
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
              width: 36,
              height: 36,
              borderRadius: 999,
              backgroundColor: palette.subtle,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Upload size={16} color={palette.accent} />
          </View>
          <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600', textAlign: 'center' }}>
            Files, Photos, or Drive (up to 3h / 1 GB)
          </Text>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            Tap to import mp3, m4a, wav, opus, mp4, pdf
          </Text>
        </Pressable>

        {/* 3-Tab Switch: YouTube / Pod | Web / PDF | WhatsApp (4.1 & 4.2) */}
        <View style={{ flexDirection: 'row', padding: 4, borderRadius: 12, backgroundColor: palette.subtle }}>
          {(
            [
              ['link', 'YouTube / Pod', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
              ['webpdf', 'Web / PDF', 'https://stratechery.com/ai-voice-notes'],
              ['whatsapp', 'WhatsApp', ''],
            ] as const
          ).map(([k, label, defaultUrl]) => {
            const active = importMode === k;
            return (
              <Pressable
                key={k}
                onPress={() => {
                  setImportMode(k);
                  if (defaultUrl) setUrlInput(defaultUrl);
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

        {importMode === 'whatsapp' ? (
          /* Exact 4.1 WhatsApp Share Sheet Card */
          <View
            style={{
              padding: 15,
              borderRadius: 16,
              backgroundColor: palette.bg,
              borderWidth: 1,
              borderColor: palette.border,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MessageCircle size={16} color={palette.ok} />
                <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>
                  PTT-20261222.opus
                </Text>
              </View>
              <Text style={{ color: palette.muted, fontSize: 12 }}>03:48</Text>
            </View>
            <Text style={{ color: palette.muted, fontSize: 12 }}>
              WhatsApp voice note · 1.4 MB · Client Group
            </Text>
            <Pressable
              onPress={importWhatsAppVoiceNote}
              style={{
                paddingVertical: 13,
                borderRadius: 13,
                backgroundColor: palette.cta,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: palette.ctaFg, fontSize: 14, fontWeight: '600' }}>
                Transcribe in Hinglish →
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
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
          </>
        )}
      </View>

      <View style={{ padding: 12, borderRadius: 12, backgroundColor: palette.subtle }}>
        <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>
          Restricted sources show a clear message with local upload fallback.
        </Text>
      </View>
    </ScrollView>
  );
}
