import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import {
  Bell,
  BookOpen,
  Briefcase,
  Check,
  Globe,
  Mic,
  PenLine,
  Shield,
} from 'lucide-react-native';
import type { Palette } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';

interface Props {
  palette: Palette;
}

const USE_CASES = [
  { id: 'meetings', label: 'Meetings (No bots)', Icon: Briefcase },
  { id: 'lectures', label: 'Lectures & study', Icon: BookOpen },
  { id: 'hinglish', label: 'Hinglish / Multilingual', Icon: Globe },
  { id: 'dictation', label: 'Quick clean dictation', Icon: PenLine },
];

function HeroWaveformCard({ palette }: { palette: Palette }) {
  return (
    <View
      style={{
        borderRadius: 14,
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.bg,
        overflow: 'hidden',
      }}
    >
      <Svg width="100%" height={92} viewBox="0 0 280 86" fill="none">
        <Defs>
          <LinearGradient id="vnGrad" x1="0" y1="0" x2="280" y2="86" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor="#7F8FFF" stopOpacity="0.22" />
            <Stop offset="100%" stopColor="#5EC293" stopOpacity="0.06" />
          </LinearGradient>
        </Defs>
        <Rect width="280" height="86" rx="12" fill="url(#vnGrad)" />
        <Path
          d="M16 48 C40 48, 46 22, 66 22 C86 22, 92 66, 114 66 C136 66, 142 16, 164 16 C186 16, 192 58, 214 58 C232 58, 240 38, 264 38"
          stroke="#7F8FFF"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <Path
          d="M16 48 C46 48, 56 32, 78 32 C100 32, 108 58, 132 58 C156 58, 162 28, 186 28 C210 28, 218 50, 264 50"
          stroke="#5EC293"
          strokeWidth="1.4"
          strokeOpacity="0.55"
          strokeLinecap="round"
        />
        <Circle cx="66" cy="22" r="3.5" fill="#7F8FFF" />
        <Circle cx="164" cy="16" r="4" fill="#E36B6B" />
        <Circle cx="214" cy="58" r="3.5" fill="#5EC293" />
        <Rect x="176" y="8" width="66" height="17" rx="5" fill="#1A1D23" fillOpacity="0.92" />
        <SvgText x="182" y="19" fill="#E2E5EC" fontSize="8.5" fontFamily="monospace">
          04:12 Cited
        </SvgText>
      </Svg>
    </View>
  );
}

export function OnboardingScreen({ palette }: Props) {
  const { completeOnboarding } = useAppStore();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedUseCase, setSelectedUseCase] = useState<string>('');
  const [stepError, setStepError] = useState<string | null>(null);

  async function finishOnboarding() {
    const lang =
      selectedUseCase === 'hinglish' ? 'Hinglish (Hindi + English)' : 'Auto-Detect (50+ languages)';
    await completeOnboarding(selectedUseCase || 'meetings', lang, true);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.surface }}
      contentContainerStyle={{
        paddingHorizontal: 22,
        paddingTop: 18,
        paddingBottom: 24,
        flexGrow: 1,
        justifyContent: 'space-between',
      }}
    >
      <View>
        {/* Exact 1.1 Top Row: Step X of 3 + 3 Pill Indicators */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 22,
          }}
        >
          <Text style={{ color: palette.muted, fontSize: 13, fontWeight: '500' }}>
            Step {step + 1} of 3
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                style={{
                  height: 4,
                  width: i === step ? 24 : 8,
                  borderRadius: 999,
                  backgroundColor: i === step ? palette.accent : palette.border,
                }}
              />
            ))}
          </View>
        </View>

        {step === 0 && (
          <View style={{ gap: 14 }}>
            <View style={{ gap: 5 }}>
              <Text style={{ color: palette.ink, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 }}>
                What do you capture most?
              </Text>
              <Text style={{ color: palette.muted, fontSize: 14, lineHeight: 20 }}>
                Sets your default template. Change anytime.
              </Text>
            </View>

            <View style={{ marginTop: 4 }}>
              <HeroWaveformCard palette={palette} />
            </View>

            <View style={{ gap: 10, marginTop: 4 }}>
              {USE_CASES.map(({ id, label, Icon }) => {
                const active = selectedUseCase === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => {
                      setSelectedUseCase(id);
                      setStepError(null);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingHorizontal: 15,
                      paddingVertical: 14,
                      borderRadius: 14,
                      backgroundColor: active ? palette.subtle : palette.bg,
                      borderWidth: 1,
                      borderColor: active ? palette.accent : palette.border,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Icon size={17} color={palette.accent} />
                      <Text
                        style={{
                          color: palette.ink,
                          fontSize: 14,
                          fontWeight: active ? '600' : '400',
                        }}
                      >
                        {label}
                      </Text>
                    </View>
                    <View
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 999,
                        borderWidth: 1.5,
                        borderColor: active ? palette.accent : palette.border,
                        backgroundColor: active ? palette.accent : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {active && <Check size={11} color={palette.accentFg} strokeWidth={3} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {stepError && (
              <Text style={{ color: palette.record, fontSize: 12, fontWeight: '600' }}>
                {stepError}
              </Text>
            )}
          </View>
        )}

        {step === 1 && (
          <View style={{ gap: 14 }}>
            <View style={{ gap: 5 }}>
              <Text style={{ color: palette.ink, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 }}>
                Bot-free &amp; background safe
              </Text>
              <Text style={{ color: palette.muted, fontSize: 14, lineHeight: 20 }}>
                No awkward bots joining your Zoom/Meet calls.
              </Text>
            </View>

            <View
              style={{
                marginTop: 8,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: palette.border,
                backgroundColor: palette.bg,
                overflow: 'hidden',
              }}
            >
              <View style={{ padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ marginTop: 2 }}>
                  <Mic size={18} color={palette.accent} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>
                    Mic + Live Activity
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>
                    Dynamic Island shows live recording status so you never lose a meeting.
                  </Text>
                </View>
              </View>

              <View style={{ height: 1, backgroundColor: palette.border }} />

              <View style={{ padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ marginTop: 2 }}>
                  <Bell size={18} color={palette.accent} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>
                    Watchdog &amp; trial alerts
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>
                    Instant alert if mic goes silent, plus 2-day trial renewal reminder.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: 14 }}>
            <View style={{ gap: 5 }}>
              <Text style={{ color: palette.ink, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 }}>
                Private by default
              </Text>
              <Text style={{ color: palette.muted, fontSize: 14, lineHeight: 20 }}>
                GDPR &amp; EU-ready from day one.
              </Text>
            </View>

            <View style={{ marginTop: 8, gap: 12 }}>
              <View
                style={{
                  padding: 16,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: palette.border,
                  backgroundColor: palette.bg,
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Shield size={16} color={palette.ink} />
                  <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>
                    Recording consent
                  </Text>
                </View>
                <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>
                  Always inform participants before recording calls or meetings.
                </Text>
              </View>

              <View
                style={{
                  padding: 16,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: palette.border,
                  backgroundColor: palette.bg,
                  gap: 6,
                }}
              >
                <Text style={{ color: palette.ok, fontSize: 14, fontWeight: '600' }}>
                  Zero AI training on your audio
                </Text>
                <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>
                  Auto-delete audio after transcription, or delete your account anytime.
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Exact 1.1 Bottom CTA + Footer */}
      <View style={{ gap: 12, paddingTop: 20 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {step > 0 && (
            <Pressable
              onPress={() => setStep((s) => (s === 2 ? 1 : 0))}
              style={{
                paddingHorizontal: 18,
                paddingVertical: 14,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: palette.border,
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>Back</Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => {
              if (step === 0) {
                if (!selectedUseCase) {
                  setStepError('Select what you capture most to continue.');
                  return;
                }
                setStep(1);
              } else if (step === 1) {
                setStep(2);
              } else {
                finishOnboarding();
              }
            }}
            style={{
              flex: 1,
              paddingVertical: 14,
              borderRadius: 14,
              backgroundColor: palette.cta,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: palette.ctaFg, fontSize: 15, fontWeight: '600' }}>
              {step === 2 ? 'Continue with Apple / Google' : 'Continue'}
            </Text>
          </Pressable>
        </View>

        <Text style={{ color: palette.muted, fontSize: 12, textAlign: 'center' }}>
          12+ UI locales · 50+ STT languages
        </Text>
      </View>
    </ScrollView>
  );
}
