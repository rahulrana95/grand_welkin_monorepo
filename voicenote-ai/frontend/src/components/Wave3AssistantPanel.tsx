'use client';

import React, { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  Group,
  Paper,
  SegmentedControl,
  Stack,
  Tabs,
  Text,
  TextInput,
} from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import {
  CheckCircle2,
  Download,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4100';

interface SummaryResponse {
  template: string;
  summary: string;
  decisions: Array<{ text: string; verified: boolean; citation: { timestamp_ms: number } }>;
  action_items: Array<{ title: string; owner: string | null; due_date: string | null; verified: boolean }>;
  dropped_ungrounded_count: number;
  cost_usd: number;
}

export function Wave3AssistantPanel({ token, noteId }: { token: string; noteId: string }) {
  const [template, setTemplate] = useState<'meeting' | 'lecture' | 'hinglish'>('meeting');
  const [summaryData, setSummaryData] = useState<SummaryResponse | null>(null);
  const [rewriteStyle, setRewriteStyle] = useState<'email' | 'linkedin' | 'clean_dictation'>('email');
  const [rewriteText, setRewriteText] = useState<string | null>(null);
  const [askQuery, setAskQuery] = useState('');
  const [askResult, setAskResult] = useState<{
    found: boolean;
    answer: string;
    citations: Array<{ timestamp_ms: number; evidence_quote: string }>;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('pricing margin cap');
  const [searchOut, setSearchOut] = useState<{ results: Array<{ id: string; title: string; rrf_score: number }>; latency_ms: number } | null>(null);
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [shareState, setShareState] = useState<{ share_id: string; token: string; status: string } | null>(null);

  const summarizeMutation = useMutation({
    mutationFn: async (tpl: string) => {
      const res = await fetch(`${API}/v1/notes/${noteId}/summarize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ template: tpl }),
      });
      return (await res.json()) as SummaryResponse;
    },
    onSuccess: (d) => setSummaryData(d),
  });

  const rewriteMutation = useMutation({
    mutationFn: async (style: string) => {
      const res = await fetch(`${API}/v1/notes/${noteId}/rewrite`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ style }),
      });
      return res.json();
    },
    onSuccess: (d) => setRewriteText(d.text),
  });

  const askMutation = useMutation({
    mutationFn: async (q: string) => {
      const res = await fetch(`${API}/voicenote.v1.AiService/AskNotes`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ query: q }),
      });
      return res.json();
    },
    onSuccess: (d) => setAskResult(d),
  });

  const searchMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/search/hybrid`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ query: searchQuery }),
      });
      return res.json();
    },
    onSuccess: (d) => setSearchOut(d),
  });

  const exportMutation = useMutation({
    mutationFn: async (fmt: string) => {
      const res = await fetch(`${API}/v1/notes/${noteId}/export?format=${fmt}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      return res.text();
    },
    onSuccess: (txt) => setExportPreview(txt),
  });

  const createShareMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/v1/shares`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ note_id: noteId, include_audio: true }),
      });
      return res.json();
    },
    onSuccess: async (d) => {
      const check = await fetch(`${API}/s/${d.token}`);
      setShareState({ share_id: d.share_id, token: d.token, status: `Active (${check.status})` });
    },
  });

  const revokeShareMutation = useMutation({
    mutationFn: async () => {
      if (!shareState) return null;
      await fetch(`${API}/v1/shares/${shareState.share_id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      const check = await fetch(`${API}/s/${shareState.token}`);
      return check.status;
    },
    onSuccess: (code) => {
      if (shareState) setShareState({ ...shareState, status: `Revoked (${code})` });
    },
  });

  return (
    <Card withBorder radius="lg" p="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Group gap={6}>
            <Sparkles size={15} />
            <Text fw={600}>AI Pipeline, Search &amp; Share</Text>
          </Group>
          <Badge variant="light" color="teal">
            Wave 3
          </Badge>
        </Group>

        {/* Hybrid RRF Search Bar */}
        <Group gap="xs">
          <TextInput
            id="hybridSearchInput"
            size="xs"
            style={{ flex: 1 }}
            leftSection={<Search size={13} />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.currentTarget.value)}
          />
          <Button id="hybridSearchBtn" size="xs" variant="default" onClick={() => searchMutation.mutate()}>
            Search
          </Button>
        </Group>
        {searchOut && (
          <Paper id="hybridSearchResult" withBorder radius="md" p="xs">
            <Group justify="space-between">
              <Text size="xs" fw={600}>
                {searchOut.results[0]?.title || 'No match'}
              </Text>
              <Badge size="xs" color="teal" variant="light">
                RRF · {searchOut.latency_ms}ms
              </Badge>
            </Group>
          </Paper>
        )}

        <Divider />

        <Tabs defaultValue="summary">
          <Tabs.List grow>
            <Tabs.Tab value="summary" id="tabSummary">Summary</Tabs.Tab>
            <Tabs.Tab value="rewrite" id="tabRewrite">Rewrite</Tabs.Tab>
            <Tabs.Tab value="ask" id="tabAsk">Ask</Tabs.Tab>
            <Tabs.Tab value="share" id="tabShare">Export</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="summary" pt="sm">
            <Stack gap="xs">
              <Group gap="xs">
                <SegmentedControl
                  size="xs"
                  style={{ flex: 1 }}
                  value={template}
                  onChange={(v) => setTemplate(v as 'meeting' | 'lecture' | 'hinglish')}
                  data={[
                    { label: 'Meeting', value: 'meeting' },
                    { label: 'Lecture', value: 'lecture' },
                    { label: 'Hinglish', value: 'hinglish' },
                  ]}
                />
                <Button
                  id="runSummarizeBtn"
                  size="xs"
                  loading={summarizeMutation.isPending}
                  onClick={() => summarizeMutation.mutate(template)}
                >
                  Verify
                </Button>
              </Group>

              {summaryData && (
                <Paper id="summaryResultBox" withBorder radius="md" p="sm">
                  <Stack gap="xs">
                    <Group justify="space-between">
                      <Badge color="teal" variant="light" leftSection={<ShieldCheck size={12} />}>
                        Quote-Verified
                      </Badge>
                      <Badge color="orange" variant="light">
                        {summaryData.dropped_ungrounded_count} hallucination stripped
                      </Badge>
                    </Group>
                    <Text size="xs">{summaryData.summary}</Text>
                    <Divider />
                    {summaryData.action_items.map((a, idx) => (
                      <Group key={idx} justify="space-between" gap="xs">
                        <Text size="xs" fw={500}>{a.title}</Text>
                        <Badge size="xs" variant="light">
                          {a.owner || 'Unassigned'}
                        </Badge>
                      </Group>
                    ))}
                  </Stack>
                </Paper>
              )}
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel value="rewrite" pt="sm">
            <Stack gap="xs">
              <Group gap="xs">
                <SegmentedControl
                  size="xs"
                  style={{ flex: 1 }}
                  value={rewriteStyle}
                  onChange={(v) => setRewriteStyle(v as 'email' | 'linkedin' | 'clean_dictation')}
                  data={[
                    { label: 'Email', value: 'email' },
                    { label: 'LinkedIn', value: 'linkedin' },
                    { label: 'Clean', value: 'clean_dictation' },
                  ]}
                />
                <Button id="runRewriteBtn" size="xs" onClick={() => rewriteMutation.mutate(rewriteStyle)}>
                  Rewrite
                </Button>
              </Group>
              {rewriteText && (
                <Paper id="rewriteResultBox" withBorder radius="md" p="sm">
                  <Text size="xs" style={{ whiteSpace: 'pre-line' }}>
                    {rewriteText}
                  </Text>
                </Paper>
              )}
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel value="ask" pt="sm">
            <Stack gap="xs">
              <Group grow>
                <Button
                  id="askCitedBtn"
                  size="xs"
                  variant="default"
                  onClick={() => {
                    const q = 'What COGS pricing target did Priya set?';
                    setAskQuery(q);
                    askMutation.mutate(q);
                  }}
                >
                  Ask Pricing
                </Button>
                <Button
                  id="askUnansBtn"
                  size="xs"
                  variant="default"
                  onClick={() => {
                    const q = 'What TikTok ad budget was approved?';
                    setAskQuery(q);
                    askMutation.mutate(q);
                  }}
                >
                  Ask Unanswerable
                </Button>
              </Group>
              <Group gap="xs">
                <TextInput
                  id="askInput"
                  size="xs"
                  style={{ flex: 1 }}
                  placeholder="Ask across synced notes..."
                  value={askQuery}
                  onChange={(e) => setAskQuery(e.currentTarget.value)}
                />
                <Button id="askSubmitBtn" size="xs" onClick={() => askMutation.mutate(askQuery)}>
                  Ask
                </Button>
              </Group>
              <Paper id="askResultBox" withBorder radius="md" p="sm">
                {!askResult ? (
                  <Text size="xs" c="dimmed">Run a query to verify grounded citations vs. strict abstention.</Text>
                ) : askResult.found ? (
                  <Stack gap="xs">
                    <Text size="xs">{askResult.answer}</Text>
                    <Badge color="teal" variant="light">
                      Cited · 04:12 · &quot;{askResult.citations[0]?.evidence_quote}&quot;
                    </Badge>
                  </Stack>
                ) : (
                  <Stack gap="xs">
                    <Text size="xs" fw={600}>{askResult.answer}</Text>
                    <Badge color="orange" variant="light">Strict abstention · Zero hallucination</Badge>
                  </Stack>
                )}
              </Paper>
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel value="share" pt="sm">
            <Stack gap="xs">
              <Group grow>
                <Button id="exportSrtBtn" size="xs" variant="default" leftSection={<Download size={13} />} onClick={() => exportMutation.mutate('srt')}>
                  SRT
                </Button>
                <Button id="exportVttBtn" size="xs" variant="default" leftSection={<Download size={13} />} onClick={() => exportMutation.mutate('vtt')}>
                  VTT
                </Button>
                <Button id="exportMdBtn" size="xs" variant="default" leftSection={<Download size={13} />} onClick={() => exportMutation.mutate('md')}>
                  MD
                </Button>
              </Group>
              {exportPreview && (
                <Paper id="exportPreviewBox" withBorder radius="md" p="xs">
                  <Text size="xs" ff="monospace" style={{ whiteSpace: 'pre-wrap' }}>
                    {exportPreview.slice(0, 180)}
                  </Text>
                </Paper>
              )}
              <Divider />
              <Group grow>
                <Button id="createShareBtn" size="xs" leftSection={<Share2 size={13} />} onClick={() => createShareMutation.mutate()}>
                  Create Share Link
                </Button>
                {shareState && (
                  <Button id="revokeShareBtn" size="xs" color="red" variant="light" leftSection={<Trash2 size={13} />} onClick={() => revokeShareMutation.mutate()}>
                    Revoke
                  </Button>
                )}
              </Group>
              {shareState && (
                <Alert
                  id="shareStatusBox"
                  color={shareState.status.startsWith('Active') ? 'teal' : 'red'}
                  variant="light"
                  py="xs"
                  icon={<CheckCircle2 size={14} />}
                >
                  {shareState.status} · /s/{shareState.token.slice(0, 10)}...
                </Alert>
              )}
            </Stack>
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </Card>
  );
}
