import { locate, type LocationPort } from '../src/features/address/locate';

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
