import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Cloud, Shield } from 'lucide-react-native';
import type { Palette } from '../theme/tokens';
import type { NoteItem } from '../store/useAppStore';

interface Props {
  note: NoteItem;
  palette: Palette;
  onComplete: () => void;
}

/**
 * Exact 1.4 Processing & Blended AI pipeline screen from approved design mocks.
 */
export function ProcessingScreen({ note, palette, onComplete }: Props) {
  const [stage, setStage] = useState<1 | 2 | 3 | 4>(1);

  useEffect(() => {
    const t1 = setTimeout(() => setStage(2), 550);
    const t2 = setTimeout(() => setStage(3), 1100);
    const t3 = setTimeout(() => setStage(4), 1750);
    const t4 = setTimeout(() => onComplete(), 2400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete]);

  const steps = [
    { num: 1, label: `1. Speech-to-text (${note.language})` },
    { num: 2, label: '2. Speaker diarization' },
    { num: 3, label: `3. Blend ${Math.max(1, note.marks.length)} live jot(s) + verify` },
    { num: 4, label: '4. pgvector & MCP index' },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.surface }}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: 18,
        paddingBottom: 24,
        flexGrow: 1,
        justifyContent: 'space-between',
        gap: 16,
      }}
    >
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: palette.ink, fontSize: 18, fontWeight: '700' }}>
            Processing note
          </Text>
          <View
            style={{
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 8,
              backgroundColor: palette.accentSoft,
            }}
          >
            <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
              {stage < 4 ? `ETA ~${(4 - stage) * 6}s` : 'Ready ✓'}
            </Text>
          </View>
        </View>

        {/* Resumable Upload Card */}
        <View
          style={{
            padding: 15,
            borderRadius: 14,
            backgroundColor: palette.bg,
            borderWidth: 1,
            borderColor: palette.border,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Cloud size={15} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                Resumable upload
              </Text>
            </View>
            <Text style={{ color: palette.ok, fontSize: 12, fontWeight: '600' }}>
              {Math.max(0.4, (note.duration_seconds * 0.016)).toFixed(1)} MB ✓
            </Text>
          </View>
          <View style={{ height: 6, borderRadius: 999, backgroundColor: palette.border, overflow: 'hidden' }}>
            <View style={{ width: '100%', height: '100%', backgroundColor: palette.ok }} />
          </View>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            Wi-Fi → 5G resumed cleanly · 0 chunks lost
          </Text>
        </View>

        {/* 4-Step Pipeline Progress */}
        <View style={{ gap: 10 }}>
          <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>
            Pipeline progress
          </Text>
          {steps.map(({ num, label }) => {
            const done = stage > num || stage === 4;
            const active = stage === num && stage < 4;
            return (
              <View
                key={num}
                style={{
                  padding: 13,
                  borderRadius: 13,
                  backgroundColor: active ? palette.subtle : palette.bg,
                  borderWidth: 1,
                  borderColor: active ? palette.accent : palette.border,
                  opacity: !done && !active ? 0.6 : 1,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: palette.ink, fontSize: 13, fontWeight: active ? '600' : '400', flex: 1 }}>
                    {label}
                  </Text>
                  {done ? (
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 6,
                        backgroundColor: palette.okSoft,
                      }}
                    >
                      <Text style={{ color: palette.ok, fontSize: 11, fontWeight: '600' }}>Done</Text>
                    </View>
                  ) : active ? (
                    <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '600' }}>
                      Active
                    </Text>
                  ) : (
                    <Text style={{ color: palette.muted, fontSize: 11 }}>Queued</Text>
                  )}
                </View>

                {active && (
                  <View style={{ height: 4, borderRadius: 999, backgroundColor: palette.border, overflow: 'hidden' }}>
                    <View style={{ width: '72%', height: '100%', backgroundColor: palette.accent }} />
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Pressable
          onPress={onComplete}
          style={{
            paddingVertical: 13,
            borderRadius: 13,
            backgroundColor: palette.cta,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: palette.ctaFg, fontSize: 14, fontWeight: '600' }}>
            Open Summary Now →
          </Text>
        </Pressable>

        <View
          style={{
            padding: 12,
            borderRadius: 12,
            backgroundColor: palette.subtle,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Shield size={14} color={palette.muted} />
          <Text style={{ color: palette.muted, fontSize: 12, flex: 1 }}>
            Offline encrypted backup kept until synced.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}
