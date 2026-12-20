import { describe, expect, it } from 'vitest';
import { RESEND_SECONDS, canResend, isValidOtp, normalisePhone, resendIn, formatPhone } from '../src/phone';

describe('normalisePhone', () => {
  it.each(['98421 56730', '+91 9842156730', '09842156730', '9842156730', '+91-98421-56730', '91 9842156730'])(
    'accepts %s',
    (raw) => expect(normalisePhone(raw)).toBe('+919842156730'),
  );
  it.each(['984215673', '98421567301', '', '   ', 'abcdefghij', '98421x6730', '+1 9842156730', '+91 98421567301'])(
    'rejects %s',
    (raw) => expect(normalisePhone(raw)).toBeNull(),
  );
  it.each(['0123456789', '1234567890', '5987654321', '4842156730'])('rejects numbers starting 0–5: %s', (raw) =>
    expect(normalisePhone(raw)).toBeNull(),
  );
  it.each(['6000000000', '7000000000', '8000000000', '9000000000'])('accepts a number starting 6–9: %s', (raw) =>
    expect(normalisePhone(raw)).toBe(`+91${raw}`),
  );
});

describe('formatPhone', () => {
  it('shows +91 98421 56730', () => expect(formatPhone('+919842156730')).toBe('+91 98421 56730'));
});

describe('isValidOtp', () => {
  it('needs exactly 6 digits', () => {
    expect(isValidOtp('123456')).toBe(true);
    expect(isValidOtp('12345')).toBe(false);
    expect(isValidOtp('1234567')).toBe(false);
    expect(isValidOtp('12345a')).toBe(false);
    expect(isValidOtp('123 456')).toBe(false);
    expect(isValidOtp('')).toBe(false);
  });
});

describe('resend timer', () => {
  it('is one named constant', () => expect(RESEND_SECONDS).toBeGreaterThan(0));
  it('is not allowed before RESEND_SECONDS and allowed from it', () => {
    const sent = 1_000_000;
    expect(canResend(sent, sent + (RESEND_SECONDS - 1) * 1000)).toBe(false);
    expect(canResend(sent, sent + RESEND_SECONDS * 1000)).toBe(true);
  });
  it('counts down whole seconds and never goes below 0', () => {
    const sent = 5_000;
    expect(resendIn(sent, sent)).toBe(RESEND_SECONDS);
    expect(resendIn(sent, sent + 1500)).toBe(RESEND_SECONDS - 1);
    expect(resendIn(sent, sent + 10_000_000)).toBe(0);
  });
  it('a clock that went backwards does not give more than RESEND_SECONDS', () => {
    expect(resendIn(5_000, 1_000)).toBe(RESEND_SECONDS);
  });
});

import { normaliseName } from '../src/phone';
describe('normaliseName', () => {
  it('trims and collapses spaces', () => expect(normaliseName('  Lakshmi   Devi ')).toBe('Lakshmi Devi'));
  it('rejects 1 character and empty', () => {
    expect(normaliseName('A')).toBeNull();
    expect(normaliseName('   ')).toBeNull();
  });
  it('accepts exactly 2 and exactly 40, rejects 41', () => {
    expect(normaliseName('Aa')).toBe('Aa');
    expect(normaliseName('a'.repeat(40))).toBe('a'.repeat(40));
    expect(normaliseName('a'.repeat(41))).toBeNull();
  });
  it('accepts Tamil names', () => expect(normaliseName('லட்சுமி')).toBe('லட்சுமி'));
});
