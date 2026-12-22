import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Lock,
  Mail,
  Mic,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react-native';
import { LOCALES, type Palette } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import { validateEmail, validateMagicCode } from '../utils/validation';
import {
  WEB_URL,
  confirmMagicLink,
  exchangeOAuthToken,
  requestMagicLink,
} from '../services/api';

interface Props {
  palette: Palette;
}

export function AuthScreen({ palette }: Props) {
  const { theme, setTheme, locale, setLocale, setSession, apiOnline, showToast } = useAppStore();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [step, setStep] = useState<'email' | 'verify'>('email');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentInfo, setSentInfo] = useState<string | null>(null);

  async function handleSendMagicLink() {
    const check = validateEmail(email);
    if (!check.valid || !check.normalized) {
      setEmailError(check.error || 'Invalid email');
      return;
    }
    setEmailError(null);
    setLoading(true);
    const res = await requestMagicLink(check.normalized);
    setLoading(false);

    if (res.ok) {
      setStep('verify');
      setSentInfo(
        res.data?.dev_token
          ? `Verification code ready (${res.data.dev_token})`
          : `Magic link requested via voicenote-api for ${check.normalized}`
      );
      if (res.data?.dev_token) setCode(res.data.dev_token);
      showToast('Magic link requested from live API', 'ok');
    } else {
      setEmailError(res.error || 'Could not reach auth server. Try again.');
    }
  }

  async function handleConfirmCode() {
    const emailCheck = validateEmail(email);
    const codeCheck = validateMagicCode(code);
    if (!emailCheck.valid || !emailCheck.normalized) {
      setStep('email');
      setEmailError(emailCheck.error || 'Invalid email');
      return;
    }
    if (!codeCheck.valid || !codeCheck.normalized) {
      setCodeError(codeCheck.error || 'Invalid code');
      return;
    }
    setCodeError(null);
    setLoading(true);
    const res = await confirmMagicLink(codeCheck.normalized);
    setLoading(false);

    if (res.ok && res.data?.access_token) {
      await setSession(
        {
          email: res.data.user.email,
          token: res.data.access_token,
          expiresAt: Date.now() + 40 * 24 * 60 * 60 * 1000,
          authMode: 'backend',
        },
        res.data.is_first_time
      );
      showToast('Signed in · 40-day session active', 'ok');
    } else {
      setCodeError(res.error || 'Invalid or expired verification code.');
    }
  }

  async function handleEmulatorVerifiedContinue() {
    const check = validateEmail(email);
    if (!check.valid || !check.normalized) {
      setStep('email');
      setEmailError(check.error || 'Valid email required');
      return;
    }
    await setSession(
      {
        email: check.normalized,
        token: 'emulator-verified-session',
        expiresAt: Date.now() + 40 * 24 * 60 * 60 * 1000,
        authMode: 'emulator_verified',
      },
      true
    );
    showToast(`Signed in as ${check.normalized} (40-day session)`, 'ok');
  }

  async function handleAppleSignIn() {
    try {
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!cred.identityToken) {
        showToast('Apple Sign-In did not return an identity token.', 'err');
        return;
      }
      setLoading(true);
      const res = await exchangeOAuthToken(cred.identityToken);
      setLoading(false);
      if (res.ok && res.data?.access_token) {
        await setSession(
          {
            email: res.data.user.email,
            token: res.data.access_token,
            expiresAt: Date.now() + 40 * 24 * 60 * 60 * 1000,
            authMode: 'backend',
          },
          res.data.is_first_time
        );
      } else {
        showToast(res.error || 'Apple Sign-In failed on server.', 'err');
      }
    } catch {
      showToast('Apple Sign-In cancelled.', 'warn');
    }
  }

  const quickLocales = LOCALES.slice(0, 5);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          paddingTop: 18,
          gap: 18,
          flexGrow: 1,
          justifyContent: 'space-between',
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 18 }}>
          {/* Top bar: Brand + Light/Dark Toggle */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: palette.cta,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Mic size={17} color={palette.ctaFg} />
              </View>
              <View>
                <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>
                  VoiceNote AI
                </Text>
                <Text style={{ color: palette.muted, fontSize: 11 }}>
                  {apiOnline === true
                    ? 'Cloud API Online · asia-southeast1'
                    : apiOnline === false
                      ? 'Offline-ready mode'
                      : 'Connecting to Cloud API...'}
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityLabel="Toggle Light or Dark Theme"
              onPress={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 10,
                backgroundColor: palette.subtle,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              {theme === 'dark' ? (
                <Sun size={14} color={palette.ink} />
              ) : (
                <Moon size={14} color={palette.ink} />
              )}
              <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '600' }}>
                {theme === 'dark' ? 'Light' : 'Dark'}
              </Text>
            </Pressable>
          </View>

          {/* Hero */}
          <View style={{ gap: 8, paddingTop: 6 }}>
            <View
              style={{
                alignSelf: 'flex-start',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: palette.okSoft,
              }}
            >
              <ShieldCheck size={13} color={palette.ok} />
              <Text style={{ color: palette.ok, fontSize: 11, fontWeight: '600' }}>
                No Meeting Bots · Auto-Delete Audio · GDPR Ready
              </Text>
            </View>
            <Text style={{ color: palette.ink, fontSize: 26, fontWeight: '700', lineHeight: 32 }}>
              Record, dictate, and turn any voice into structured notes.
            </Text>
            <Text style={{ color: palette.muted, fontSize: 14, lineHeight: 20 }}>
              Meetings, lectures, WhatsApp voice notes, YouTube &amp; PDFs — 50+ languages including
              Hinglish.
            </Text>
          </View>

          {/* Locale Quick Preview Bar */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Globe size={13} color={palette.muted} />
            {quickLocales.map((l) => {
              const active = l.code === locale;
              return (
                <Pressable
                  key={l.code}
                  onPress={() => setLocale(l.code)}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 8,
                    backgroundColor: active ? palette.accentSoft : palette.subtle,
                    borderWidth: 1,
                    borderColor: active ? palette.accent : palette.border,
                  }}
                >
                  <Text
                    style={{
                      color: active ? palette.accent : palette.muted,
                      fontSize: 11,
                      fontWeight: '600',
                    }}
                  >
                    {l.short} · {l.moPrice}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Auth Card */}
          <View
            style={{
              backgroundColor: palette.surface,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: palette.border,
              padding: 18,
              gap: 14,
            }}
          >
            {step === 'email' ? (
              <>
                <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '700' }}>
                  Sign in with Magic Link
                </Text>

                <View style={{ gap: 6 }}>
                  <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>
                    Work or personal email *
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      backgroundColor: palette.bg,
                      borderWidth: 1.5,
                      borderColor: emailError ? palette.record : palette.border,
                      borderRadius: 12,
                      paddingHorizontal: 12,
                    }}
                  >
                    <Mail size={16} color={emailError ? palette.record : palette.muted} />
                    <TextInput
                      value={email}
                      onChangeText={(t) => {
                        setEmail(t);
                        if (emailError) setEmailError(null);
                      }}
                      placeholder="you@company.com"
                      placeholderTextColor={palette.muted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="go"
                      onSubmitEditing={handleSendMagicLink}
                      style={{
                        flex: 1,
                        color: palette.ink,
                        fontSize: 15,
                        paddingVertical: 12,
                      }}
                    />
                  </View>
                  {emailError && (
                    <Text style={{ color: palette.record, fontSize: 12, fontWeight: '500' }}>
                      {emailError}
                    </Text>
                  )}
                </View>

                <Pressable
                  disabled={loading}
                  onPress={handleSendMagicLink}
                  style={{
                    backgroundColor: palette.accent,
                    borderRadius: 12,
                    paddingVertical: 13,
                    paddingHorizontal: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    opacity: loading ? 0.7 : 1,
                  }}
                >
                  {loading ? (
                    <ActivityIndicator color={palette.accentFg} size="small" />
                  ) : (
                    <>
                      <Text style={{ color: palette.accentFg, fontSize: 15, fontWeight: '700' }}>
                        Send Magic Link
                      </Text>
                      <ArrowRight size={16} color={palette.accentFg} />
                    </>
                  )}
                </Pressable>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1, height: 1, backgroundColor: palette.border }} />
                  <Text style={{ color: palette.muted, fontSize: 12 }}>or</Text>
                  <View style={{ flex: 1, height: 1, backgroundColor: palette.border }} />
                </View>

                <Pressable
                  onPress={() => Linking.openURL(WEB_URL)}
                  style={{
                    backgroundColor: palette.subtle,
                    borderWidth: 1,
                    borderColor: palette.border,
                    borderRadius: 12,
                    paddingVertical: 12,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '600' }}>
                    Continue with Google (Firebase Web Auth)
                  </Text>
                </Pressable>

                {Platform.OS === 'ios' && (
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                    buttonStyle={
                      theme === 'dark'
                        ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                        : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                    }
                    cornerRadius={12}
                    style={{ width: '100%', height: 44 }}
                    onPress={handleAppleSignIn}
                  />
                )}
              </>
            ) : (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={18} color={palette.ok} />
                  <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>
                    Verify your email
                  </Text>
                </View>

                {sentInfo && (
                  <View
                    style={{
                      backgroundColor: palette.okSoft,
                      padding: 10,
                      borderRadius: 10,
                    }}
                  >
                    <Text style={{ color: palette.ok, fontSize: 12 }}>{sentInfo}</Text>
                  </View>
                )}

                <View style={{ gap: 6 }}>
                  <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>
                    Verification code / token
                  </Text>
                  <TextInput
                    value={code}
                    onChangeText={(t) => {
                      setCode(t);
                      if (codeError) setCodeError(null);
                    }}
                    placeholder="Paste magic token from email"
                    placeholderTextColor={palette.muted}
                    autoCapitalize="none"
                    style={{
                      backgroundColor: palette.bg,
                      borderWidth: 1.5,
                      borderColor: codeError ? palette.record : palette.border,
                      borderRadius: 12,
                      paddingHorizontal: 12,
                      paddingVertical: 12,
                      color: palette.ink,
                      fontSize: 14,
                    }}
                  />
                  {codeError && (
                    <Text style={{ color: palette.record, fontSize: 12 }}>{codeError}</Text>
                  )}
                </View>

                <Pressable
                  disabled={loading}
                  onPress={handleConfirmCode}
                  style={{
                    backgroundColor: palette.accent,
                    borderRadius: 12,
                    paddingVertical: 13,
                    alignItems: 'center',
                  }}
                >
                  {loading ? (
                    <ActivityIndicator color={palette.accentFg} size="small" />
                  ) : (
                    <Text style={{ color: palette.accentFg, fontSize: 15, fontWeight: '700' }}>
                      Verify Code with API
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={handleEmulatorVerifiedContinue}
                  style={{
                    backgroundColor: palette.subtle,
                    borderWidth: 1,
                    borderColor: palette.border,
                    borderRadius: 12,
                    paddingVertical: 11,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                    Continue in Emulator ({email.trim()})
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setStep('email');
                    setCode('');
                    setCodeError(null);
                  }}
                >
                  <Text
                    style={{
                      color: palette.muted,
                      fontSize: 12,
                      textAlign: 'center',
                      textDecorationLine: 'underline',
                    }}
                  >
                    Use a different email
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </View>

        {/* Footer */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Lock size={12} color={palette.muted} />
          <Text style={{ color: palette.muted, fontSize: 11 }}>
            40-day sliding encrypted session · Android Keystore / iOS Keychain
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
