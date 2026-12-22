import type { ExpoConfig } from 'expo/config';
import config from '../app.config';

// Security audit (D-028): the login session lives in app storage; Android must not copy it into backups.
describe('app.config security', () => {
  it('turns Android backup off', () => {
    expect(config.android?.allowBackup).toBe(false);
  });
  it('asks only for foreground location', () => {
    const loc = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-location') as [string, Record<string, unknown>] | undefined;
    expect(loc?.[1].isAndroidBackgroundLocationEnabled).toBe(false);
  });
});

// D-032: the Google Maps key goes only into the Android manifest slot that Expo strips from everything the app can read.
const FAKE = 'test-only-not-a-real-key';
const load = (key?: string): ExpoConfig => {
  jest.resetModules();
  if (key === undefined) delete process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  else process.env.GOOGLE_MAPS_ANDROID_API_KEY = key;
  return require('../app.config').default;
};

describe('app.config maps key', () => {
  const before = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  afterEach(() => {
    if (before === undefined) delete process.env.GOOGLE_MAPS_ANDROID_API_KEY;
    else process.env.GOOGLE_MAPS_ANDROID_API_KEY = before;
    jest.restoreAllMocks();
  });
  it('puts the key in the private Android slot and nowhere else', () => {
    const c = load(FAKE);
    expect(c.android?.config?.googleMaps?.apiKey).toBe(FAKE);
    const rest = JSON.stringify({ ...c, android: { ...c.android, config: undefined } });
    expect(rest).not.toContain(FAKE);
  });
  it('a missing key only warns; the build still gets a value, because Google\'s map crashes the app without one', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const c = load();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('GOOGLE_MAPS_ANDROID_API_KEY'));
    expect(c.android?.config?.googleMaps?.apiKey).toBeTruthy();
    expect(c.android?.package).toBe('in.sampath.app');
  });
});
