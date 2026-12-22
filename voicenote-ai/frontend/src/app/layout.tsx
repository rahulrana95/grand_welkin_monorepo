import '@mantine/core/styles.css';
import '@mantine/dropzone/styles.css';
import React from 'react';
import { ColorSchemeScript, mantineHtmlProps } from '@mantine/core';
import { Providers } from '@/components/Providers';

export const metadata = {
  title: 'VoiceNote AI — Web Studio',
  description: 'Bot-free AI voice notes, Hinglish summaries, grounded citations, and private capture.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="dark" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
