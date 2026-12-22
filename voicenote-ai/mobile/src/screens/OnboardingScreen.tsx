import React, { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Globe,
  MessageSquare,
  Mic,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import type { Palette } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { completeOnboardingRemote } from '../services/api';

interface Props {
  palette: Palette;
}

const USE_CASES = [
  { id: 'meetings', label: 'Meetings & Calls', desc: 'Action items, decisions, speaker labels', Icon: Mic },
  { id: 'dictation', label: '1-Tap Quick Dictation', desc: 'Strip um/uh fillers into clean text', Icon: Sparkles },
  { id: 'lectures', label: 'Lectures & Study', desc: 'Structured notes & flashcards from class', Icon: BookOpen },
  { id: 'whatsapp', label: 'WhatsApp & Hinglish', desc: 'Mixed-language voice notes to summaries', Icon: MessageSquare },
];

const LANGUAGES = [
  'Auto-Detect (50+ languages)',
  'Hinglish (Hindi + English)',
  'English (US / UK)',
  'Español / Spanglish',
  'Deutsch / Français',
  '日本語 / 한국어 / العربية',
];

export function OnboardingScreen({ palette }: Props) {
  const { session, completeOnboarding, showToast } = useAppStore();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedUseCase, setSelectedUseCase] = useState<string>('');
  const [selectedLang, setSelectedLang] = useState<string>(LANGUAGES[0]);
  const [autoDelete, setAutoDelete] = useState<boolean>(true);
  const [stepError, setStepError] = useState<string | null>(null);

  async function handleFinish() {
    if (session?.token) {
      await completeOnboardingRemote(session.token, {
        use_case: selectedUseCase || 'meetings',
        language: selectedLang,
        auto_delete_audio: autoDelete,
      });
    }
    await completeOnboarding(selectedUseCase || 'meetings', selectedLang, autoDelete);
    showToast('Workspace ready! Welcome to VoiceNote AI.', 'ok');
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 20, gap: 18, flexGrow: 1, justifyContent: 'space-between' }}
    >
      <View style={{ gap: 18 }}>
        {/* Progress bar */}
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>
              STEP {step} OF 3
            </Text>
            <Text style={{ color: palette.muted, fontSize: 12 }}>
              {session?.email}
            </Text>
          </View>
          <View
            style={{
              height: 5,
              borderRadius: 999,
              backgroundColor: palette.subtle,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${(step / 3) * 100}%`,
                height: '100%',
                backgroundColor: palette.accent,
                borderRadius: 999,
              }}
            />
          </View>
        </View>

        {step === 1 && (
          <View style={{ gap: 12 }}>
            <Text style={{ color: palette.ink, fontSize: 22, fontWeight: '700' }}>
              What will you capture most?
            </Text>
            <Text style={{ color: palette.muted, fontSize: 13 }}>
              We tailor your default summary templates and quick-action shortcuts.
            </Text>

            {USE_CASES.map(({ id, label, desc, Icon }) => {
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
                    gap: 12,
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: active ? palette.accentSoft : palette.surface,
                    borderWidth: 1.5,
                    borderColor: active ? palette.accent : palette.border,
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: active ? palette.accent : palette.subtle,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={18} color={active ? palette.accentFg : palette.ink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '600' }}>
                      {label}
                    </Text>
                    <Text style={{ color: palette.muted, fontSize: 12 }}>{desc}</Text>
                  </View>
                  {active && <CheckCircle2 size={18} color={palette.accent} />}
                </Pressable>
              );
            })}
            {stepError && (
              <Text style={{ color: palette.record, fontSize: 12, fontWeight: '600' }}>
                {stepError}
              </Text>
            )}
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Globe size={20} color={palette.accent} />
              <Text style={{ color: palette.ink, fontSize: 22, fontWeight: '700' }}>
                Speech &amp; mixed-language mode
              </Text>
            </View>
            <Text style={{ color: palette.muted, fontSize: 13 }}>
              Auto-detects 50+ languages including Hinglish, Spanglish, and Franglais mid-sentence.
            </Text>

            {LANGUAGES.map((lang) => {
              const active = selectedLang === lang;
              return (
                <Pressable
                  key={lang}
                  onPress={() => setSelectedLang(lang)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: active ? palette.accentSoft : palette.surface,
                    borderWidth: 1.5,
                    borderColor: active ? palette.accent : palette.border,
                  }}
                >
                  <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>{lang}</Text>
                  {active && <CheckCircle2 size={18} color={palette.accent} />}
                </Pressable>
              );
            })}
          </View>
        )}

        {step === 3 && (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={22} color={palette.ok} />
              <Text style={{ color: palette.ink, fontSize: 22, fontWeight: '700' }}>
                Bot-Free &amp; Privacy-First
              </Text>
            </View>
            <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 20 }}>
              VoiceNote AI never joins your Zoom/Meet calls as an awkward bot and never trains AI
              models on your recordings.
            </Text>

            <View
              style={{
                backgroundColor: palette.surface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: palette.border,
                padding: 16,
                gap: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>
                    Auto-delete raw audio after 30 days
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>
                    Keeps your transcripts &amp; summaries forever while minimizing cloud storage.
                  </Text>
                </View>
                <Switch
                  value={autoDelete}
                  onValueChange={setAutoDelete}
                  trackColor={{ false: palette.border, true: palette.accent }}
                />
              </View>
            </View>

            <View
              style={{
                backgroundColor: palette.okSoft,
                borderRadius: 14,
                padding: 14,
                gap: 6,
              }}
            >
              <Text style={{ color: palette.ok, fontSize: 13, fontWeight: '700' }}>
                Your Free Plan Includes:
              </Text>
              <Text style={{ color: palette.ink, fontSize: 12 }}>
                • 120 minutes/month · Background-safe recording + 0 dB Watchdog
              </Text>
              <Text style={{ color: palette.ink, fontSize: 12 }}>
                • Live Scratchpad + Tap-to-Mark + Grounded Ask My Notes
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Bottom Buttons */}
      <View style={{ flexDirection: 'row', gap: 10, paddingTop: 12 }}>
        {step > 1 && (
          <Pressable
            onPress={() => setStep((s) => (s === 3 ? 2 : 1))}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingHorizontal: 16,
              paddingVertical: 13,
              borderRadius: 12,
              backgroundColor: palette.subtle,
              borderWidth: 1,
              borderColor: palette.border,
            }}
          >
            <ArrowLeft size={16} color={palette.ink} />
            <Text style={{ color: palette.ink, fontWeight: '600' }}>Back</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => {
            if (step === 1) {
              if (!selectedUseCase) {
                setStepError('Please select a primary use case to continue.');
                return;
              }
              setStep(2);
            } else if (step === 2) {
              setStep(3);
            } else {
              handleFinish();
            }
          }}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            paddingVertical: 13,
            borderRadius: 12,
            backgroundColor: palette.accent,
          }}
        >
          <Text style={{ color: palette.accentFg, fontSize: 15, fontWeight: '700' }}>
            {step === 3 ? 'Enter VoiceNote Studio' : 'Continue'}
          </Text>
          <ArrowRight size={16} color={palette.accentFg} />
        </Pressable>
      </View>
    </ScrollView>
  );
}
