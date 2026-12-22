export default {
  expo: {
    name: 'VoiceNote AI',
    slug: 'voicenote-ai',
    version: '1.0.0',
    orientation: 'portrait',
    scheme: 'voicenoteai',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    plugins: [
      [
        'expo-av',
        {
          microphonePermission:
            'VoiceNote AI uses your microphone to record meetings, lectures, and quick dictations.',
        },
      ],
      'expo-apple-authentication',
      'expo-secure-store',
    ],
    ios: {
      bundleIdentifier: 'com.grandwelkin.voicenoteai',
      supportsTablet: true,
      usesAppleSignIn: true,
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
        'android.permission.RECORD_AUDIO',
        'android.permission.FOREGROUND_SERVICE',
        'android.permission.FOREGROUND_SERVICE_MICROPHONE',
        'android.permission.POST_NOTIFICATIONS',
      ],
    },
    extra: {
      eas: {
        projectId: 'a9863155-fa5d-4165-a7ca-a114344ca90c',
      },
      apiUrl:
        process.env.EXPO_PUBLIC_API_URL ||
        'https://voicenote-api-258401284210.asia-southeast1.run.app',
    },
    owner: 'rahulrana95',
  },
};
