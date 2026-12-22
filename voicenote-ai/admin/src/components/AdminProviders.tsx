'use client';

import React, { useState } from 'react';
import { createTheme, MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toMantineThemeConfig } from '@voicenote/design-tokens';

const shared = toMantineThemeConfig();
const adminTheme = createTheme({
  primaryColor: 'indigo',
  defaultRadius: 'md',
  colors: { dark: shared.colors.dark },
});

export function AdminProviders({ children }: { children: React.ReactNode }) {
  const [qc] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={qc}>
      <MantineProvider theme={adminTheme} defaultColorScheme="dark">
        {children}
      </MantineProvider>
    </QueryClientProvider>
  );
}
