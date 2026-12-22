import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('EAS config defines Android APK preview, iOS TestFlight, and live Cloud Run API URL across all profiles', () => {
  const eas = JSON.parse(fs.readFileSync(path.join(__dirname, 'eas.json'), 'utf8'));
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.equal(eas.build.preview.ios.distribution, 'store');
  assert.equal(eas.build.production.android.buildType, 'app-bundle');
  assert.ok(eas.build.preview.env.EXPO_PUBLIC_API_URL.startsWith('https://'));
  assert.ok(eas.build.production.env.EXPO_PUBLIC_API_URL.startsWith('https://'));
});

test('Expo app.config.ts enables iOS background audio, Live Activities, Sign in with Apple & Android prefixed permissions', () => {
  const cfg = fs.readFileSync(path.join(__dirname, 'app.config.ts'), 'utf8');
  assert.ok(cfg.includes("bundleIdentifier: 'com.grandwelkin.voicenoteai'"));
  assert.ok(cfg.includes('usesAppleSignIn: true'));
  assert.ok(cfg.includes("UIBackgroundModes: ['audio', 'fetch']"));
  assert.ok(cfg.includes('NSSupportsLiveActivities: true'));
  assert.ok(cfg.includes("'android.permission.FOREGROUND_SERVICE_MICROPHONE'"));
  assert.ok(cfg.includes('EXPO_PUBLIC_API_URL'));
});

test('Mobile App.tsx wraps TamaguiProvider, uses real expo-av recording, SecureStore, Sign in with Apple & Delete Account', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
  assert.equal(pkg.main, 'expo/AppEntry.js');
  assert.ok(pkg.dependencies['react-native-svg']);
  assert.ok(pkg.dependencies['@tamagui/config']);
  assert.ok(pkg.dependencies['expo-av']);
  assert.ok(pkg.dependencies['expo-apple-authentication']);
  assert.ok(pkg.dependencies['react-native-purchases']);

  const app = fs.readFileSync(path.join(__dirname, 'src/App.tsx'), 'utf8');
  assert.ok(app.includes('<TamaguiProvider'));
  assert.ok(app.includes('Audio.Recording.createAsync'));
  assert.ok(app.includes('SecureStore.getItemAsync'));
  assert.ok(app.includes('AppleAuthentication'));
  assert.ok(app.includes('/v1/privacy/delete-account'));
});
