// Expo app config. A .ts file (not app.json) so values can be typed and, in
// later milestones, read from environment variables (12-factor config).
// ios/ and android/ are generated from this file by `expo prebuild`.
import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Pocket Bank',
  slug: 'pocket-bank',
  version: '1.0.0',
  scheme: 'pocketbank',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'dev.pocketbank.app',
    icon: './assets/expo.icon',
  },
  android: {
    package: 'dev.pocketbank.app',
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'server',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#208AEF',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
