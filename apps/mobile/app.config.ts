import type { ExpoConfig } from 'expo/config';

// D-032: Google Maps on the pin page. The key is read from the machine that builds (apps/mobile/.env.local, or an EAS variable) and
// goes only into android.config, which Expo writes to the Android manifest and strips from the config the app and the dev server show.
// Do not move it to `plugins`, `extra` or an EXPO_PUBLIC_ name. Expo Go has its own key and does not use this one.
const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
if (!mapsKey) console.warn('GOOGLE_MAPS_ANDROID_API_KEY is not set: a build made now shows an empty map on the pin page.');

const config: ExpoConfig = {
  name: 'Sampath Super Market',
  slug: 'sampath',
  version: '1.0.0',
  scheme: 'sampath',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  // D-028: the session sits in app storage; keep it out of Android backups.
  // Without any key in the manifest Google's map crashes the app; with a wrong one it is only empty.
  android: { package: 'in.sampath.app', allowBackup: false, config: { googleMaps: { apiKey: mapsKey || 'not-set' } } },
  plugins: [
    'expo-router',
    // D-025: "Use my location" on the pin screen, only while the app is open.
    // D-037: during a delivery run the rider's phone goes on sharing behind Google Maps, through Android's location service with a
    // notice on the screen. That needs no "all the time" location permission, so it stays off.
    ['expo-location', { locationWhenInUsePermission: 'Sampath uses your location to put the delivery pin on your house.', isAndroidBackgroundLocationEnabled: false, isAndroidForegroundServiceEnabled: true }],
  ],
  experiments: { typedRoutes: true },
};

export default config;
