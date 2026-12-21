import * as Sentry from '@sentry/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TelemetryConfig } from './telemetry';

// The real Sentry SDK, install id and keys for initTelemetry (M14.2). Imported only by the app root, so screens and tests
// that use `telemetry` do not load native modules.

const INSTALL_KEY = 'telemetry-install-id';
async function storedInstallId(): Promise<string> {
  const have = await AsyncStorage.getItem(INSTALL_KEY);
  if (have) return have;
  const id = `i-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  await AsyncStorage.setItem(INSTALL_KEY, id);
  return id;
}

/** Expo only inlines `process.env.EXPO_PUBLIC_*` when written out in full. */
export const nativeTelemetryConfig = (): TelemetryConfig => ({
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN ?? '',
  posthogKey: process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '',
  posthogHost: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? '',
  env: { NODE_ENV: process.env.NODE_ENV, JEST_WORKER_ID: process.env.JEST_WORKER_ID },
  fetch: (url, init) => fetch(url, init),
  installId: storedInstallId,
  sentry: Sentry,
});
