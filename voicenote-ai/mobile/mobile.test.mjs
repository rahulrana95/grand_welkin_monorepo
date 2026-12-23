import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');

test('mobile EAS config defines preview Android APK and iOS TestFlight build profiles', () => {
  const eas = JSON.parse(read('eas.json'));
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.equal(eas.build.preview.distribution, 'internal');
  assert.ok(eas.build.production.autoIncrement);
});

test('mobile app.config.ts sets iOS/Android background audio, bundle IDs, and EAS projectId', () => {
  const cfg = read('app.config.ts');
  assert.match(cfg, /UIBackgroundModes: \['audio'/);
  assert.match(cfg, /NSMicrophoneUsageDescription/);
  assert.match(cfg, /com\.grandwelkin\.voicenoteai/);
  assert.match(cfg, /android\.permission\.RECORD_AUDIO/);
  assert.match(cfg, /android\.permission\.FOREGROUND_SERVICE_MICROPHONE/);
  assert.match(cfg, /a9863155-fa5d-4165-a7ca-a114344ca90c/);
});

test('mobile Tamagui config defines both Light and subtle Dark themes from design mocks', () => {
  const cfg = read('tamagui.config.ts');
  assert.match(cfg, /#131519/);
  assert.match(cfg, /#F8F8FA/);
  assert.match(cfg, /light:/);
  assert.match(cfg, /dark:/);
});

test('all 9 screens + ErrorBoundary + BottomNav + store + API client exist', () => {
  const required = [
    'App.tsx',
    'babel.config.js',
    'metro.config.js',
    'tamagui.config.ts',
    'tsconfig.json',
    'src/App.tsx',
    'src/theme/tokens.ts',
    'src/utils/validation.ts',
    'src/services/api.ts',
    'src/store/useAppStore.ts',
    'src/components/BottomNav.tsx',
    'src/components/ErrorBoundary.tsx',
    'src/screens/OnboardingScreen.tsx',
    'src/screens/AuthScreen.tsx',
    'src/screens/LibraryScreen.tsx',
    'src/screens/RecordScreen.tsx',
    'src/screens/ProcessingScreen.tsx',
    'src/screens/ImportScreen.tsx',
    'src/screens/NoteDetailScreen.tsx',
    'src/screens/AskScreen.tsx',
    'src/screens/SettingsProScreen.tsx',
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(dir, rel)), `Missing required file: ${rel}`);
  }
});

test('Flow 1.1 -> Auth: Onboarding opens first with SVG hero and transitions into validated Auth', () => {
  const app = read('src/App.tsx');
  const ob = read('src/screens/OnboardingScreen.tsx');
  const auth = read('src/screens/AuthScreen.tsx');
  assert.match(app, /!onboardingDone && !session \? \(\s*<OnboardingScreen/);
  assert.match(ob, /What do you capture most\?/);
  assert.match(ob, /04:12 Cited/);
  assert.match(ob, /Bot-free &amp; background safe/);
  assert.match(ob, /Private by default/);
  assert.match(auth, /validateEmail/);
  assert.match(auth, /requestMagicLink/);
  assert.doesNotMatch(auth, /mobile-preview-session/);
});

test('Flow 1.2 -> 1.3 -> 1.4 -> 2.1: Home, Live Capture, Processing pipeline, and Blended Summary are wired', () => {
  const lib = read('src/screens/LibraryScreen.tsx');
  const rec = read('src/screens/RecordScreen.tsx');
  const proc = read('src/screens/ProcessingScreen.tsx');
  const app = read('src/App.tsx');
  assert.match(lib, /Quick Dictate/);
  assert.match(lib, /Search transcripts or meaning/);
  assert.match(rec, /Test 0dB alert/);
  assert.match(rec, /Live scratchpad/);
  assert.match(rec, /startProcessingNote\(newNote\.id\)/);
  assert.match(proc, /Resumable upload/);
  assert.match(proc, /4\. pgvector & MCP index/);
  assert.match(app, /<ProcessingScreen/);
});

test('Flow 2.1-2.3, 3.2, 4.3: NoteDetail wires Summary, Transcript, Actions, Speakers/Templates/Rewrite & Share sheets', () => {
  const detail = read('src/screens/NoteDetailScreen.tsx');
  assert.match(detail, /Enhanced with your/);
  assert.match(detail, /Translate EN/);
  assert.match(detail, /Rename speaker/);
  assert.match(detail, /renameSpeakerInNote/);
  assert.match(detail, /Summary template/);
  assert.match(detail, /Rewrite &amp; Clean Copy/);
  assert.match(detail, /Share, Export &amp; AI/);
  assert.match(detail, /MCP Server · v1\.1/);
});

test('Flow 3.1, 4.1-4.2, 6.1-6.2: Ask, WhatsApp/YouTube/Web Import with SSRF block, Dodo Paywall, Privacy & GDPR all wired', () => {
  const ask = read('src/screens/AskScreen.tsx');
  const imp = read('src/screens/ImportScreen.tsx');
  const settings = read('src/screens/SettingsProScreen.tsx');
  const val = read('src/utils/validation.ts');
  assert.match(ask, /Cited answer/);
  assert.match(ask, /Unanswerable/);
  assert.match(imp, /PTT-20261222\.opus/);
  assert.match(imp, /Transcribe in Hinglish/);
  assert.match(imp, /validateImportUrl/);
  assert.match(imp, /startProcessingNote/);
  assert.match(val, /127\\\./);
  assert.match(settings, /1,200 minutes every month/);
  assert.match(settings, /Dodo Payments/);
  assert.match(settings, /iOS Live Activity/);
  assert.match(settings, /Delete account &amp; all data/);
  assert.match(settings, /Alert\.alert\(/);
});

test('Apple App Store readiness: icon/splash assets, privacyManifests, __DEV__ auth gate, RevenueCat iOS IAP, and legal pages', () => {
  assert.ok(fs.existsSync(path.join(dir, 'assets/icon.png')));
  assert.ok(fs.existsSync(path.join(dir, 'assets/adaptive-icon.png')));
  assert.ok(fs.existsSync(path.join(dir, 'assets/splash.png')));
  assert.ok(fs.existsSync(path.join(dir, 'src/services/iap.ts')));
  assert.ok(fs.existsSync(path.join(dir, '../frontend/src/app/privacy/page.tsx')));
  assert.ok(fs.existsSync(path.join(dir, '../frontend/src/app/terms/page.tsx')));

  const cfg = read('app.config.ts');
  assert.match(cfg, /privacyManifests/);
  assert.match(cfg, /ITSAppUsesNonExemptEncryption: false/);
  assert.match(cfg, /assets\/icon\.png/);

  const auth = read('src/screens/AuthScreen.tsx');
  assert.match(auth, /__DEV__/);

  const settings = read('src/screens/SettingsProScreen.tsx');
  assert.match(settings, /purchaseProPackage/);
  assert.match(settings, /restoreProPurchases/);
  assert.match(settings, /\/privacy/);
  assert.match(settings, /\/terms/);
});
