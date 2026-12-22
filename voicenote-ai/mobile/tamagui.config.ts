import { createFont, createTamagui, createTokens } from 'tamagui';

const bodyFont = createFont({
  family: 'System',
  size: { 1: 11, 2: 12, 3: 14, 4: 15, 5: 18, 6: 22, true: 14 },
  lineHeight: { 1: 16, 2: 18, 3: 20, 4: 22, 5: 26, 6: 30, true: 20 },
  weight: { 4: '400', 5: '500', 6: '600', 7: '700', true: '400' },
  letterSpacing: { 4: 0, true: 0 },
});

const tokens = createTokens({
  size: { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, true: 16 },
  space: { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, true: 12 },
  radius: { 0: 0, 1: 6, 2: 10, 3: 14, 4: 18, 5: 24, true: 12 },
  zIndex: { 0: 0, 1: 100, 2: 200, true: 1 },
  color: {
    // Dark (subtle warm-charcoal from design mocks)
    darkBg: '#131519',
    darkSurface: '#1A1D23',
    darkSubtle: '#22262E',
    darkBorder: '#2C313B',
    darkInk: '#E2E5EC',
    darkMuted: '#939AA8',
    darkAccent: '#7F8FFF',
    darkAccentFg: '#111318',
    darkDanger: '#E36B6B',
    // Light (clean soft neutral from design mocks)
    lightBg: '#F8F8FA',
    lightSurface: '#FFFFFF',
    lightSubtle: '#F1F2F6',
    lightBorder: '#E4E6ED',
    lightInk: '#17191F',
    lightMuted: '#616877',
    lightAccent: '#4C5FD5',
    lightAccentFg: '#FFFFFF',
    lightDanger: '#D94848',
  },
});

export const tamaguiConfig = createTamagui({
  defaultTheme: 'dark',
  tokens,
  fonts: { body: bodyFont, heading: bodyFont },
  themes: {
    dark: {
      background: tokens.color.darkBg,
      backgroundHover: tokens.color.darkSurface,
      backgroundPress: tokens.color.darkSubtle,
      color: tokens.color.darkInk,
      borderColor: tokens.color.darkBorder,
      placeholderColor: tokens.color.darkMuted,
    },
    dark_active: {
      background: tokens.color.darkAccent,
      backgroundHover: tokens.color.darkAccent,
      backgroundPress: tokens.color.darkAccent,
      color: tokens.color.darkAccentFg,
      borderColor: tokens.color.darkAccent,
      placeholderColor: tokens.color.darkAccentFg,
    },
    dark_red: {
      background: tokens.color.darkDanger,
      backgroundHover: tokens.color.darkDanger,
      backgroundPress: tokens.color.darkDanger,
      color: '#FFFFFF',
      borderColor: tokens.color.darkDanger,
      placeholderColor: '#FFFFFF',
    },
    light: {
      background: tokens.color.lightBg,
      backgroundHover: tokens.color.lightSurface,
      backgroundPress: tokens.color.lightSubtle,
      color: tokens.color.lightInk,
      borderColor: tokens.color.lightBorder,
      placeholderColor: tokens.color.lightMuted,
    },
    light_active: {
      background: tokens.color.lightAccent,
      backgroundHover: tokens.color.lightAccent,
      backgroundPress: tokens.color.lightAccent,
      color: tokens.color.lightAccentFg,
      borderColor: tokens.color.lightAccent,
      placeholderColor: tokens.color.lightAccentFg,
    },
    light_red: {
      background: tokens.color.lightDanger,
      backgroundHover: tokens.color.lightDanger,
      backgroundPress: tokens.color.lightDanger,
      color: '#FFFFFF',
      borderColor: tokens.color.lightDanger,
      placeholderColor: '#FFFFFF',
    },
  },
});

export type AppTamaguiConfig = typeof tamaguiConfig;

declare module 'tamagui' {
  interface TamaguiCustomConfig extends AppTamaguiConfig {}
}

export default tamaguiConfig;
