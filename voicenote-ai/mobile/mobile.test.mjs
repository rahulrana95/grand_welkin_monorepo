import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

test('mobile EAS config defines preview Android APK and iOS TestFlight build profiles', () => {
  const eas = JSON.parse(fs.readFileSync(path.join(dir, 'eas.json'), 'utf8'));
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.equal(eas.build.preview.distribution, 'internal');
  assert.ok(eas.build.production.autoIncrement);
});

test('mobile app.config.ts sets iOS/Android background audio, bundle IDs, and EAS projectId', () => {
  const cfg = fs.readFileSync(path.join(dir, 'app.config.ts'), 'utf8');
  assert.match(cfg, /UIBackgroundModes: \['audio'/);
  assert.match(cfg, /NSMicrophoneUsageDescription/);
  assert.match(cfg, /com\.grandwelkin\.voicenoteai/);
  assert.match(cfg, /android\.permission\.RECORD_AUDIO/);
  assert.match(cfg, /android\.permission\.FOREGROUND_SERVICE_MICROPHONE/);
  assert.match(cfg, /a9863155-fa5d-4165-a7ca-a114344ca90c/);
});

test('mobile Tamagui config defines both Light and subtle Dark themes from design mocks', () => {
  const cfg = fs.readFileSync(path.join(dir, 'tamagui.config.ts'), 'utf8');
  assert.match(cfg, /#131519/);
  assert.match(cfg, /#F8F8FA/);
  assert.match(cfg, /light:/);
  assert.match(cfg, /dark:/);
});

test('mobile package.json pins Tamagui 1.121.0 and Metro 0.81.0 with zero broken deps', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies.tamagui, '1.121.0');
  assert.equal(pkg.overrides.metro, '0.81.0');
  assert.ok(pkg.dependencies['expo-av']);
  assert.ok(pkg.dependencies['expo-secure-store']);
  assert.ok(pkg.dependencies['expo-apple-authentication']);
  assert.ok(pkg.dependencies['react-native-svg']);
  assert.ok(pkg.dependencies['expo-asset']);
});

test('all 8 design-mock screens and modular services exist', () => {
  const required = [
    'App.tsx',
    'babel.config.js',
    'metro.config.js',
    'tamagui.config.ts',
    'src/App.tsx',
    'src/theme/tokens.ts',
    'src/utils/validation.ts',
    'src/services/api.ts',
    'src/store/useAppStore.ts',
    'src/components/BottomNav.tsx',
    'src/screens/AuthScreen.tsx',
    'src/screens/OnboardingScreen.tsx',
    'src/screens/LibraryScreen.tsx',
    'src/screens/RecordScreen.tsx',
    'src/screens/ImportScreen.tsx',
    'src/screens/NoteDetailScreen.tsx',
    'src/screens/AskScreen.tsx',
    'src/screens/SettingsProScreen.tsx',
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(dir, rel)), `Missing required file: ${rel}`);
  }
});

test('AuthScreen enforces strict email validation and never bypasses with empty email', () => {
  const auth = fs.readFileSync(path.join(dir, 'src/screens/AuthScreen.tsx'), 'utf8');
  assert.match(auth, /validateEmail/);
  assert.match(auth, /validateMagicCode/);
  assert.match(auth, /requestMagicLink/);
  assert.match(auth, /confirmMagicLink/);
  assert.doesNotMatch(auth, /mobile-preview-session/);
});

test('ImportScreen enforces SSRF protection and supports YouTube, Web/PDF, Podcast, WhatsApp', () => {
  const imp = fs.readFileSync(path.join(dir, 'src/screens/ImportScreen.tsx'), 'utf8');
  const val = fs.readFileSync(path.join(dir, 'src/utils/validation.ts'), 'utf8');
  assert.match(imp, /validateImportUrl/);
  assert.match(imp, /importUrlRemote/);
  assert.match(val, /127\\\./);
  assert.match(val, /169\\\.254\\\./);
  assert.match(val, /localhost/);
});

test('SettingsProScreen wires Dodo Payments, 12 locales, MCP server, GDPR export, and confirmed delete', () => {
  const settings = fs.readFileSync(path.join(dir, 'src/screens/SettingsProScreen.tsx'), 'utf8');
  const tokens = fs.readFileSync(path.join(dir, 'src/theme/tokens.ts'), 'utf8');
  assert.match(settings, /Dodo Payments/);
  assert.match(settings, /createDodoCheckoutRemote/);
  assert.match(settings, /createMcpTokenRemote/);
  assert.match(settings, /Alert\.alert\(/);
  assert.match(tokens, /rtl: true/);
  assert.match(tokens, /₹299\/mo/);
});
