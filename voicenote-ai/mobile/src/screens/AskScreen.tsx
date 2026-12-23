import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowUp, ChevronLeft, Play, Shield, Sparkles } from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { validateAskQuery } from '../utils/validation';
import { askNotesRemote } from '../services/api';

interface Props {
  palette: Palette;
  locale: LocaleMeta;
}

interface ChatAnswer {
  q: string;
  a: string;
  source: string;
  found: boolean;
  noteId?: string;
}

const CITED_SAMPLE: ChatAnswer = {
  q: 'What margin target did Priya set for the Pro plan?',
  a: 'Priya set a target to keep speech-to-text and LLM costs below 30% of revenue on the $9.99/mo plan.',
  source: '04:12 · Q4 Product & Pricing Sync',
  found: true,
  noteId: 'starter-q4-sync',
};

const UNANSWERABLE_SAMPLE: ChatAnswer = {
  q: 'What monthly budget did we approve for TikTok ads?',
  a: 'Not found in your notes. None of your synced notes mention an approved TikTok ad budget.',
  source: 'No matching transcript segment',
  found: false,
};

/**
 * Exact 3.1 Ask My Notes (Grounded RAG) from approved design mocks.
 */
export function AskScreen({ palette }: Props) {
  const { session, notes, openNote, setActiveTab } = useAppStore();
  const [scope, setScope] = useState<'one' | 'all'>('all');
  const [sampleMode, setSampleMode] = useState<'cited' | 'unanswerable'>('cited');
  const [current, setCurrent] = useState<ChatAnswer>(CITED_SAMPLE);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submitQuestion() {
    const check = validateAskQuery(query);
    if (!check.valid || !check.normalized) {
      setError(check.error || 'Ask a question (min 3 characters)');
      return;
    }
    setError(null);
    setLoading(true);

    if (session?.token && session.token !== 'emulator-verified-session') {
      const res = await askNotesRemote(session.token, check.normalized);
      if (res.ok && res.data?.answer) {
        const first = res.data.citations?.[0];
        setCurrent({
          q: check.normalized,
          a: res.data.answer,
          source: first ? `${first.timestamp} · ${first.title || 'Synced Note'}` : 'Verified by Cloud Run RAG',
          found: Boolean(first),
          noteId: first?.note_id,
        });
        setQuery('');
        setLoading(false);
        return;
      }
    }

    const terms = check.normalized
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['what', 'did', 'the', 'and', 'for', 'our', 'with', 'why'].includes(w));

    const searchPool = scope === 'one' ? notes.slice(0, 1) : notes;
    let best: { noteId: string; title: string; time: string; text: string } | null = null;
    for (const n of searchPool) {
      for (const t of n.transcript) {
        const hay = `${n.title} ${n.scratchpad} ${t.speaker} ${t.text}`.toLowerCase();
        const hits = terms.filter((term) => hay.includes(term)).length;
        if (hits >= 1 && (terms.length <= 2 || hits >= 2)) {
          best = { noteId: n.id, title: n.title, time: t.time, text: `${t.speaker}: "${t.text}"` };
          break;
        }
      }
      if (best) break;
    }

    if (best) {
      setCurrent({
        q: check.normalized,
        a: best.text,
        source: `${best.time} · ${best.title}`,
        found: true,
        noteId: best.noteId,
      });
    } else {
      setCurrent({
        q: check.normalized,
        a: `Not found in your notes. None of your ${searchPool.length} note(s) mention that topic.`,
        source: 'No matching transcript segment',
        found: false,
      });
    }
    setQuery('');
    setLoading(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.surface, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14 }}>
      {/* Exact 3.1 Top Bar: < Notes · ✨ Ask my notes   [This note | Library] */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Pressable onPress={() => setActiveTab('library')} style={{ paddingRight: 4 }}>
            <ChevronLeft size={18} color={palette.muted} />
          </Pressable>
          <Sparkles size={15} color={palette.ink} />
          <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>Ask my notes</Text>
        </View>
        <View style={{ flexDirection: 'row', padding: 3, borderRadius: 9, backgroundColor: palette.subtle }}>
          {(
            [
              ['one', 'This note'],
              ['all', 'Library'],
            ] as const
          ).map(([k, label]) => {
            const active = scope === k;
            return (
              <Pressable
                key={k}
                onPress={() => setScope(k)}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  borderRadius: 7,
                  backgroundColor: active ? palette.surface : 'transparent',
                }}
              >
                <Text style={{ color: active ? palette.ink : palette.muted, fontSize: 11, fontWeight: active ? '600' : '400' }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Exact 3.1 Quick Toggle: Cited answer | Unanswerable */}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Pressable
          onPress={() => {
            setSampleMode('cited');
            setCurrent(CITED_SAMPLE);
          }}
          style={{
            flex: 1,
            paddingVertical: 8,
            borderRadius: 12,
            alignItems: 'center',
            backgroundColor: sampleMode === 'cited' ? palette.subtle : 'transparent',
            borderWidth: 1,
            borderColor: sampleMode === 'cited' ? palette.accent : palette.border,
          }}
        >
          <Text style={{ color: sampleMode === 'cited' ? palette.ink : palette.muted, fontSize: 12, fontWeight: '600' }}>
            Cited answer
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setSampleMode('unanswerable');
            setCurrent(UNANSWERABLE_SAMPLE);
          }}
          style={{
            flex: 1,
            paddingVertical: 8,
            borderRadius: 12,
            alignItems: 'center',
            backgroundColor: sampleMode === 'unanswerable' ? palette.subtle : 'transparent',
            borderWidth: 1,
            borderColor: sampleMode === 'unanswerable' ? palette.accent : palette.border,
          }}
        >
          <Text style={{ color: sampleMode === 'unanswerable' ? palette.ink : palette.muted, fontSize: 12, fontWeight: '600' }}>
            Unanswerable
          </Text>
        </Pressable>
      </View>

      {/* Exact 3.1 Chat Bubbles */}
      <ScrollView style={{ flex: 1, marginTop: 20 }} contentContainerStyle={{ gap: 14 }}>
        <View
          style={{
            marginLeft: 34,
            padding: 14,
            borderRadius: 18,
            borderBottomRightRadius: 6,
            backgroundColor: palette.cta,
          }}
        >
          <Text style={{ color: palette.ctaFg, fontSize: 14, lineHeight: 20 }}>{current.q}</Text>
        </View>

        <View
          style={{
            marginRight: 18,
            padding: 14,
            borderRadius: 18,
            borderBottomLeftRadius: 6,
            backgroundColor: palette.bg,
            borderWidth: 1,
            borderColor: palette.border,
            gap: 12,
          }}
        >
          <Text style={{ color: palette.ink, fontSize: 14, lineHeight: 21 }}>{current.a}</Text>
          <Pressable
            disabled={!current.found || !current.noteId}
            onPress={() => current.noteId && openNote(current.noteId)}
            style={{
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: palette.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {current.found ? (
              <Play size={13} color={palette.accent} />
            ) : (
              <Shield size={13} color={palette.muted} />
            )}
            <Text
              style={{
                color: current.found ? palette.accent : palette.muted,
                fontSize: 12,
                fontWeight: current.found ? '600' : '400',
              }}
            >
              {current.source}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {error && (
        <Text style={{ color: palette.record, fontSize: 12, marginBottom: 6 }}>{error}</Text>
      )}

      {/* Exact 3.1 Bottom Input Bar with Circular ↑ Send Button */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingLeft: 14,
          paddingRight: 8,
          paddingVertical: 6,
          borderRadius: 14,
          backgroundColor: palette.bg,
          borderWidth: 1,
          borderColor: error ? palette.record : palette.border,
        }}
      >
        <TextInput
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            if (error) setError(null);
          }}
          placeholder="Ask anything in your notes..."
          placeholderTextColor={palette.muted}
          returnKeyType="send"
          onSubmitEditing={submitQuestion}
          style={{ flex: 1, color: palette.ink, fontSize: 14, paddingVertical: 6 }}
        />
        <Pressable
          disabled={loading}
          onPress={submitQuestion}
          style={{
            width: 30,
            height: 30,
            borderRadius: 999,
            backgroundColor: palette.cta,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {loading ? (
            <ActivityIndicator size="small" color={palette.ctaFg} />
          ) : (
            <ArrowUp size={15} color={palette.ctaFg} />
          )}
        </Pressable>
      </View>
    </View>
  );
}
