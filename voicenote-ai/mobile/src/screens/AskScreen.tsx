import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowUpRight, Search, ShieldCheck, Sparkles } from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { validateAskQuery } from '../utils/validation';
import { askNotesRemote } from '../services/api';

interface Props {
  palette: Palette;
  locale: LocaleMeta;
}

interface CitationResult {
  noteId: string;
  noteTitle: string;
  time: string;
  quote: string;
}

const SUGGESTIONS = [
  'What is our Pro pricing and AI COGS cap?',
  'What did Shubham commit to today?',
  'Why did we choose warm charcoal dark mode?',
  'What is the Bitcoin price in 2030? (Test zero-hallucination)',
];

export function AskScreen({ palette, locale }: Props) {
  const { session, notes, openNote } = useAppStore();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [citations, setCitations] = useState<CitationResult[]>([]);
  const [groundedSource, setGroundedSource] = useState<'cloud' | 'local' | null>(null);

  async function runAsk(rawQuery?: string) {
    const q = rawQuery ?? query;
    const check = validateAskQuery(q);
    if (!check.valid || !check.normalized) {
      setError(check.error || 'Enter a question');
      return;
    }
    setError(null);
    setLoading(true);

    // 1. Try live Cloud Run AskNotes API when authenticated with backend token
    if (session?.token && session.token !== 'emulator-verified-session') {
      const res = await askNotesRemote(session.token, check.normalized);
      if (res.ok && res.data?.answer) {
        setAnswer(res.data.answer);
        setCitations(
          (res.data.citations || []).map((c) => ({
            noteId: c.note_id,
            noteTitle: c.title || 'Synced Note',
            time: c.timestamp,
            quote: c.quote,
          }))
        );
        setGroundedSource('cloud');
        setLoading(false);
        return;
      }
    }

    // 2. Strict local cross-library grounded search across ALL user notes (zero hallucination)
    const terms = check.normalized
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['what', 'did', 'the', 'and', 'for', 'our', 'with', 'why'].includes(w));

    const matches: CitationResult[] = [];
    for (const note of notes) {
      for (const turn of note.transcript) {
        const hay = `${note.title} ${note.scratchpad} ${turn.speaker} ${turn.text}`.toLowerCase();
        const score = terms.filter((t) => hay.includes(t)).length;
        if (score >= 1 && (terms.length <= 2 || score >= 2)) {
          matches.push({
            noteId: note.id,
            noteTitle: note.title,
            time: turn.time,
            quote: `${turn.speaker}: "${turn.text}"`,
          });
        }
      }
    }

    if (matches.length > 0) {
      setAnswer(
        `Found ${matches.length} cited passage(s) across your ${notes.length} note(s). Tap any citation below to jump directly to the source note.`
      );
      setCitations(matches.slice(0, 4));
    } else {
      setAnswer(
        'Not found in your notes. VoiceNote AI uses strict grounding and never hallucinates facts outside your recordings.'
      );
      setCitations([]);
    }
    setGroundedSource('local');
    setLoading(false);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
    >
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Sparkles size={18} color={palette.accent} />
          <Text style={{ color: palette.ink, fontSize: 20, fontWeight: '700' }}>
            Ask My Notes
          </Text>
        </View>
        <Text style={{ color: palette.muted, fontSize: 13 }}>
          Cross-library cited answers across all {notes.length} note(s). Strict zero-hallucination
          guardrail.
        </Text>
      </View>

      {/* Query Input */}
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
          <Search size={16} color={palette.muted} />
          <TextInput
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              if (error) setError(null);
            }}
            placeholder={locale.strings.askPlaceholder}
            placeholderTextColor={palette.muted}
            returnKeyType="search"
            onSubmitEditing={() => runAsk()}
            style={{ flex: 1, color: palette.ink, fontSize: 14, paddingVertical: 11 }}
          />
        </View>

        {error && <Text style={{ color: palette.record, fontSize: 12 }}>{error}</Text>}

        <Pressable
          disabled={loading}
          onPress={() => runAsk()}
          style={{
            backgroundColor: palette.accent,
            borderRadius: 12,
            paddingVertical: 12,
            alignItems: 'center',
          }}
        >
          {loading ? (
            <ActivityIndicator color={palette.accentFg} size="small" />
          ) : (
            <Text style={{ color: palette.accentFg, fontSize: 14, fontWeight: '700' }}>
              Ask Across Library
            </Text>
          )}
        </Pressable>
      </View>

      {/* Suggested Prompts */}
      <View style={{ gap: 8 }}>
        <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>
          Try asking:
        </Text>
        {SUGGESTIONS.map((s) => (
          <Pressable
            key={s}
            onPress={() => {
              setQuery(s);
              runAsk(s);
            }}
            style={{
              backgroundColor: palette.surface,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: palette.border,
              padding: 11,
            }}
          >
            <Text style={{ color: palette.ink, fontSize: 13 }}>{s}</Text>
          </Pressable>
        ))}
      </View>

      {/* Answer & Citations */}
      {answer && (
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
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} color={palette.ok} />
            <Text style={{ color: palette.ok, fontSize: 11, fontWeight: '700' }}>
              {groundedSource === 'cloud'
                ? 'VERIFIED BY CLOUD RUN RAG'
                : 'STRICT GROUNDED LIBRARY SEARCH'}
            </Text>
          </View>
          <Text style={{ color: palette.ink, fontSize: 14, lineHeight: 20 }}>{answer}</Text>

          {citations.map((c, idx) => (
            <Pressable
              key={idx}
              onPress={() => openNote(c.noteId)}
              style={{
                backgroundColor: palette.bg,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: palette.border,
                padding: 12,
                gap: 6,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700' }}>
                  {c.noteTitle}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>
                    {c.time}
                  </Text>
                  <ArrowUpRight size={13} color={palette.accent} />
                </View>
              </View>
              <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>{c.quote}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
