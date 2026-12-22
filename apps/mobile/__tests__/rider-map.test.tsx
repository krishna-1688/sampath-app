import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { StopMap } from '../src/features/rider/StopMap';
import { openNavigation } from '../src/features/rider/openNavigation';
import { useMyPosition, type WatchPort } from '../src/features/rider/useMyPosition';

// Krishna, 22 Dec 2026: the rider's stop page needs a real map with the rider and the house, and Navigate must start by itself (D-036).
jest.setTimeout(30_000);
const mockFit = jest.fn();
const mockMove = jest.fn();
let mockProps: { mapPadding: { bottom: number }; onRegionChangeStart: (r: unknown, d: { isGesture?: boolean }) => void; showsUserLocation: boolean; initialRegion: { latitude: number; longitude: number } };
let mockBroken = false;
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  class MapView extends React.Component {
    componentDidMount() { this.props.onMapReady?.(); }
    fitToCoordinates(...a: unknown[]) { mockFit(...a); }
    animateToRegion(...a: unknown[]) { mockMove(...a); }
    render() {
      if (mockBroken) throw new Error('no native map');
      mockProps = this.props;
      return React.createElement(View, { testID: 'native-map' }, this.props.children);
    }
  }
  const Marker = (p: { coordinate: { latitude: number; longitude: number } }) => React.createElement(View, { testID: `marker-${p.coordinate.latitude},${p.coordinate.longitude}` });
  return { __esModule: true, default: MapView, Marker };
});
beforeEach(() => { jest.clearAllMocks(); mockBroken = false; });

const en = t('en').riderStop;
const house = { lat: 11.2, lng: 78.9 };
const at = (latitude: number, longitude: number) => ({ coords: { latitude, longitude } });

describe('useMyPosition', () => {
  const setup = (over: Partial<WatchPort> = {}) => {
    const remove = jest.fn();
    let tell: (p: ReturnType<typeof at>) => void = () => {};
    const port: WatchPort = {
      requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
      getLastKnownPositionAsync: jest.fn().mockResolvedValue(null),
      watchPositionAsync: jest.fn(async (_o, cb) => { tell = cb; return { remove }; }),
      ...over,
    };
    return { port, remove, tell: (p: ReturnType<typeof at>) => tell(p) };
  };
  it('follows the rider while the page is open and stops when it closes', async () => {
    const x = setup();
    const { result, unmount } = await renderHook(() => useMyPosition(x.port));
    await act(async () => {});
    expect(result.current).toEqual({ state: 'waiting', me: null });
    await act(async () => { x.tell(at(11.1, 78.8)); });
    expect(result.current).toEqual({ state: 'on', me: { lat: 11.1, lng: 78.8 } });
    await act(async () => { x.tell(at(11.15, 78.85)); });
    expect(result.current.me).toEqual({ lat: 11.15, lng: 78.85 });
    await unmount();
    expect(x.remove).toHaveBeenCalledTimes(1);
  });
  it('shows the last known position until the first reading', async () => {
    const x = setup({ getLastKnownPositionAsync: jest.fn().mockResolvedValue(at(11, 78)) });
    const { result } = await renderHook(() => useMyPosition(x.port));
    await act(async () => {});
    expect(result.current).toEqual({ state: 'on', me: { lat: 11, lng: 78 } });
    expect(x.port.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 120_000 }); // an old one could be a town away
  });
  it('permission refused, or location broken: "off", and nothing is watched', async () => {
    const no = setup({ requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }) });
    const a = await renderHook(() => useMyPosition(no.port));
    await act(async () => {});
    expect(a.result.current.state).toBe('off');
    expect(no.port.watchPositionAsync).not.toHaveBeenCalled();
    const bad = setup({ watchPositionAsync: jest.fn().mockRejectedValue(new Error('location services are off')) });
    const b = await renderHook(() => useMyPosition(bad.port));
    await act(async () => {});
    expect(b.result.current.state).toBe('off');
  });
  it('a watch that starts after the page closed is stopped at once', async () => {
    let start: (v: { remove: () => void }) => void = () => {};
    const x = setup({ watchPositionAsync: jest.fn(() => new Promise<{ remove: () => void }>((r) => { start = r; })) });
    const { unmount } = await renderHook(() => useMyPosition(x.port));
    await act(async () => {});
    await unmount();
    const remove = jest.fn();
    await act(async () => { start({ remove }); });
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe('StopMap', () => {
  it('opens on the house, marks it, and fits both once the rider is known', async () => {
    const { rerender } = await render(<StopMap lang="en" house={house} me={null} state="waiting" />);
    expect(mockProps.initialRegion).toMatchObject({ latitude: 11.2, longitude: 78.9 });
    expect(screen.getByTestId('marker-11.2,78.9')).toBeTruthy();
    expect(mockProps.showsUserLocation).toBe(false);
    expect(mockFit).not.toHaveBeenCalled();
    await rerender(<StopMap lang="en" house={house} me={{ lat: 11.19, lng: 78.9 }} state="on" />);
    expect(mockFit).toHaveBeenCalledTimes(1);
    expect(mockFit.mock.calls[0][0]).toEqual([{ latitude: 11.2, longitude: 78.9 }, { latitude: 11.19, longitude: 78.9 }]);
    expect(mockProps.showsUserLocation).toBe(true);
  });
  it('zooms in as the rider gets closer, but not for every few metres', async () => {
    const { rerender } = await render(<StopMap lang="en" house={house} me={{ lat: 11.18, lng: 78.9 }} state="on" />);
    await rerender(<StopMap lang="en" house={house} me={{ lat: 11.181, lng: 78.9 }} state="on" />);
    expect(mockFit).toHaveBeenCalledTimes(1);
    await rerender(<StopMap lang="en" house={house} me={{ lat: 11.19, lng: 78.9 }} state="on" />);
    expect(mockFit).toHaveBeenCalledTimes(2);
  });
  it('recovers when the phone first gives an old place far away', async () => {
    const { rerender } = await render(<StopMap lang="en" house={house} me={{ lat: 37.4, lng: -122 }} state="on" />);
    await rerender(<StopMap lang="en" house={house} me={{ lat: 11.19, lng: 78.9 }} state="on" />);
    expect(mockFit).toHaveBeenCalledTimes(2);
    expect(mockFit.mock.calls[1][0][1]).toEqual({ latitude: 11.19, longitude: 78.9 });
  });
  it('leaves the map alone once the rider moved it by hand, until the button is pressed', async () => {
    const { rerender } = await render(<StopMap lang="en" house={house} me={{ lat: 11.18, lng: 78.9 }} state="on" />);
    await act(async () => { mockProps.onRegionChangeStart({}, { isGesture: true }); });
    await rerender(<StopMap lang="en" house={house} me={{ lat: 11.19, lng: 78.9 }} state="on" />);
    expect(mockFit).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: en.showBoth }));
    await rerender(<StopMap lang="en" house={house} me={{ lat: 11.196, lng: 78.9 }} state="on" />);
    expect(mockFit).toHaveBeenCalledTimes(3);
  });
  it('says how far the house is, and follows the rider', async () => {
    const { rerender } = await render(<StopMap lang="en" house={house} me={{ lat: 11.18, lng: 78.9 }} state="on" />);
    expect(screen.getByText(en.away.replace('{d}', '2.2 km'))).toBeTruthy();
    await rerender(<StopMap lang="en" house={house} me={{ lat: 11.198, lng: 78.9 }} state="on" />);
    expect(screen.getByText(en.away.replace('{d}', '220 m'))).toBeTruthy();
  });
  it('keeps the Google logo clear of the distance line, as Google asks', async () => {
    await render(<StopMap lang="en" house={house} me={null} state="waiting" />);
    expect(mockProps.mapPadding.bottom).toBeGreaterThanOrEqual(54); // the 44 px row and its 10 px margin
  });
  it('the button shows both again', async () => {
    await render(<StopMap lang="en" house={house} me={{ lat: 11.18, lng: 78.9 }} state="on" />);
    await fireEvent.press(screen.getByRole('button', { name: en.showBoth }));
    expect(mockFit).toHaveBeenCalledTimes(2);
  });
  it('location off: says so, and the button goes back to the house', async () => {
    await render(<StopMap lang="en" house={house} me={null} state="off" />);
    expect(screen.getByText(en.locationOff)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.showBoth }));
    expect(mockMove).toHaveBeenCalledTimes(1);
    expect(mockFit).not.toHaveBeenCalled();
  });
  it('a phone build without the native map shows the drawn one', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockBroken = true;
    await render(<StopMap lang="en" house={house} me={null} state="waiting" />);
    expect(screen.getByTestId('map-placeholder')).toBeTruthy();
    quiet.mockRestore();
  });
});

describe('openNavigation', () => {
  const web = 'https://www.google.com/maps/dir/?api=1&destination=11.2,78.9&travelmode=two-wheeler&dir_action=navigate';
  it('Android: turn-by-turn in the Google Maps app', async () => {
    const open = jest.fn().mockResolvedValue(true);
    await openNavigation(open, house, 'android');
    expect(open.mock.calls).toEqual([['google.navigation:q=11.2,78.9&mode=l']]);
  });
  it('without the app, or on an iPhone: the web link', async () => {
    const open = jest.fn().mockRejectedValueOnce(new Error('no app')).mockResolvedValue(true);
    await openNavigation(open, house, 'android');
    expect(open.mock.calls[1]).toEqual([web]);
    const ios = jest.fn().mockResolvedValue(true);
    await openNavigation(ios, house, 'ios');
    expect(ios.mock.calls).toEqual([[web]]);
  });
  it('never throws when nothing can open a map', async () => {
    await expect(openNavigation(jest.fn().mockRejectedValue(new Error('x')), house, 'android')).resolves.toBe(false);
  });
});
