import test from 'node:test';
import assert from 'node:assert/strict';
import { tokens, toMantineThemeConfig, toTamaguiThemes } from './tokens.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const [lighter, darker] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (lighter + 0.05) / (darker + 0.05);
}

test('Dark mode passes WCAG 2.2 AA text (>= 4.5:1) and SC 1.4.11 control border (>= 3.0:1)', () => {
  const d = tokens.dark;
  assert.ok(contrastRatio(d.ink, d.surface) >= 10.0, 'Dark ink on surface should be high contrast');
  assert.ok(contrastRatio(d.muted, d.surface) >= 4.5, 'Dark muted on surface must pass AA');
  assert.ok(contrastRatio(d.muted, d.subtle) >= 4.5, 'Dark muted on subtle must pass AA');
  assert.ok(contrastRatio(d.mutedHighContrast, d.subtle) >= 7.0, 'Dark AAA muted must pass >= 7:1');
  assert.ok(contrastRatio(d.borderControl, d.surface) >= 3.0, 'Dark control border must pass SC 1.4.11');
  assert.ok(contrastRatio(d.borderControl, d.subtle) >= 3.0, 'Dark control border on subtle must pass SC 1.4.11');
  assert.ok(contrastRatio(d.accent, d.accentSoft) >= 4.5, 'Dark accent on accentSoft must pass AA');
  assert.ok(contrastRatio(d.record, d.recordSoft) >= 4.5, 'Dark record on recordSoft must pass AA');
});

test('Light mode passes WCAG 2.2 AA text (>= 4.5:1) and SC 1.4.11 control border (>= 3.0:1)', () => {
  const l = tokens.light;
  assert.ok(contrastRatio(l.ink, l.surface) >= 12.0, 'Light ink on surface should be high contrast');
  assert.ok(contrastRatio(l.muted, l.surface) >= 4.5, 'Light muted on surface must pass AA');
  assert.ok(contrastRatio(l.muted, l.subtle) >= 4.5, 'Light muted on subtle must pass AA');
  assert.ok(contrastRatio(l.mutedHighContrast, l.subtle) >= 7.0, 'Light AAA muted must pass >= 7:1');
  assert.ok(contrastRatio(l.borderControl, l.surface) >= 3.0, 'Light control border must pass SC 1.4.11');
  assert.ok(contrastRatio(l.borderControl, l.subtle) >= 3.0, 'Light control border on subtle must pass SC 1.4.11');
  assert.ok(contrastRatio(l.accent, l.accentSoft) >= 4.5, 'Light accent on accentSoft must pass AA');
  assert.ok(contrastRatio(l.record, l.recordSoft) >= 4.5, 'Light record on recordSoft must pass AA');
});

test('Mantine and Tamagui adapters produce valid theme objects', () => {
  const mantine = toMantineThemeConfig();
  const tamagui = toTamaguiThemes();
  assert.equal(mantine.colors.dark.length, 10);
  assert.equal(tamagui.dark.background, tokens.dark.bg);
  assert.equal(tamagui.light.background, tokens.light.bg);
});
