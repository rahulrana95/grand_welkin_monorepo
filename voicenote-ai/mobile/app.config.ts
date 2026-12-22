export default {
  expo: {
    name: 'VoiceNote AI',
    slug: 'voicenote-ai',
    version: '1.0.0',
    orientation: 'portrait',
    scheme: 'voicenoteai',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    ios: {
      bundleIdentifier: 'com.grandwelkin.voicenoteai',
      supportsTablet: true,
      infoPlist: {
        UIBackgroundModes: ['audio', 'fetch'],
        NSMicrophoneUsageDescription:
          'VoiceNote AI uses your microphone to record meetings, lectures, and quick dictations.',
        NSSupportsLiveActivities: true,
        NSSupportsLiveActivitiesFrequentUpdates: true,
      },
    },
    android: {
      package: 'com.grandwelkin.voicenoteai',
      permissions: [
        'RECORD_AUDIO',
        'FOREGROUND_SERVICE',
        'FOREGROUND_SERVICE_MICROPHONE',
        'POST_NOTIFICATIONS',
      ],
    },
    extra: {
      apiUrl: process.env.EXPO_PUBLIC_API_URL || 'https://api.voicenote.grandwelkin.com',
      nativeAudioBridge: {
        ios: '../ios/native/VoiceNoteAudioModule.swift',
        android: '../android/native/VoiceNoteAudioModule.kt',
      },
    },
  },
};
