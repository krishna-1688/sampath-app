import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { t } from '@sampath/shared';
import PinScreen from '../app/address/pin';
import { PinView } from '../src/features/address/PinView';
import { usePinDraft } from '../src/features/address/pinDraft';
import { MAP_STYLE } from '../src/features/address/mapStyle';
import { SHOP_PIN } from '../src/shopConfig';
import { setAddressService } from '../src/addressService';
import { resetLangForTests, setLang } from '../src/i18n';

// The real map on "Pin your house" (design 4, OQ-32, D-032).
// The first render loads the whole page; with an empty Jest cache that alone can pass the usual 5 seconds.
jest.setTimeout(30_000);
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));

type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };
interface MapProps {
  initialRegion: Region; mapPadding: { bottom: number; top: number }; customMapStyle: unknown;
  onMapReady: () => void;
  onRegionChangeStart: (r: Region, d: { isGesture?: boolean }) => void;
  onRegionChangeComplete: (r: Region, d: { isGesture?: boolean }) => void;
}
const mockAnimate = jest.fn();
let mockProps: MapProps;
let mockBroken = false;
let mockSlow = false; // the native map is not ready yet
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  class MapView extends React.Component {
    componentDidMount() { if (!mockSlow) this.props.onMapReady?.(); }
    animateToRegion(...a: unknown[]) { mockAnimate(...a); }
    render() {
      if (mockBroken) throw new Error('no native map');
      mockProps = this.props;
      return React.createElement(View, { testID: 'native-map' });
    }
  }
  return { __esModule: true, default: MapView };
});

const mockLoc = { granted: true, at: { latitude: 11.2, longitude: 78.9 }, position: null as null | Promise<unknown> };
const mockGeocode = jest.fn();
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: () => Promise.resolve({ granted: mockLoc.granted }),
  getCurrentPositionAsync: () => mockLoc.position ?? Promise.resolve({ coords: mockLoc.at }),
  reverseGeocodeAsync: (p: unknown) => mockGeocode(p),
}));

const en = t('en').pin;
const okZone = { status: 'ok' as const, zone: 'A', km: 1.2, fee: 10, min_order: 300, free_above: 500 };
const zoneForPin = jest.fn();
const region = (latitude: number, longitude: number): Region => ({ latitude, longitude, latitudeDelta: 0.004, longitudeDelta: 0.004 });
const drag = async (lat: number, lng: number) => {
  await act(async () => mockProps.onRegionChangeStart(region(lat, lng), { isGesture: true }));
  await act(async () => mockProps.onRegionChangeComplete(region(lat, lng), { isGesture: true }));
};
const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockBroken = false;
  mockSlow = false;
  mockLoc.granted = true;
  mockLoc.position = null;
  mockGeocode.mockReset().mockResolvedValue([{ street: 'Temple Street', district: 'Siruvachur' }]);
  zoneForPin.mockReset().mockResolvedValue(okZone);
  setAddressService({ zoneForPin } as never);
  usePinDraft.getState().clear();
  resetLangForTests();
  await setLang('en');
});
afterEach(() => jest.useRealTimers());

describe('the map on the pin page', () => {
  it('moves to the phone\'s position on opening, and names the place', async () => {
    await render(<PinScreen />);
    await wait(0);
    expect(mockAnimate).toHaveBeenCalledWith(expect.objectContaining({ latitude: 11.2, longitude: 78.9 }), expect.any(Number));
    expect(usePinDraft.getState()).toMatchObject({ lat: 11.2, lng: 78.9 });
    expect(screen.getByText('Temple Street, Siruvachur')).toBeTruthy();
  });

  it('permission refused: opens on the shop, says so, does not take the shop as the house, and still works by dragging', async () => {
    mockLoc.granted = false;
    await render(<PinScreen />);
    await act(async () => mockProps.onRegionChangeComplete(region(SHOP_PIN.lat, SHOP_PIN.lng), { isGesture: false }));
    await wait(600);
    expect(mockProps.initialRegion).toMatchObject({ latitude: SHOP_PIN.lat, longitude: SHOP_PIN.lng });
    expect(screen.getByText(en.denied)).toBeTruthy();
    expect(screen.queryByText(en.checking)).toBeNull();
    expect(usePinDraft.getState().lat).toBeNull();
    expect(zoneForPin).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: en.confirm }));
    expect(mockPush).not.toHaveBeenCalled();
    await drag(11.19, 78.87);
    await wait(500);
    expect(zoneForPin).toHaveBeenCalledWith(11.19, 78.87);
    await fireEvent.press(screen.getByRole('button', { name: en.confirm }));
    expect(mockPush).toHaveBeenCalledWith('/address/details');
  });

  it('a phone that finds no position says so instead of doing nothing; moving the map takes the message away', async () => {
    mockLoc.position = new Promise(() => {});
    await render(<PinScreen />);
    expect(screen.getByTestId('locating')).toBeTruthy();
    await wait(10_000);
    expect(screen.queryByTestId('locating')).toBeNull();
    expect(screen.getByText(en.noLocation)).toBeTruthy();
    await drag(11.19, 78.87);
    expect(screen.queryByText(en.noLocation)).toBeNull();
  });

  it('dragging moves the pin, asks for the fee after 500 ms and renames the place', async () => {
    await render(<PinScreen />);
    await wait(600);
    zoneForPin.mockClear();
    mockGeocode.mockResolvedValue([{ street: 'School Road', district: 'Siruvachur' }]);
    await drag(11.21, 78.91);
    expect(usePinDraft.getState()).toMatchObject({ lat: 11.21, lng: 78.91 });
    await wait(400);
    expect(zoneForPin).not.toHaveBeenCalled();
    await wait(150);
    expect(zoneForPin).toHaveBeenCalledWith(11.21, 78.91);
    expect(screen.getByText('School Road, Siruvachur')).toBeTruthy();
  });

  it('while the map is moving the old answer cannot be confirmed', async () => {
    await render(<PinScreen />);
    await wait(600);
    await act(async () => mockProps.onRegionChangeStart(region(11.3, 78.9), { isGesture: true }));
    await fireEvent.press(screen.getByRole('button', { name: en.confirm }));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('a slow name for an older spot is dropped', async () => {
    await render(<PinScreen />);
    await wait(600);
    const done: ((v: unknown) => void)[] = [];
    mockGeocode.mockImplementation(() => new Promise((r) => done.push(r)));
    await drag(11.21, 78.91);
    await drag(11.22, 78.92);
    await act(async () => done[1]!([{ street: 'New Street' }]));
    await act(async () => done[0]!([{ street: 'Old Street' }]));
    expect(screen.getByText('New Street')).toBeTruthy();
    expect(screen.queryByText('Old Street')).toBeNull();
  });

  it('a GPS answer that comes after the customer moved the map does not pull the pin away', async () => {
    let gps: (v: unknown) => void = () => {};
    mockLoc.position = new Promise((r) => { gps = r; });
    await render(<PinScreen />);
    await drag(11.21, 78.91);
    await act(async () => gps({ coords: { latitude: 11.2, longitude: 78.9 } }));
    await wait(600);
    expect(usePinDraft.getState()).toMatchObject({ lat: 11.21, lng: 78.91 });
    expect(mockAnimate).not.toHaveBeenCalled();
  });

  it('a GPS answer that comes before the map is ready still moves the map (the library ignores moves until then)', async () => {
    mockSlow = true;
    await render(<PinScreen />);
    await wait(0);
    expect(usePinDraft.getState().lat).toBe(11.2);
    mockAnimate.mockClear();
    await act(async () => mockProps.onMapReady());
    expect(mockAnimate).toHaveBeenCalledWith(expect.objectContaining({ latitude: 11.2, longitude: 78.9 }), expect.any(Number));
  });

  const pressWhileGliding = async () => {
    usePinDraft.getState().set(11.25, 78.85);
    await render(<PinScreen />);
    await wait(600);
    let gps: (v: unknown) => void = () => {};
    mockLoc.position = new Promise((r) => { gps = r; });
    await act(async () => mockProps.onRegionChangeStart(region(11.3, 78.9), { isGesture: true }));
    await fireEvent.press(screen.getByRole('button', { name: en.useLocation }));
    return () => act(async () => gps({ coords: { latitude: 11.2, longitude: 78.9 } }));
  };
  it('"Use my location" pressed while the map still glides: the glide stops first, then the phone\'s position wins', async () => {
    const gps = await pressWhileGliding();
    await act(async () => mockProps.onRegionChangeComplete(region(11.3, 78.9), { isGesture: true }));
    await gps();
    expect(usePinDraft.getState()).toMatchObject({ lat: 11.2, lng: 78.9 });
    await wait(600);
    expect(screen.getByText('Temple Street, Siruvachur')).toBeTruthy();
  });
  it('a position that cuts the glide short does not leave the screen on "checking"', async () => {
    const gps = await pressWhileGliding();
    await gps();
    await act(async () => mockProps.onRegionChangeComplete(region(11.2, 78.9), { isGesture: false }));
    await wait(600);
    expect(usePinDraft.getState()).toMatchObject({ lat: 11.2, lng: 78.9 });
    expect(screen.queryByText(en.checking)).toBeNull();
  });

  it('coming back with a pin opens there and does not ask the phone again', async () => {
    usePinDraft.getState().set(11.25, 78.85);
    await render(<PinScreen />);
    await wait(600);
    expect(mockProps.initialRegion).toMatchObject({ latitude: 11.25, longitude: 78.85 });
    expect(mockAnimate).not.toHaveBeenCalled();
    expect(usePinDraft.getState()).toMatchObject({ lat: 11.25, lng: 78.85 });
    expect(screen.getByText('Temple Street, Siruvachur')).toBeTruthy();
  });

  it('"Use my location" brings the map back to the phone', async () => {
    usePinDraft.getState().set(11.25, 78.85);
    await render(<PinScreen />);
    await fireEvent.press(screen.getByRole('button', { name: en.useLocation }));
    await wait(0);
    expect(mockAnimate).toHaveBeenCalledWith(expect.objectContaining({ latitude: 11.2, longitude: 78.9 }), expect.any(Number));
  });

  it('keeps the Google logo above the panel without moving the centre, and uses the soft style', async () => {
    await render(<PinScreen />);
    await wait(0);
    expect(mockProps.mapPadding.bottom).toBeGreaterThanOrEqual(24);
    expect(mockProps.mapPadding.top).toBe(mockProps.mapPadding.bottom);
    expect(mockProps.customMapStyle).toBe(MAP_STYLE);
  });

  it('a phone build without the native map shows the drawn map instead of crashing', async () => {
    mockBroken = true;
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    await render(<PinScreen />);
    await wait(0);
    expect(screen.queryByTestId('native-map')).toBeNull();
    expect(screen.getByTestId('map-placeholder')).toBeTruthy();
    expect(screen.getByRole('button', { name: en.useLocation })).toBeTruthy();
    quiet.mockRestore();
  });
});

describe('the pin itself', () => {
  const base = { lang: 'en' as const, state: 'ok' as const, zone: okZone, locationDenied: false, onUseLocation: jest.fn(), onConfirm: jest.fn(), map: null };
  it('its tip stands exactly on the middle of the map', async () => {
    await render(<PinView {...base} />);
    const s = StyleSheet.flatten(screen.getByTestId('pin-mark').props.style);
    // Icon box: the tip is drawn at 21/24 of its height.
    expect(s).toMatchObject({ position: 'absolute', top: '50%', left: '50%' });
    expect(s.marginTop).toBeCloseTo(-(s.height * 21) / 24, 0);
    expect(s.marginLeft).toBe(-s.width / 2);
  });
  it('the pin lifts and the bubble fades while the map moves, on the native driver', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    const r = await render(<PinView {...base} />);
    expect(screen.getByText(en.tipTitle)).toBeTruthy();
    await r.rerender(<PinView {...base} moving />);
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, useNativeDriver: true }));
    await r.rerender(<PinView {...base} moving={false} />);
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 0, useNativeDriver: true }));
    timing.mockRestore();
  });
  it('with reduced motion the bubble just goes away and the pin stays still', async () => {
    const calm = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const timing = jest.spyOn(Animated, 'timing');
    const r = await render(<PinView {...base} />);
    await wait(0);
    timing.mockClear();
    await r.rerender(<PinView {...base} moving />);
    await wait(0);
    expect(timing).not.toHaveBeenCalled();
    const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style);
    expect(style('pin-tip').opacity).toBe(0);
    expect(style('pin-mark').transform).toEqual([{ translateY: 0 }]);
    calm.mockRestore();
    timing.mockRestore();
  });
});
