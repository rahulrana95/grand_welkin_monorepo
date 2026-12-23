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
import { CheckCircle2, ChevronLeft, Mail, Mic } from 'lucide-react-native';
import type { Palette } from '../theme/tokens';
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

/**
 * Minimalist Apple-grade Sign-In screen matching our approved design mocks aesthetic.
 * Strict email & magic-code validation + live Cloud Run voicenote-api wiring.
 */
export function AuthScreen({ palette }: Props) {
  const { theme, setSession, reopenOnboarding, showToast } = useAppStore();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [step, setStep] = useState<'email' | 'verify'>('email');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSendMagicLink() {
    const check = validateEmail(email);
    if (!check.valid || !check.normalized) {
      setEmailError(check.error || 'Enter a valid email address.');
      return;
    }
    setEmailError(null);
    setLoading(true);
    const res = await requestMagicLink(check.normalized);
    setLoading(false);

    if (res.ok) {
      setStep('verify');
      if (res.data?.dev_token) setCode(res.data.dev_token);
      showToast('Verification link sent', 'ok');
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
        false
      );
      showToast('Signed in · 40-day session active', 'ok');
    } else {
      setCodeError(res.error || 'Invalid or expired code.');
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
      false
    );
    showToast(`Signed in as ${check.normalized}`, 'ok');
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
        showToast('Apple Sign-In did not return a token.', 'err');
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
          false
        );
      } else {
        showToast(res.error || 'Apple Sign-In failed.', 'err');
      }
    } catch {
      showToast('Apple Sign-In cancelled.', 'warn');
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.surface }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 16,
          paddingBottom: 28,
          flexGrow: 1,
          justifyContent: 'space-between',
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Minimal Back Button */}
        <Pressable
          onPress={reopenOnboarding}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}
        >
          <ChevronLeft size={18} color={palette.muted} />
          <Text style={{ color: palette.muted, fontSize: 14 }}>Back</Text>
        </Pressable>

        {/* Centered Clean Sign-In Block */}
        <View style={{ gap: 22, paddingVertical: 24 }}>
          <View style={{ alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                backgroundColor: palette.cta,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Mic size={22} color={palette.ctaFg} />
            </View>
            <Text
              style={{
                color: palette.ink,
                fontSize: 22,
                fontWeight: '700',
                letterSpacing: -0.3,
              }}
            >
              {step === 'email' ? 'Sign in to VoiceNote' : 'Check your email'}
            </Text>
            <Text style={{ color: palette.muted, fontSize: 14, textAlign: 'center' }}>
              {step === 'email'
                ? 'Sync notes across iOS, Android, and Web.'
                : `We sent a sign-in link to ${email.trim()}`}
            </Text>
          </View>

          {step === 'email' ? (
            <View style={{ gap: 14 }}>
              {/* Social Sign-In */}
              {Platform.OS === 'ios' && (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                  buttonStyle={
                    theme === 'dark'
                      ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                      : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                  }
                  cornerRadius={14}
                  style={{ width: '100%', height: 48 }}
                  onPress={handleAppleSignIn}
                />
              )}

              {Platform.OS !== 'ios' && (
                <Pressable
                  onPress={() => Linking.openURL(WEB_URL)}
                  style={{
                    height: 48,
                    borderRadius: 14,
                    backgroundColor: palette.bg,
                    borderWidth: 1,
                    borderColor: palette.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '600' }}>
                    Continue with Google
                  </Text>
                </Pressable>
              )}

              {/* Minimal Divider */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 2 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: palette.border }} />
                <Text style={{ color: palette.muted, fontSize: 12 }}>or email</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: palette.border }} />
              </View>

              {/* Email Input */}
              <View style={{ gap: 6 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    backgroundColor: palette.bg,
                    borderWidth: 1,
                    borderColor: emailError ? palette.record : palette.border,
                    borderRadius: 14,
                    paddingHorizontal: 14,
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
                      paddingVertical: 13,
                    }}
                  />
                </View>
                {emailError && (
                  <Text style={{ color: palette.record, fontSize: 12 }}>{emailError}</Text>
                )}
              </View>

              {/* High-Contrast CTA matching 1.1 Continue button */}
              <Pressable
                disabled={loading}
                onPress={handleSendMagicLink}
                style={{
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: palette.cta,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? (
                  <ActivityIndicator color={palette.ctaFg} size="small" />
                ) : (
                  <Text style={{ color: palette.ctaFg, fontSize: 15, fontWeight: '600' }}>
                    Send Magic Link
                  </Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: palette.okSoft,
                }}
              >
                <CheckCircle2 size={16} color={palette.ok} />
                <Text style={{ color: palette.ok, fontSize: 12, fontWeight: '600', flex: 1 }}>
                  Magic link requested via Cloud API
                </Text>
              </View>

              <TextInput
                value={code}
                onChangeText={(t) => {
                  setCode(t);
                  if (codeError) setCodeError(null);
                }}
                placeholder="Paste verification code"
                placeholderTextColor={palette.muted}
                autoCapitalize="none"
                style={{
                  backgroundColor: palette.bg,
                  borderWidth: 1,
                  borderColor: codeError ? palette.record : palette.border,
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 13,
                  color: palette.ink,
                  fontSize: 15,
                }}
              />
              {codeError && <Text style={{ color: palette.record, fontSize: 12 }}>{codeError}</Text>}

              <Pressable
                disabled={loading}
                onPress={handleConfirmCode}
                style={{
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: palette.cta,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {loading ? (
                  <ActivityIndicator color={palette.ctaFg} size="small" />
                ) : (
                  <Text style={{ color: palette.ctaFg, fontSize: 15, fontWeight: '600' }}>
                    Verify &amp; Sign In
                  </Text>
                )}
              </Pressable>

              {__DEV__ && (
                <Pressable
                  onPress={handleEmulatorVerifiedContinue}
                  style={{
                    height: 44,
                    borderRadius: 14,
                    backgroundColor: palette.bg,
                    borderWidth: 1,
                    borderColor: palette.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                    Continue in Emulator ({email.trim()})
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => {
                  setStep('email');
                  setCode('');
                  setCodeError(null);
                }}
                style={{ paddingTop: 4 }}
              >
                <Text style={{ color: palette.muted, fontSize: 13, textAlign: 'center' }}>
                  Use a different email
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Clean 1-line Footer */}
        <Text style={{ color: palette.muted, fontSize: 12, textAlign: 'center' }}>
          Private · No meeting bots · 40-day session
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
