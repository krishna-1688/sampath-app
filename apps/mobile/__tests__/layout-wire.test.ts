// Bug (M14.7 emulator pass): services were wired in the root layout's effect, which runs after the screens' own effects,
// so on a cold start Home asked for its feed before any service existed and said "offline".
const mockWire = jest.fn();
jest.mock('../src/wireServices', () => ({ wireServices: (...a: unknown[]) => mockWire(...a) }));
jest.mock('../src/lib/telemetryNative', () => ({ nativeTelemetryConfig: () => ({}) }));
jest.mock('../src/lib/telemetry', () => ({ initTelemetry: () => Promise.resolve() }));
jest.mock('../src/supabase', () => ({ supabase: { fake: true } }));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(() => Promise.resolve()), hideAsync: jest.fn() }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@expo-google-fonts/catamaran', () => ({}));
jest.mock('@expo-google-fonts/hind-madurai', () => ({}));
jest.mock('expo-router', () => ({ Stack: () => null, router: { replace: jest.fn() } }));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('root layout', () => {
  it('connects the services as soon as the app loads, before any screen renders', () => {
    jest.isolateModules(() => { require('../app/_layout'); });
    expect(mockWire).toHaveBeenCalledTimes(1);
    expect(mockWire).toHaveBeenCalledWith({ fake: true });
  });
});
