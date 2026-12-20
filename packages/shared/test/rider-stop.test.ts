import { describe, expect, it } from 'vitest';
import { FAIL_REASONS, callUrl, navigateUrl, smsUrl, payLabel } from '../src/rider-stop';

describe('rider stop helpers (M12.3)', () => {
  it('navigate opens Google Maps directions at the pin', () => {
    expect(navigateUrl(11.2345, 78.9)).toBe('https://www.google.com/maps/dir/?api=1&destination=11.2345,78.9&travelmode=driving');
  });
  it('no pin (null, NaN) means no navigate link', () => {
    expect(navigateUrl(null, 78.9)).toBeNull();
    expect(navigateUrl(11.2, null)).toBeNull();
    expect(navigateUrl(Number.NaN, 78.9)).toBeNull();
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
