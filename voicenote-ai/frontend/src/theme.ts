import { createTheme } from '@mantine/core';
import { toMantineThemeConfig } from '@voicenote/design-tokens';

const shared = toMantineThemeConfig();

export const voicenoteTheme = createTheme({
  primaryColor: 'indigo',
  defaultRadius: 'md',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  colors: {
    dark: shared.colors.dark,
  },
});
