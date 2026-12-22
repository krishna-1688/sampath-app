import { describe, expect, it } from 'vitest';
import { FAIL_REASONS, callUrl, distanceKm, distanceParts, navigateAppUrl, navigateUrl, smsUrl, payLabel } from '../src/rider-stop';

describe('rider stop helpers (M12.3)', () => {
  it('navigate starts turn-by-turn to the pin for a two-wheeler: in the Google Maps app, or by web link without it', () => {
    expect(navigateAppUrl(11.2345, 78.9)).toBe('google.navigation:q=11.2345,78.9&mode=l');
    expect(navigateUrl(11.2345, 78.9)).toBe('https://www.google.com/maps/dir/?api=1&destination=11.2345,78.9&travelmode=two-wheeler&dir_action=navigate');
  });
  it('no pin (null, NaN) means no navigate link', () => {
    expect(navigateUrl(null, 78.9)).toBeNull();
    expect(navigateUrl(11.2, null)).toBeNull();
    expect(navigateUrl(Number.NaN, 78.9)).toBeNull();
    expect(navigateAppUrl(null, 78.9)).toBeNull();
  });
  it('distance in a straight line, in metres when near', () => {
    const shop = { lat: 11.1981, lng: 78.8586 };
    expect(distanceKm(shop, shop)).toBe(0);
    expect(distanceKm({ lat: 11, lng: 78 }, { lat: 12, lng: 78 })).toBeCloseTo(111.2, 0);
    expect(distanceParts(0)).toEqual({ unit: 'm', n: '10' });
    expect(distanceParts(0.234)).toEqual({ unit: 'm', n: '230' });
    expect(distanceParts(0.996)).toEqual({ unit: 'km', n: '1' });
    expect(distanceParts(2.34)).toEqual({ unit: 'km', n: '2.3' });
  });
  it('call and message links keep only the number', () => {
    expect(callUrl('+91 98765-00000')).toBe('tel:+919876500000');
    expect(smsUrl('+919876500000', 'Hi & bye')).toBe('sms:+919876500000?body=Hi%20%26%20bye');
    expect(callUrl(null)).toBeNull();
    expect(smsUrl('', 'x')).toBeNull();
  });
  it('the three reasons from the design, in order', () => {
    expect(FAIL_REASONS).toEqual(['not_home', 'refused', 'wrong_address']);
  });
  it('how the customer pays: UPI, cash, or a mix already paid', () => {
    expect(payLabel('upi')).toBe('upi');
    expect(payLabel('cash')).toBe('cash');
    expect(payLabel(null)).toBe('cash');
    expect(payLabel('anything')).toBe('cash');
  });
});
