/**
 * VoiceNote AI — Shared WCAG 2.2 AA/AAA Verified Design Tokens
 * Consumed by Mantine (Web & Admin) and Tamagui (iOS & Android).
 *
 * Dark mode uses an eye-friendly warm charcoal palette with verified contrast:
 * - Interactive control border (#697284) >= 3.13:1 on #1A1D23 / #22262E (WCAG SC 1.4.11)
 * - Accent (#95A3FF) >= 4.99:1 and Record (#F08080) >= 4.67:1 on subtle/soft surfaces (WCAG AA)
 * - High-contrast muted (#ABB2C0) >= 7.12:1 (WCAG AAA / prefers-contrast: more)
 */

export const tokens = {
  light: {
    bg: '#F8F8FA',
    surface: '#FFFFFF',
    subtle: '#F1F2F6',
    borderDecorative: '#E4E6ED',
    borderControl: '#767D8C',
    ink: '#17191F',
    muted: '#575E6C',
    mutedHighContrast: '#3C424F',
    accent: '#4355C8',
    accentSoft: '#EEF0FC',
    accentFg: '#FFFFFF',
    cta: '#181A20',
    ctaFg: '#FFFFFF',
    record: '#C93B3B',
    recordSoft: '#FDF0F0',
    ok: '#1F7A50',
    okSoft: '#EBF7F1',
    warn: '#9A5B10',
    warnSoft: '#FDF5E8',
  },
  dark: {
    bg: '#131519',
    surface: '#1A1D23',
    subtle: '#22262E',
    borderDecorative: '#2C313B',
    borderControl: '#697284',
    ink: '#E2E5EC',
    muted: '#939AA8',
    mutedHighContrast: '#ABB2C0',
    accent: '#95A3FF',
    accentSoft: '#252A3C',
    accentFg: '#111318',
    cta: '#E2E5EC',
    ctaFg: '#14161B',
    record: '#F08080',
    recordSoft: '#352429',
    ok: '#5EC293',
    okSoft: '#1E312B',
    warn: '#E0A458',
    warnSoft: '#332A1F',
  },
  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    pill: 9999,
  },
  spacing: {
    xs: 6,
    sm: 10,
    md: 16,
    lg: 24,
    xl: 32,
  },
};

export function toMantineThemeConfig() {
  return {
    primaryColor: 'indigo',
    defaultRadius: 'md',
    colors: {
      dark: [
        tokens.dark.ink,
        tokens.dark.mutedHighContrast,
        tokens.dark.muted,
        tokens.dark.borderControl,
        tokens.dark.borderDecorative,
        tokens.dark.subtle,
        tokens.dark.surface,
        tokens.dark.bg,
        '#0E1014',
        '#0A0B0E',
      ],
    },
  };
}

export function toTamaguiThemes() {
  return {
    light: {
      background: tokens.light.bg,
      backgroundHover: tokens.light.subtle,
      color: tokens.light.ink,
      colorHover: tokens.light.ink,
      borderColor: tokens.light.borderControl,
      accentBackground: tokens.light.accent,
      accentColor: tokens.light.accentFg,
    },
    dark: {
      background: tokens.dark.bg,
      backgroundHover: tokens.dark.subtle,
      color: tokens.dark.ink,
      colorHover: tokens.dark.ink,
      borderColor: tokens.dark.borderControl,
      accentBackground: tokens.dark.accent,
      accentColor: tokens.dark.accentFg,
    },
  };
}
