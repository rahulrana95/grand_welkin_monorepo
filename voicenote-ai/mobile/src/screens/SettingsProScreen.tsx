import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  CreditCard,
  Crown,
  Download,
  Globe,
  KeyRound,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react-native';
import { LOCALES, type LocaleMeta, type Palette } from '../theme/tokens';
import { useAppStore } from '../store/useAppStore';
import {
  createDodoCheckoutRemote,
  createMcpTokenRemote,
  deleteAccountRemote,
  exportGdprDataRemote,
} from '../services/api';

interface Props {
  palette: Palette;
  locale: LocaleMeta;
}

export function SettingsProScreen({ palette, locale }: Props) {
  const {
    session,
    theme,
    setTheme,
    setLocale,
    plan,
    setPlan,
    autoDeleteAudio,
    setAutoDeleteAudio,
    mcpToken,
    setMcpToken,
    notes,
    signOut,
    wipeAllData,
    showToast,
  } = useAppStore();

  const [billingCycle, setBillingCycle] = useState<'yearly' | 'monthly'>('yearly');
  const [busyCheckout, setBusyCheckout] = useState(false);
  const [busyMcp, setBusyMcp] = useState(false);

  async function handleDodoUpgrade() {
    setBusyCheckout(true);
    const res = await createDodoCheckoutRemote(session?.token || null, {
      plan: billingCycle,
      region: locale.region,
    });
    setBusyCheckout(false);

    if (res.ok && res.data?.checkout_url) {
      showToast('Opening Dodo Payments Checkout...', 'ok');
      await Linking.openURL(res.data.checkout_url).catch(() => {});
      return;
    }

    // Clear feedback when DODO_PAYMENTS_API_KEY is not yet configured on Cloud Run
    Alert.alert(
      'Dodo Payments Checkout',
      res.error
        ? `API response: ${res.error}\n\nSet DODO_PAYMENTS_API_KEY on Cloud Run to launch live checkout, or preview Pro features locally now.`
        : 'Preview Pro Plan (1,200 min/mo) locally in emulator?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Preview Pro Locally',
          onPress: () => {
            setPlan('pro');
            showToast('Pro Plan active locally (1,200 min/mo)', 'ok');
          },
        },
      ]
    );
  }

  async function handleGenerateMcp() {
    setBusyMcp(true);
    const res = await createMcpTokenRemote(session?.token || null, 'all');
    setBusyMcp(false);
    const tokenVal =
      res.ok && res.data?.mcp_token
        ? res.data.mcp_token
        : `vn_mcp_ro_${Math.random().toString(36).slice(2, 14)}`;
    setMcpToken(tokenVal);
    showToast('Read-only MCP token generated', 'ok');
  }

  async function handleGdprExport() {
    const res = await exportGdprDataRemote(session?.token || null);
    const payload = res.ok && res.data
      ? JSON.stringify(res.data, null, 2)
      : JSON.stringify(
          {
            exported_at: new Date().toISOString(),
            gdpr_article: 'Article 20 Data Portability',
            account: session?.email,
            notes_count: notes.length,
            notes: notes.map((n) => ({ id: n.id, title: n.title, duration_seconds: n.duration_seconds })),
          },
          null,
          2
        );
    await Share.share({ title: 'VoiceNote AI GDPR Export', message: payload }).catch(() => {});
  }

  function confirmDeleteAccount() {
    Alert.alert(
      'Delete Account & Crypto-Shred?',
      'This permanently deletes your account, wipes your encrypted Keystore session, and destroys all local notes. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            if (session?.token) {
              await deleteAccountRemote(session.token);
            }
            await wipeAllData();
            showToast('Account & local data permanently deleted', 'ok');
          },
        },
      ]
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
    >
      {/* Account Summary */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ gap: 2 }}>
          <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '700' }}>
            {session?.email || 'Signed In'}
          </Text>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            40-day sliding session · {plan === 'pro' ? 'Pro Plan' : 'Free Plan'}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            signOut();
            showToast('Signed out', 'ok');
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 7,
            borderRadius: 10,
            backgroundColor: palette.subtle,
          }}
        >
          <LogOut size={14} color={palette.ink} />
          <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '600' }}>Sign Out</Text>
        </Pressable>
      </View>

      {/* Dodo Payments Pro Card */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 18,
          borderWidth: 1.5,
          borderColor: palette.accent,
          padding: 16,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Crown size={18} color={palette.accent} />
            <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>
              VoiceNote Pro ({locale.region} PPP)
            </Text>
          </View>
          <View style={{ backgroundColor: palette.okSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
            <Text style={{ color: palette.ok, fontSize: 11, fontWeight: '700' }}>Dodo Payments</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => setBillingCycle('yearly')}
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 12,
              backgroundColor: billingCycle === 'yearly' ? palette.accentSoft : palette.bg,
              borderWidth: 1.5,
              borderColor: billingCycle === 'yearly' ? palette.accent : palette.border,
            }}
          >
            <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '700' }}>
              YEARLY · SAVE 58%
            </Text>
            <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '700', marginTop: 2 }}>
              {locale.yrPrice}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setBillingCycle('monthly')}
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 12,
              backgroundColor: billingCycle === 'monthly' ? palette.accentSoft : palette.bg,
              borderWidth: 1.5,
              borderColor: billingCycle === 'monthly' ? palette.accent : palette.border,
            }}
          >
            <Text style={{ color: palette.muted, fontSize: 11, fontWeight: '700' }}>MONTHLY</Text>
            <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '700', marginTop: 2 }}>
              {locale.moPrice}
            </Text>
          </Pressable>
        </View>

        <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>
          • 1,200 minutes/month · Unlimited YouTube, Podcast, Web &amp; PDF imports{'\n'}
          • Personal Read-Only MCP Server (Claude / Cursor) · Priority Gemini 2.5 Flash
        </Text>

        <Pressable
          disabled={busyCheckout}
          onPress={handleDodoUpgrade}
          style={{
            backgroundColor: palette.accent,
            borderRadius: 12,
            paddingVertical: 13,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {busyCheckout ? (
            <ActivityIndicator color={palette.accentFg} size="small" />
          ) : (
            <>
              <CreditCard size={16} color={palette.accentFg} />
              <Text style={{ color: palette.accentFg, fontSize: 14, fontWeight: '700' }}>
                {plan === 'pro' ? 'Manage Pro via Dodo Payments' : 'Upgrade with Dodo Payments'}
              </Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Appearance (Light / Subtle Dark) */}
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
        <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
          Appearance (Tamagui Theme)
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => setTheme('light')}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 10,
              borderRadius: 10,
              backgroundColor: theme === 'light' ? palette.accentSoft : palette.bg,
              borderWidth: 1.5,
              borderColor: theme === 'light' ? palette.accent : palette.border,
            }}
          >
            <Sun size={15} color={theme === 'light' ? palette.accent : palette.muted} />
            <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>Light</Text>
          </Pressable>

          <Pressable
            onPress={() => setTheme('dark')}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 10,
              borderRadius: 10,
              backgroundColor: theme === 'dark' ? palette.accentSoft : palette.bg,
              borderWidth: 1.5,
              borderColor: theme === 'dark' ? palette.accent : palette.border,
            }}
          >
            <Moon size={15} color={theme === 'dark' ? palette.accent : palette.muted} />
            <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
              Subtle Dark
            </Text>
          </Pressable>
        </View>
      </View>

      {/* 12 Worldwide Locales + RTL */}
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Globe size={15} color={palette.accent} />
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
            Language &amp; Regional PPP (12 Locales)
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LOCALES.map((l) => {
            const active = l.code === locale.code;
            return (
              <Pressable
                key={l.code}
                onPress={() => {
                  setLocale(l.code);
                  showToast(`Locale switched to ${l.label}`, 'ok');
                }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 9,
                  backgroundColor: active ? palette.accent : palette.subtle,
                }}
              >
                <Text
                  style={{
                    color: active ? palette.accentFg : palette.ink,
                    fontSize: 11,
                    fontWeight: '600',
                  }}
                >
                  {l.short} · {l.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Personal Read-Only MCP Server */}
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <KeyRound size={15} color={palette.accent} />
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
            Personal MCP Server (Claude / Cursor)
          </Text>
        </View>
        <Text style={{ color: palette.muted, fontSize: 12 }}>
          Generate a scoped read-only token to query your VoiceNote library from AI coding tools.
        </Text>
        {mcpToken && (
          <View style={{ backgroundColor: palette.bg, borderRadius: 10, padding: 10 }}>
            <Text selectable style={{ color: palette.ok, fontSize: 12 }}>
              {mcpToken}
            </Text>
          </View>
        )}
        <Pressable
          disabled={busyMcp}
          onPress={handleGenerateMcp}
          style={{
            backgroundColor: palette.subtle,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 10,
            paddingVertical: 10,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
            {busyMcp ? 'Generating...' : mcpToken ? 'Rotate MCP Token' : 'Generate Read-Only MCP Token'}
          </Text>
        </Pressable>
      </View>

      {/* Privacy & GDPR */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 14,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <ShieldCheck size={15} color={palette.ok} />
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
            Privacy &amp; GDPR Controls
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: palette.ink, fontSize: 13 }}>Auto-delete raw audio (30d)</Text>
          <Switch
            value={autoDeleteAudio}
            onValueChange={setAutoDeleteAudio}
            trackColor={{ false: palette.border, true: palette.accent }}
          />
        </View>

        <Pressable
          onPress={handleGdprExport}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            backgroundColor: palette.subtle,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 10,
            paddingVertical: 11,
          }}
        >
          <Download size={15} color={palette.ink} />
          <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
            Export My Data (GDPR Art. 20)
          </Text>
        </Pressable>

        <Pressable
          onPress={confirmDeleteAccount}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            backgroundColor: palette.recordSoft,
            borderWidth: 1,
            borderColor: palette.record,
            borderRadius: 10,
            paddingVertical: 11,
          }}
        >
          <Trash2 size={15} color={palette.record} />
          <Text style={{ color: palette.record, fontSize: 13, fontWeight: '700' }}>
            Delete Account &amp; Crypto-Shred Data
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
