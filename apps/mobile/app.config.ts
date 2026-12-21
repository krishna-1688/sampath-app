import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Sampath Super Market',
  slug: 'sampath',
  version: '1.0.0',
  scheme: 'sampath',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  // D-028: the session sits in app storage; keep it out of Android backups.
  android: { package: 'in.sampath.app', allowBackup: false },
  plugins: [
    'expo-router',
    // D-025: "Use my location" on the pin screen; only while the app is open, never in the background.
    ['expo-location', { locationWhenInUsePermission: 'Sampath uses your location to put the delivery pin on your house.', isAndroidBackgroundLocationEnabled: false }],
  ],
  experiments: { typedRoutes: true },
};

export default config;
