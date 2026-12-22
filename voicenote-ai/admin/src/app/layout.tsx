import '@mantine/core/styles.css';
import React from 'react';
import { ColorSchemeScript, mantineHtmlProps } from '@mantine/core';
import { AdminProviders } from '@/components/AdminProviders';

export const metadata = {
  title: 'VoiceNote AI — Isolated Admin Portal',
  robots: 'noindex, nofollow',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="dark" />
      </head>
      <body>
        <AdminProviders>{children}</AdminProviders>
      </body>
    </html>
  );
}
