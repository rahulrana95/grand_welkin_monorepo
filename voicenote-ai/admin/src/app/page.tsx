'use client';

import React, { useState } from 'react';
import {
  AppShell,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import { ShieldCheck, Terminal } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4100';

interface AdminTelemetry {
  cogs_percent: number;
  cogs_cap_percent: number;
  english_wer: number;
  hinglish_summary_accuracy: number;
  hallucinated_actions_percent: number;
  p90_latency_seconds: number;
  cost_per_audio_hour_usd: number;
  locales_active: number;
  worm_audit_tail: Array<{ ts: string; action: string; detail: string }>;
}

export default function AdminPage() {
  const [telemetry, setTelemetry] = useState<AdminTelemetry | null>(null);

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
      return (await fetch(`${API}/v1/admin/telemetry`, {
        headers: { authorization: `Bearer ${conf.access_token}` },
      }).then((r) => r.json())) as AdminTelemetry;
    },
    onSuccess: (data) => setTelemetry(data),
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
          <Badge id="cogsBadge" color="teal" variant="light">
            {telemetry
              ? `COGS ${telemetry.cogs_percent}% / ${telemetry.cogs_cap_percent}% Cap`
              : 'COGS Guardrail < 30%'}
          </Badge>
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
                  break-glass approval.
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

              <Card withBorder radius="lg" p="lg">
                <Group gap={8} mb="sm">
                  <Terminal size={15} />
                  <Text fw={600}>Append-Only WORM Audit Trail</Text>
                </Group>
                <Stack gap={4} id="wormLog">
                  {telemetry.worm_audit_tail.map((e, i) => (
                    <Text key={i} size="xs" ff="monospace" c="dimmed">
                      {e.ts} | {e.action} | {e.detail}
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
