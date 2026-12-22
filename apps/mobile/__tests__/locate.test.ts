import { LOCATE_WAIT_MS, placeName, locate, type LocationPort } from '../src/features/address/locate';

// M14.7j (D-025): "Use my location" fills the pin draft and names the place under it.
const port = (over: Partial<LocationPort> = {}): LocationPort => ({
  requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  getCurrentPositionAsync: jest.fn().mockResolvedValue({ coords: { latitude: 11.23, longitude: 78.88 } }),
  reverseGeocodeAsync: jest.fn().mockResolvedValue([{ street: 'Amman Kovil Street', district: 'Melur', city: 'Perambalur', name: '12' }]),
  ...over,
});

describe('locate', () => {
  it('with permission: returns the position and a short place line', async () => {
    const set = jest.fn();
    const r = await locate(port(), set);
    expect(r).toEqual({ status: 'ok', lat: 11.23, lng: 78.88, place: 'Amman Kovil Street, Melur' });
    expect(set).toHaveBeenCalledWith(11.23, 78.88);
  });
  it('permission refused: says denied and leaves the pin alone', async () => {
    const set = jest.fn();
    const r = await locate(port({ requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }) }), set);
    expect(r).toEqual({ status: 'denied' });
    expect(set).not.toHaveBeenCalled();
  });
  it('no reading (GPS off): reports an error', async () => {
    const set = jest.fn();
    const r = await locate(port({ getCurrentPositionAsync: jest.fn().mockRejectedValue(new Error('off')) }), set);
    expect(r).toEqual({ status: 'error' });
    expect(set).not.toHaveBeenCalled();
  });
  it('a failed place lookup still keeps the pin, with no place line', async () => {
    const set = jest.fn();
    const r = await locate(port({ reverseGeocodeAsync: jest.fn().mockRejectedValue(new Error('x')) }), set);
    expect(r).toEqual({ status: 'ok', lat: 11.23, lng: 78.88, place: null });
    expect(set).toHaveBeenCalled();
  });
});

// Seen on the test phone: with no GPS answer the page said "Checking..." for ever and the button stayed off.
describe('a phone that finds no position', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const never = () => new Promise<never>(() => {});
  it('uses the last known position after the wait', async () => {
    const set = jest.fn();
    const r = locate({ ...port(), getCurrentPositionAsync: never, getLastKnownPositionAsync: async () => ({ coords: { latitude: 11.2, longitude: 78.8 } }) }, set);
    await jest.advanceTimersByTimeAsync(LOCATE_WAIT_MS);
    expect((await r).status).toBe('ok');
    expect(set).toHaveBeenCalledWith(11.2, 78.8);
  });
  it('gives up when there is none, so the customer can move the map', async () => {
    const set = jest.fn();
    const r = locate({ ...port(), getCurrentPositionAsync: never, getLastKnownPositionAsync: async () => null }, set);
    await jest.advanceTimersByTimeAsync(LOCATE_WAIT_MS);
    expect((await r).status).toBe('error');
    expect(set).not.toHaveBeenCalled();
  });
});

it('leaves out "Unnamed Road"', async () => {
  expect(await placeName({ reverseGeocodeAsync: async () => [{ street: 'Unnamed Road', city: 'Perambalur' }] }, 1, 2)).toBe('Perambalur');
});
