'use client';

import React, { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Code,
  Divider,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  CreditCard,
  Download,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { LocaleCode } from '@/store/useAppStore';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4100';

interface BillingStatusResponse {
  locale: string;
  ppp: { currency: string; monthly: string; yearly: string; region: string };
  entitlement: {
    plan: string;
    provider: string;
    status: string;
    minutesLimit: number;
    trialEndsAt?: string | null;
    trialReminder?: { kind: string; deliverAt: string; channels: string[]; status: string } | null;
  };
}

interface McpTokenResponse {
  token_id: string;
  token: string;
  scopes: string[];
  allowed_folders: string[];
  expires_at: string;
}

interface McpAuditEntry {
  ts: string;
  tool: string;
  folder: string;
  status: string;
  note_count?: number;
}

export function Wave45BillingPrivacyMcp({
  token,
  locale,
  onSignOutAfterShred,
}: {
  token: string;
  locale: LocaleCode;
  onSignOutAfterShred: () => void;
}) {
  const [mcpToken, setMcpToken] = useState<McpTokenResponse | null>(null);
  const [mcpRevoked, setMcpRevoked] = useState(false);
  const [mcpResult, setMcpResult] = useState<{ ok: boolean; msg: string; detail?: string } | null>(null);
  const [exportData, setExportData] = useState<Record<string, unknown> | null>(null);
  const [shredResult, setShredResult] = useState<{
    dek_shredded: boolean;
    sessions_revoked: boolean;
    mcp_tokens_revoked: boolean;
    tombstone: { user_id_sha256: string; shredded_at: string };
  } | null>(null);

  const billingQuery = useQuery<BillingStatusResponse>({
    queryKey: ['billing-status', locale, token],
    queryFn: async () => {
      const res = await fetch(`${API}/v1/billing/status?locale=${encodeURIComponent(locale)}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('BILLING_FETCH_FAILED');
      return (await res.json()) as BillingStatusResponse;
    },
    enabled: Boolean(token) && !shredResult,
  });

  const mcpAuditQuery = useQuery<{ entries: McpAuditEntry[] }>({
    queryKey: ['mcp-audit', token],
    queryFn: async () => {
      const res = await fetch(`${API}/v1/mcp/audit`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) return { entries: [] };
      return (await res.json()) as { entries: McpAuditEntry[] };
    },
    enabled: Boolean(token) && !shredResult,
  });

  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const upgradeMutation = useMutation({
    mutationFn: async (plan: 'pro_monthly' | 'pro_yearly' = 'pro_yearly') => {
      setCheckoutNotice(null);
      const res = await fetch(`${API}/v1/billing/checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({
          plan,
          return_url: typeof window !== 'undefined' ? window.location.href : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'CHECKOUT_UNAVAILABLE');
      return data;
    },
    onSuccess: (data) => {
      if (data.checkout_url && typeof window !== 'undefined') {
        window.location.href = data.checkout_url;
      } else {
        setCheckoutNotice('Dodo Payments checkout session created.');
      }
      billingQuery.refetch();
    },
    onError: (err: Error) => {
      setCheckoutNotice(
        err.message === 'DODO_API_KEY_NOT_CONFIGURED'
          ? 'Dodo Payments is ready — set DODO_PAYMENTS_API_KEY & DODO_PAYMENTS_WEBHOOK_SECRET on Cloud Run to accept live payments.'
          : `Checkout error: ${err.message}`
      );
    },
  });

  const cancelTrialMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/billing/cancel-trial-demo`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      return res.json();
    },
    onSuccess: () => billingQuery.refetch(),
  });

  const createMcpTokenMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/mcp/tokens`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ allowed_folders: ['work', 'lectures'], ttl_days: 90 }),
      });
      return (await res.json()) as McpTokenResponse;
    },
    onSuccess: (d) => {
      setMcpToken(d);
      setMcpRevoked(false);
      setMcpResult(null);
    },
  });

  const queryMcpMutation = useMutation({
    mutationFn: async (folder: string) => {
      const res = await fetch(`${API}/v1/mcp/query`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mcp_token: mcpToken?.token || '',
          folder,
          query: 'Q4 pricing margin',
        }),
      });
      const data = await res.json();
      return { ok: res.ok, status: res.status, data };
    },
    onSuccess: (out) => {
      if (out.ok) {
        setMcpResult({
          ok: true,
          msg: `Allowed (${out.data.folder}): ${out.data.matches.length} notes returned`,
          detail: out.data.untrusted_content_notice,
        });
      } else {
        setMcpResult({
          ok: false,
          msg: `Blocked (${out.status}): ${out.data.error}`,
        });
      }
      mcpAuditQuery.refetch();
    },
  });

  const revokeMcpMutation = useMutation({
    mutationFn: async (tokenId: string) => {
      const res = await fetch(`${API}/v1/mcp/tokens/${tokenId}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      return res.json();
    },
    onSuccess: () => {
      setMcpRevoked(true);
      setMcpResult({ ok: false, msg: 'MCP token revoked immediately (SHA-256 invalidated).' });
    },
  });

  const exportGdprMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/privacy/export`, {
        headers: { authorization: `Bearer ${token}` },
      });
      return res.json();
    },
    onSuccess: (d) => setExportData(d),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/privacy/delete-account`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirm: true }),
      });
      return res.json();
    },
    onSuccess: (d) => setShredResult(d),
  });

  const ent = billingQuery.data?.entitlement;
  const ppp = billingQuery.data?.ppp;

  return (
    <Card withBorder radius="md" p="md" mt="md" id="wave45Panel">
      <Stack gap="sm">
        <Group justify="space-between" wrap="wrap">
          <Group gap="xs">
            <ShieldCheck size={18} />
            <Title order={5}>Billing, Personal MCP &amp; GDPR Privacy Controls</Title>
          </Group>
          <Group gap="xs">
            <Badge id="billingPlanBadge" color={ent?.plan === 'pro_yearly' ? 'teal' : 'gray'} variant="light">
              {ent?.plan === 'pro_yearly' ? `Pro · ${ent.minutesLimit} min/mo` : `Free · ${ent?.minutesLimit || 120} min/mo`}
            </Badge>
            {ppp && (
              <Badge id="pppRegionBadge" color="indigo" variant="outline">
                {ppp.region} ({ppp.currency})
              </Badge>
            )}
          </Group>
        </Group>

        <Tabs defaultValue="billing">
          <Tabs.List>
            <Tabs.Tab value="billing" leftSection={<CreditCard size={14} />}>
              Billing &amp; PPP
            </Tabs.Tab>
            <Tabs.Tab value="mcp" leftSection={<Terminal size={14} />}>
              MCP Server
            </Tabs.Tab>
            <Tabs.Tab value="privacy" leftSection={<Lock size={14} />}>
              Privacy &amp; GDPR
            </Tabs.Tab>
          </Tabs.List>

          {/* TAB 1: BILLING & PPP PAYWALL */}
          <Tabs.Panel value="billing" pt="md">
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
              <Paper withBorder p="md" radius="md">
                <Stack gap="xs">
                  <Group justify="space-between">
                    <Text fw={600} size="sm">
                      Localized PPP Pricing ({ppp?.region || 'US & Global'})
                    </Text>
                    <Badge size="xs" variant="light" color="teal">
                      Dodo Payments · Global &amp; India PPP
                    </Badge>
                  </Group>
                  <Group gap="lg" mt={4}>
                    <BoxPricing label="Monthly" price={ppp?.monthly || '$9.99/mo'} />
                    <BoxPricing label="Yearly (Best Value)" price={ppp?.yearly || '$49.99/yr'} highlight />
                  </Group>
                  <Text size="xs" c="dimmed">
                    Includes 1,200 min/mo, Hinglish + 50-language STT, grounded Ask My Notes, and read-only MCP access.
                  </Text>
                  <Group gap="xs" mt="xs">
                    <Button
                      id="startProTrialBtn"
                      size="xs"
                      loading={upgradeMutation.isPending}
                      disabled={ent?.plan === 'pro_yearly'}
                      onClick={() => upgradeMutation.mutate('pro_yearly')}
                    >
                      Upgrade Pro (Dodo Payments)
                    </Button>
                    <Button
                      id="upgradeMonthlyBtn"
                      size="xs"
                      variant="light"
                      loading={upgradeMutation.isPending}
                      disabled={ent?.plan === 'pro_yearly'}
                      onClick={() => upgradeMutation.mutate('pro_monthly')}
                    >
                      Monthly Plan
                    </Button>
                  </Group>
                  {checkoutNotice && (
                    <Alert color="indigo" variant="light" py="xs" mt="xs">
                      <Text size="xs">{checkoutNotice}</Text>
                    </Alert>
                  )}
                </Stack>
              </Paper>

              <Paper withBorder p="md" radius="md">
                <Stack gap="xs">
                  <Text fw={600} size="sm">
                    Unified Entitlement &amp; Trial Reminder Status
                  </Text>
                  <Text size="xs" c="dimmed" id="entitlementStatusText">
                    Plan: <strong>{ent?.plan || 'free'}</strong> · Status: <strong>{ent?.status || 'active'}</strong> · Allowance:{' '}
                    <strong>{ent?.minutesLimit || 120} min/mo</strong>
                  </Text>
                  {ent?.trialReminder ? (
                    <Alert
                      id="trialReminderAlert"
                      color={ent.trialReminder.status === 'pending' ? 'teal' : 'gray'}
                      variant="light"
                      py="xs"
                      icon={<CheckCircle2 size={14} />}
                    >
                      2-Day Pre-Billing Reminder ({ent.trialReminder.channels.join(' + ')}):{' '}
                      <strong>{ent.trialReminder.status}</strong>
                    </Alert>
                  ) : (
                    <Text size="xs" c="dimmed">
                      No trial billing reminder scheduled. Start a 7-day trial to automatically schedule a 48-hour pre-charge notice.
                    </Text>
                  )}
                </Stack>
              </Paper>
            </SimpleGrid>
          </Tabs.Panel>

          {/* TAB 2: READ-ONLY PERSONAL MCP SERVER */}
          <Tabs.Panel value="mcp" pt="md">
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
              <Paper withBorder p="md" radius="md">
                <Stack gap="xs">
                  <Group justify="space-between">
                    <Text fw={600} size="sm">
                      Personal Read-Only MCP Connector
                    </Text>
                    <Badge size="xs" color="indigo" variant="light">
                      SHA-256 · 90d Max TTL
                    </Badge>
                  </Group>
                  <Text size="xs" c="dimmed">
                    Query your notes from Claude or Cursor. Tokens are hashed with SHA-256 server-side and exclude the{' '}
                    <Code>private</Code> folder by default.
                  </Text>
                  <Group gap="xs">
                    <Button
                      id="generateMcpTokenBtn"
                      size="xs"
                      leftSection={<KeyRound size={14} />}
                      loading={createMcpTokenMutation.isPending}
                      onClick={() => createMcpTokenMutation.mutate()}
                    >
                      Generate MCP Token
                    </Button>
                    {mcpToken && !mcpRevoked && (
                      <Button
                        id="revokeMcpTokenBtn"
                        size="xs"
                        variant="light"
                        color="red"
                        leftSection={<Trash2 size={14} />}
                        loading={revokeMcpMutation.isPending}
                        onClick={() => revokeMcpMutation.mutate(mcpToken.token_id)}
                      >
                        Revoke Token
                      </Button>
                    )}
                  </Group>

                  {mcpToken && (
                    <Stack gap={6} mt={4}>
                      <Code block id="mcpTokenDisplay">
                        {mcpToken.token}
                      </Code>
                      <Text size="xs" c="dimmed">
                        Allowed folders: {mcpToken.allowed_folders.join(', ')} · Excluded: private
                      </Text>
                      <Group gap="xs">
                        <Button
                          id="mcpQueryWorkBtn"
                          size="xs"
                          variant="light"
                          color="teal"
                          onClick={() => queryMcpMutation.mutate('work')}
                        >
                          Query work folder
                        </Button>
                        <Button
                          id="mcpQueryPrivateBtn"
                          size="xs"
                          variant="light"
                          color="orange"
                          onClick={() => queryMcpMutation.mutate('private')}
                        >
                          Test private block
                        </Button>
                      </Group>
                    </Stack>
                  )}

                  {mcpResult && (
                    <Alert
                      id="mcpQueryResult"
                      color={mcpResult.ok ? 'teal' : 'red'}
                      variant="light"
                      py="xs"
                      icon={mcpResult.ok ? <CheckCircle2 size={14} /> : <ShieldAlert size={14} />}
                    >
                      <Text size="xs" fw={600}>
                        {mcpResult.msg}
                      </Text>
                      {mcpResult.detail && (
                        <Text size="xs" c="dimmed">
                          {mcpResult.detail}
                        </Text>
                      )}
                    </Alert>
                  )}
                </Stack>
              </Paper>

              <Paper withBorder p="md" radius="md">
                <Stack gap="xs">
                  <Text fw={600} size="sm">
                    User-Visible MCP Access Audit Log
                  </Text>
                  <Divider />
                  {(mcpAuditQuery.data?.entries || []).length === 0 ? (
                    <Text size="xs" c="dimmed">
                      No MCP queries recorded yet. Generate a token and run a query to inspect live audit entries.
                    </Text>
                  ) : (
                    <Stack gap={6} id="mcpAuditList">
                      {(mcpAuditQuery.data?.entries || []).map((entry, idx) => (
                        <Group key={idx} justify="space-between" wrap="nowrap">
                          <Text size="xs" ff="monospace">
                            {entry.tool} ({entry.folder})
                          </Text>
                          <Badge size="xs" color={entry.status === 'ALLOWED' ? 'teal' : 'red'} variant="light">
                            {entry.status}
                          </Badge>
                        </Group>
                      ))}
                    </Stack>
                  )}
                </Stack>
              </Paper>
            </SimpleGrid>
          </Tabs.Panel>

          {/* TAB 3: PRIVACY & GDPR CRYPTO-SHREDDING */}
          <Tabs.Panel value="privacy" pt="md">
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
              <Paper withBorder p="md" radius="md">
                <Stack gap="xs">
                  <Text fw={600} size="sm">
                    GDPR Article 20 — Data Portability Export
                  </Text>
                  <Text size="xs" c="dimmed">
                    Download a complete JSON bundle of your notes, transcripts, entitlement state, and verified per-user DEK envelope status.
                  </Text>
                  <Button
                    id="gdprExportBtn"
                    size="xs"
                    variant="light"
                    leftSection={<Download size={14} />}
                    loading={exportGdprMutation.isPending}
                    disabled={Boolean(shredResult)}
                    onClick={() => exportGdprMutation.mutate()}
                  >
                    Export My Data (JSON)
                  </Button>
                  {exportData && (
                    <Code block id="gdprExportPreview" style={{ maxHeight: 150, overflow: 'auto' }}>
                      {JSON.stringify(exportData, null, 2)}
                    </Code>
                  )}
                </Stack>
              </Paper>

              <Paper withBorder p="md" radius="md">
                <Stack gap="xs">
                  <Text fw={600} size="sm">
                    GDPR Article 17 — Per-User DEK Crypto-Shredding
                  </Text>
                  <Text size="xs" c="dimmed">
                    Permanently zeros your AES-256-GCM Data Encryption Key so historical backups become undecryptable, revokes all sessions and MCP tokens, and writes a SHA-256 tombstone.
                  </Text>
                  <Button
                    id="gdprDeleteBtn"
                    size="xs"
                    color="red"
                    leftSection={<Trash2 size={14} />}
                    loading={deleteAccountMutation.isPending}
                    disabled={Boolean(shredResult)}
                    onClick={() => deleteAccountMutation.mutate()}
                  >
                    Crypto-Shred &amp; Delete Account
                  </Button>
                  {shredResult && (
                    <Alert id="gdprShredAlert" color="red" variant="light" py="xs" icon={<ShieldCheck size={14} />}>
                      <Stack gap={4}>
                        <Text size="xs" fw={600}>
                          Account Permanently Crypto-Shredded (DEK Destroyed)
                        </Text>
                        <Text size="xs">
                          Tombstone SHA-256: <Code>{shredResult.tombstone.user_id_sha256.slice(0, 20)}...</Code>
                        </Text>
                        <Text size="xs">Sessions &amp; MCP tokens revoked immediately.</Text>
                        <Button id="returnToSignInBtn" size="xs" variant="subtle" onClick={onSignOutAfterShred}>
                          Return to Sign-In
                        </Button>
                      </Stack>
                    </Alert>
                  )}
                </Stack>
              </Paper>
            </SimpleGrid>
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </Card>
  );
}

function BoxPricing({ label, price, highlight }: { label: string; price: string; highlight?: boolean }) {
  return (
    <Paper withBorder px="sm" py="xs" radius="sm" style={highlight ? { borderColor: 'var(--mantine-color-indigo-5)' } : undefined}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text fw={700} size="md">
        {price}
      </Text>
    </Paper>
  );
}
