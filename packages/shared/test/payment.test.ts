import { describe, expect, it } from 'vitest';
import { validatePayment, upiLink } from '../src/payment';

describe('validatePayment (M12.4)', () => {
  it('UPI and cash that add up to the bill are fine', () => {
    expect(validatePayment(752, 752, 0, '')).toEqual({ ok: true, short: 0 });
    expect(validatePayment(752, 500, 252, '')).toEqual({ ok: true, short: 0 });
  });
  it('adds in paise, so 0.1 + 0.2 style sums are exact', () => {
    expect(validatePayment(0.3, 0.1, 0.2, '')).toEqual({ ok: true, short: 0 });
  });
  it('paying more than the bill is refused', () => {
    expect(validatePayment(752, 700, 100, '')).toEqual({ ok: false, error: 'overpaid' });
  });
  it('paying less needs a reason, and then reports how much is short', () => {
    expect(validatePayment(752, 700, 0, '')).toEqual({ ok: false, error: 'reason_required' });
    expect(validatePayment(752, 700, 0, '   ')).toEqual({ ok: false, error: 'reason_required' });
    expect(validatePayment(752, 700, 0, 'Customer short of change')).toEqual({ ok: true, short: 52 });
  });
  it('negative, missing or more than two decimals is a bad amount; nothing paid is refused', () => {
    expect(validatePayment(752, -1, 752, '')).toEqual({ ok: false, error: 'bad_amount' });
    expect(validatePayment(752, Number.NaN, 0, '')).toEqual({ ok: false, error: 'bad_amount' });
    expect(validatePayment(752, 10.123, 0, 'x')).toEqual({ ok: false, error: 'bad_amount' });
    expect(validatePayment(752, 0, 0, 'no money')).toEqual({ ok: false, error: 'nothing_paid' });
  });
});

describe('upiLink', () => {
  it('builds a UPI pay link from the shop VPA, name, amount and order', () => {
    expect(upiLink({ vpa: 'shop@bank', name: 'Sampath Super Market', amount: 752, orderId: 1042 }))
      .toBe('upi://pay?pa=shop%40bank&pn=Sampath%20Super%20Market&am=752.00&tn=Order%201042&cu=INR');
  });
  it('without a VPA there is no link (OQ-08)', () => {
    expect(upiLink({ vpa: null, name: 'x', amount: 1, orderId: 1 })).toBeNull();
    expect(upiLink({ vpa: '  ', name: 'x', amount: 1, orderId: 1 })).toBeNull();
  });
});
