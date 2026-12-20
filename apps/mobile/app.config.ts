import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Sampath Super Market',
  slug: 'sampath',
  version: '1.0.0',
  scheme: 'sampath',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  android: { package: 'in.sampath.app' },
  plugins: ['expo-router'],
  experiments: { typedRoutes: true },
};

export default config;
