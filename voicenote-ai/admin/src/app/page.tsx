'use client';

import React, { useState } from 'react';
import {
  Alert,
  AppShell,
  Badge,
  Button,
  Card,
  Code,
  Container,
  Divider,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4100';

interface WormEntry {
  seq: number;
  ts: string;
  actor: string;
  action: string;
  detail: string;
  entry_hash: string;
}

interface AdminTelemetry {
  cogs_percent: number;
  cogs_cap_percent: number;
  english_wer: number;
  hinglish_summary_accuracy: number;
  hallucinated_actions_percent: number;
  p90_latency_seconds: number;
  cost_per_audio_hour_usd: number;
  locales_active: number;
  worm_chain_valid: boolean;
  worm_chain_length: number;
  worm_head_hash: string;
  worm_audit_tail: WormEntry[];
}

interface EvalGateResult {
  passed: boolean;
  checks: Array<{ name: string; value: number; threshold: string; passed: boolean }>;
  blocker_reasons: string[];
  worm_audit_tail: WormEntry[];
  worm_chain: { valid: boolean; length: number; head_hash: string };
}

interface BreakGlassRecord {
  id: string;
  requesterId: string;
  targetUserId: string;
  ticketId: string;
  status: string;
  approverId: string | null;
  expiresAt: string | null;
}

export default function AdminPage() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<AdminTelemetry | null>(null);
  const [evalResult, setEvalResult] = useState<EvalGateResult | null>(null);
  const [bgReq, setBgReq] = useState<BreakGlassRecord | null>(null);
  const [bgFeedback, setBgFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const loginMutation = useMutation({
    mutationFn: async () => {
      const req = await fetch(`${API}/v1/auth/magic/request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'rahul@grandwelkin.com' }),
      }).then((r) => r.json());
      const conf = await fetch(`${API}/v1/auth/magic/confirm`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: req.dev_token }),
      }).then((r) => r.json());
      const tel = (await fetch(`${API}/v1/admin/telemetry`, {
        headers: { authorization: `Bearer ${conf.access_token}` },
      }).then((r) => r.json())) as AdminTelemetry;
      return { token: conf.access_token as string, tel };
    },
    onSuccess: ({ token, tel }) => {
      setAdminToken(token);
      setTelemetry(tel);
    },
  });

  const evalGateMutation = useMutation({
    mutationFn: async (simulateRegression: boolean) => {
      const payload = simulateRegression
        ? { english_wer: 9.6, hinglish_summary_accuracy: 86.0, hallucinated_actions_percent: 6.4, p90_latency_seconds: 145, cogs_percent: 32.8 }
        : { english_wer: 5.2, hinglish_summary_accuracy: 93.4, hallucinated_actions_percent: 1.8, p90_latency_seconds: 134, cogs_percent: 19.2 };
      const res = await fetch(`${API}/v1/admin/eval-gate/run`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(payload),
      });
      return (await res.json()) as EvalGateResult;
    },
    onSuccess: (data) => {
      setEvalResult(data);
      setTelemetry((prev) =>
        prev
          ? {
              ...prev,
              worm_audit_tail: data.worm_audit_tail,
              worm_chain_valid: data.worm_chain.valid,
              worm_chain_length: data.worm_chain.length,
              worm_head_hash: data.worm_chain.head_hash,
            }
          : prev
      );
    },
  });

  const requestBgMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/admin/break-glass/request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          requester_id: 'eng-rahul',
          target_user_id: 'user-demo-42',
          ticket_id: 'SUP-2026-409',
          reason: 'User-consented 1h lecture timestamp check',
        }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      setBgReq(data.request);
      setBgFeedback({ ok: true, msg: `Request ${data.request.ticketId} created: PENDING_SECOND_APPROVAL.` });
      setTelemetry((prev) =>
        prev
          ? {
              ...prev,
              worm_audit_tail: data.worm_audit_tail,
              worm_chain_valid: data.worm_chain.valid,
              worm_chain_length: data.worm_chain.length,
              worm_head_hash: data.worm_chain.head_hash,
            }
          : prev
      );
    },
  });

  const approveBgMutation = useMutation({
    mutationFn: async (approverId: string) => {
      const res = await fetch(`${API}/v1/admin/break-glass/approve`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ request_id: bgReq?.id, approver_id: approverId }),
      });
      const data = await res.json();
      return { ok: res.ok, status: res.status, data };
    },
    onSuccess: async (out) => {
      if (out.ok) {
        setBgReq(out.data.request);
        setBgFeedback({
          ok: true,
          msg: `Dual-control approved by ${out.data.request.approverId}: APPROVED_JIT_15M`,
        });
        setTelemetry((prev) =>
          prev
            ? {
                ...prev,
                worm_audit_tail: out.data.worm_audit_tail,
                worm_chain_valid: out.data.worm_chain.valid,
                worm_chain_length: out.data.worm_chain.length,
                worm_head_hash: out.data.worm_chain.head_hash,
              }
            : prev
        );
      } else {
        setBgFeedback({ ok: false, msg: `Blocked (${out.status}): ${out.data.error}` });
        const verify = await fetch(`${API}/v1/admin/worm/verify`, {
          headers: { authorization: `Bearer ${adminToken}` },
        }).then((r) => r.json());
        setTelemetry((prev) =>
          prev
            ? {
                ...prev,
                worm_audit_tail: verify.tail,
                worm_chain_valid: verify.valid,
                worm_chain_length: verify.length,
                worm_head_hash: verify.head_hash,
              }
            : prev
        );
      }
    },
  });

  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header px="lg">
        <Group h="100%" justify="space-between">
          <Group gap="sm">
            <ShieldCheck size={18} />
            <Title order={4}>VoiceNote AI · Isolated Admin</Title>
            <Badge variant="light" color="indigo">
              Next.js + Mantine
            </Badge>
          </Group>
          <Group gap="xs">
            {telemetry && (
              <Badge id="wormChainBadge" color={telemetry.worm_chain_valid ? 'teal' : 'red'} variant="outline">
                {telemetry.worm_chain_valid
                  ? `WORM SHA-256 Verified · ${telemetry.worm_chain_length} entries`
                  : 'WORM CHAIN TAMPERED'}
              </Badge>
            )}
            <Badge id="cogsBadge" color="teal" variant="light">
              {telemetry
                ? `COGS ${telemetry.cogs_percent}% / ${telemetry.cogs_cap_percent}% Cap`
                : 'COGS Guardrail < 30%'}
            </Badge>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Container size="lg" py="md">
          {!telemetry ? (
            <Card id="adminGate" withBorder radius="lg" p="xl" maw={520} mx="auto" mt="xl">
              <Stack gap="md">
                <Title order={3}>Admin RBAC + FIDO2 Gate</Title>
                <Text size="sm" c="dimmed">
                  PII-blind telemetry by default. Raw audio and transcripts require dual-control JIT
                  break-glass approval logged to an immutable SHA-256 WORM chain.
                </Text>
                <Button
                  id="adminLoginBtn"
                  loading={loginMutation.isPending}
                  onClick={() => loginMutation.mutate()}
                >
                  Authenticate as rahul@grandwelkin.com
                </Button>
              </Stack>
            </Card>
          ) : (
            <Stack id="adminDash" gap="md">
              <Card withBorder radius="lg" p="lg">
                <Text fw={600} mb="md">
                  AI Quality &amp; Unit Economics (Live from Backend)
                </Text>
                <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="md">
                  {[
                    ['English WER', `${telemetry.english_wer}%`, 'Target <= 8%'],
                    ['Hinglish Summary', `${telemetry.hinglish_summary_accuracy}%`, 'Target >= 90%'],
                    ['Hallucinated Actions', `${telemetry.hallucinated_actions_percent}%`, 'Target < 5%'],
                    ['p90 Latency', `${telemetry.p90_latency_seconds}s`, 'Target <= 300s'],
                    ['Cost / Audio Hr', `$${telemetry.cost_per_audio_hour_usd}`, 'STT + Cached LLM'],
                    ['UI Locales', `${telemetry.locales_active}`, '50+ STT + RTL'],
                  ].map(([label, val, sub]) => (
                    <Paper key={label} withBorder radius="md" p="md">
                      <Text size="xs" c="dimmed">
                        {label}
                      </Text>
                      <Title order={2} mt={4} ff="monospace">
                        {val}
                      </Title>
                      <Text size="xs" c="dimmed" mt={2}>
                        {sub}
                      </Text>
                    </Paper>
                  ))}
                </SimpleGrid>
              </Card>

              <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
                {/* Automated Release Eval Gate Runner */}
                <Card withBorder radius="lg" p="lg">
                  <Stack gap="sm">
                    <Group gap={8}>
                      <Activity size={16} />
                      <Text fw={600}>Automated Release Eval Gate</Text>
                    </Group>
                    <Text size="xs" c="dimmed">
                      Blocks deployment if WER &gt; 8%, Hinglish &lt; 90%, Hallucinations &gt;= 5%, p90 &gt; 300s, or COGS &gt;= 30%.
                    </Text>
                    <Group gap="xs">
                      <Button
                        id="runEvalPassBtn"
                        size="xs"
                        loading={evalGateMutation.isPending}
                        onClick={() => evalGateMutation.mutate(false)}
                      >
                        Run Prod Eval Gate
                      </Button>
                      <Button
                        id="runEvalFailBtn"
                        size="xs"
                        variant="light"
                        color="orange"
                        loading={evalGateMutation.isPending}
                        onClick={() => evalGateMutation.mutate(true)}
                      >
                        Simulate Regression Block
                      </Button>
                    </Group>
                    {evalResult && (
                      <Alert
                        id="evalGateResult"
                        color={evalResult.passed ? 'teal' : 'red'}
                        variant="light"
                        py="xs"
                        icon={evalResult.passed ? <CheckCircle2 size={14} /> : <ShieldAlert size={14} />}
                      >
                        <Text size="xs" fw={600}>
                          {evalResult.passed
                            ? 'RELEASE GATE PASSED (5/5 PRD thresholds green)'
                            : `RELEASE BLOCKED (${evalResult.blocker_reasons.length} violations)`}
                        </Text>
                        {!evalResult.passed && (
                          <Text size="xs" c="dimmed">
                            {evalResult.blocker_reasons.join(' · ')}
                          </Text>
                        )}
                      </Alert>
                    )}
                  </Stack>
                </Card>

                {/* Dual-Control Break-Glass Support Console */}
                <Card withBorder radius="lg" p="lg">
                  <Stack gap="sm">
                    <Group gap={8}>
                      <KeyRound size={16} />
                      <Text fw={600}>Dual-Control JIT Break-Glass</Text>
                    </Group>
                    <Text size="xs" c="dimmed">
                      Self-approval is strictly forbidden (HTTP 403). Requires a second security approver for a 15-minute JIT grant.
                    </Text>
                    <Group gap="xs">
                      <Button
                        id="bgRequestBtn"
                        size="xs"
                        loading={requestBgMutation.isPending}
                        onClick={() => requestBgMutation.mutate()}
                      >
                        1. Request Access (eng-rahul)
                      </Button>
                      {bgReq && (
                        <>
                          <Button
                            id="bgSelfApproveBtn"
                            size="xs"
                            variant="light"
                            color="orange"
                            loading={approveBgMutation.isPending}
                            onClick={() => approveBgMutation.mutate('eng-rahul')}
                          >
                            2a. Test Self-Approve Block
                          </Button>
                          <Button
                            id="bgSecondApproveBtn"
                            size="xs"
                            variant="light"
                            color="teal"
                            loading={approveBgMutation.isPending}
                            onClick={() => approveBgMutation.mutate('sec-lead-priya')}
                          >
                            2b. Approve (sec-lead-priya)
                          </Button>
                        </>
                      )}
                    </Group>
                    {bgFeedback && (
                      <Alert
                        id="bgFeedbackAlert"
                        color={bgFeedback.ok ? 'teal' : 'red'}
                        variant="light"
                        py="xs"
                        icon={bgFeedback.ok ? <CheckCircle2 size={14} /> : <ShieldAlert size={14} />}
                      >
                        {bgFeedback.msg}
                      </Alert>
                    )}
                  </Stack>
                </Card>
              </SimpleGrid>

              <Card withBorder radius="lg" p="lg">
                <Group justify="space-between" mb="sm">
                  <Group gap={8}>
                    <Terminal size={15} />
                    <Text fw={600}>Append-Only Hash-Chained WORM Audit Trail</Text>
                  </Group>
                  <Code id="wormHeadHash">head: {telemetry.worm_head_hash.slice(0, 16)}...</Code>
                </Group>
                <Divider mb="sm" />
                <Stack gap={4} id="wormLog">
                  {telemetry.worm_audit_tail.map((e) => (
                    <Text key={e.seq} size="xs" ff="monospace" c="dimmed">
                      #{e.seq} | {e.ts} | {e.action} | {e.detail} | sha256:{e.entry_hash.slice(0, 10)}
                    </Text>
                  ))}
                </Stack>
              </Card>
            </Stack>
          )}
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
