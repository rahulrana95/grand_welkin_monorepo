'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Alert, Badge, Button, Card, Container, Group, Stack, Text, Title } from '@mantine/core';
import { Mic, ShieldCheck } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4100';

interface SharedNotePayload {
  note_id: string;
  title: string;
  language: string;
  duration_seconds: number;
  include_audio: boolean;
  view_only: boolean;
}

export default function PublicSharePage() {
  const params = useParams<{ token: string }>();
  const [note, setNote] = useState<SharedNotePayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.token) return;
    fetch(`${API}/s/${encodeURIComponent(params.token)}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'This share link is invalid or has been revoked.');
        setNote(data);
      })
      .catch((e: Error) => setError(e.message));
  }, [params?.token]);

  return (
    <Container size="sm" py="xl">
      <Stack gap="lg">
        <Group justify="space-between">
          <Group gap="xs">
            <Mic size={18} />
            <Title order={4}>VoiceNote AI</Title>
          </Group>
          <Badge variant="light" color="teal" leftSection={<ShieldCheck size={12} />}>
            View-Only · No-Index
          </Badge>
        </Group>

        {error ? (
          <Alert color="red" variant="light" title="Link Unavailable">
            {error}
          </Alert>
        ) : !note ? (
          <Card withBorder radius="lg" p="xl">
            <Text size="sm" c="dimmed">
              Loading shared note...
            </Text>
          </Card>
        ) : (
          <Card withBorder radius="lg" p="xl">
            <Stack gap="md">
              <Group justify="space-between">
                <Title order={3}>{note.title}</Title>
                <Badge variant="outline">{note.language.toUpperCase()}</Badge>
              </Group>
              <Text size="xs" c="dimmed">
                Duration: {Math.max(1, Math.round(note.duration_seconds / 60))} min · Shared securely via SHA-256 revocable link
              </Text>
              <Button component="a" href="/" variant="light" fullWidth mt="sm">
                Record &amp; Summarize Your Own Meetings Free
              </Button>
            </Stack>
          </Card>
        )}
      </Stack>
    </Container>
  );
}
