import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('EAS config defines Android APK preview and iOS TestFlight store distribution', () => {
  const eas = JSON.parse(fs.readFileSync(path.join(__dirname, 'eas.json'), 'utf8'));
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.equal(eas.build.preview.ios.distribution, 'store');
  assert.equal(eas.build.production.android.buildType, 'app-bundle');
  assert.ok(eas.build.preview.env.EXPO_PUBLIC_API_URL.startsWith('https://'));
});

test('Expo app.config.ts enables iOS background audio + Live Activities and Android foreground mic', () => {
  const cfg = fs.readFileSync(path.join(__dirname, 'app.config.ts'), 'utf8');
  assert.ok(cfg.includes("bundleIdentifier: 'com.grandwelkin.voicenoteai'"));
  assert.ok(cfg.includes("UIBackgroundModes: ['audio', 'fetch']"));
  assert.ok(cfg.includes('NSSupportsLiveActivities: true'));
  assert.ok(cfg.includes("'FOREGROUND_SERVICE_MICROPHONE'"));
  assert.ok(cfg.includes('EXPO_PUBLIC_API_URL'));
});

test('Mobile App.tsx uses Tamagui + Lucide and connects to EXPO_PUBLIC_API_URL', () => {
  const app = fs.readFileSync(path.join(__dirname, 'src/App.tsx'), 'utf8');
  assert.ok(app.includes("from 'tamagui'"));
  assert.ok(app.includes("from 'lucide-react-native'"));
  assert.ok(app.includes('EXPO_PUBLIC_API_URL'));
  assert.ok(app.includes('/v1/auth/oauth/google'));
  assert.ok(app.includes('/voicenote.v1.SyncService/PullDelta'));
});
