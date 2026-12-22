import { createFont, createTamagui, createTokens } from 'tamagui';

const bodyFont = createFont({
  family: 'System',
  size: { 1: 11, 2: 12, 3: 14, 4: 15, 5: 18, 6: 22, true: 14 },
  lineHeight: { 1: 16, 2: 18, 3: 20, 4: 22, 5: 26, 6: 30, true: 20 },
  weight: { 4: '400', 6: '600', 7: '700', true: '400' },
  letterSpacing: { 4: 0, true: 0 },
});

const tokens = createTokens({
  size: { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, true: 16 },
  space: { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, true: 12 },
  radius: { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, true: 10 },
  zIndex: { 0: 0, 1: 100, 2: 200, true: 1 },
  color: {
    bg: '#111317',
    surface: '#181B21',
    border: '#2B303B',
    text: '#F3F4F6',
    muted: '#9CA3AF',
    accent: '#5C6BFF',
    accentText: '#FFFFFF',
    teal: '#34D399',
    danger: '#DC2626',
  },
});

export const tamaguiConfig = createTamagui({
  defaultTheme: 'dark',
  tokens,
  fonts: { body: bodyFont, heading: bodyFont },
  themes: {
    dark: {
      background: tokens.color.bg,
      backgroundHover: tokens.color.surface,
      backgroundPress: tokens.color.surface,
      color: tokens.color.text,
      borderColor: tokens.color.border,
      placeholderColor: tokens.color.muted,
    },
    dark_active: {
      background: tokens.color.accent,
      backgroundHover: tokens.color.accent,
      backgroundPress: tokens.color.accent,
      color: tokens.color.accentText,
      borderColor: tokens.color.accent,
      placeholderColor: tokens.color.accentText,
    },
    dark_red: {
      background: tokens.color.danger,
      backgroundHover: tokens.color.danger,
      backgroundPress: tokens.color.danger,
      color: tokens.color.accentText,
      borderColor: tokens.color.danger,
      placeholderColor: tokens.color.accentText,
    },
  },
});

export type AppTamaguiConfig = typeof tamaguiConfig;

declare module 'tamagui' {
  interface TamaguiCustomConfig extends AppTamaguiConfig {}
}

export default tamaguiConfig;
