export interface ThemePalette {
  bg: string;
  surface: string;
  subtle: string;
  borderDecorative: string;
  borderControl: string;
  ink: string;
  muted: string;
  mutedHighContrast: string;
  accent: string;
  accentSoft: string;
  accentFg: string;
  cta: string;
  ctaFg: string;
  record: string;
  recordSoft: string;
  ok: string;
  okSoft: string;
  warn: string;
  warnSoft: string;
}

export declare const tokens: {
  light: ThemePalette;
  dark: ThemePalette;
  radii: { sm: number; md: number; lg: number; xl: number; pill: number };
  spacing: { xs: number; sm: number; md: number; lg: number; xl: number };
};

export declare function toMantineThemeConfig(): {
  primaryColor: string;
  defaultRadius: string;
  colors: { dark: readonly [string, string, string, string, string, string, string, string, string, string] };
};

export declare function toTamaguiThemes(): Record<'light' | 'dark', Record<string, string>>;
