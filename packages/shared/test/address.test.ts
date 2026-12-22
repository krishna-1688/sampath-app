import { describe, it, expect } from 'vitest';
import { validateAddress, LANDMARK_MIN, LANDMARK_MAX, ADDRESS_LABELS, landmarkLine } from '../src/schemas/address';

const ok = { label: 'home', village: 'Melur', landmark: 'near the temple', phone: '+919876543210' };

describe('validateAddress (M6.3)', () => {
  it('accepts a good address and normalises the second phone', () => {
    const r = validateAddress({ ...ok, altPhone: '98765 00000' }, '+919876543210');
    expect(r).toEqual({ ok: true, value: { label: 'home', village: 'Melur', house: '', landmark: 'near the temple', altPhone: '+919876500000' } });
  });
  it('landmark is required, 5 to 120 characters, after trimming', () => {
    expect(LANDMARK_MIN).toBe(5);
    expect(LANDMARK_MAX).toBe(120);
    const bad = (landmark: string) => validateAddress({ ...ok, landmark }, ok.phone);
    expect(bad('')).toMatchObject({ ok: false, errors: { landmark: 'required' } });
    expect(bad('  abcd ')).toMatchObject({ ok: false, errors: { landmark: 'too_short' } });
    expect(bad('a'.repeat(121))).toMatchObject({ ok: false, errors: { landmark: 'too_long' } });
    expect(bad('abcde').ok).toBe(true);
    expect(bad('a'.repeat(120)).ok).toBe(true);
  });
  it('label must be one of home, parents, other', () => {
    expect(ADDRESS_LABELS).toEqual(['home', 'parents', 'other']);
    expect(validateAddress({ ...ok, label: '' }, ok.phone)).toMatchObject({ ok: false, errors: { label: 'required' } });
    expect(validateAddress({ ...ok, label: 'office' }, ok.phone)).toMatchObject({ ok: false, errors: { label: 'required' } });
  });
  it('village is required', () => {
    expect(validateAddress({ ...ok, village: ' ' }, ok.phone)).toMatchObject({ ok: false, errors: { village: 'required' } });
  });
  it('second phone is optional, must be valid, and may not equal the main number', () => {
    expect(validateAddress({ ...ok, altPhone: '' }, ok.phone).ok).toBe(true);
    expect(validateAddress({ ...ok, altPhone: '12345' }, ok.phone)).toMatchObject({ ok: false, errors: { altPhone: 'invalid' } });
    expect(validateAddress({ ...ok, altPhone: '9876543210' }, '+919876543210')).toMatchObject({ ok: false, errors: { altPhone: 'same_as_main' } });
  });
});

// Found on the live test, 22 Dec 2026: the house name was typed and then thrown away.
describe('landmarkLine: what the rider reads', () => {
  const form = { label: 'home', village: 'Siruvachur', landmark: 'near the temple' };
  const value = (house: string) => { const r = validateAddress({ ...form, house }, '+919876543210'); if (!r.ok) throw new Error('not ok'); return r.value; };
  it('puts the house or street in front of the landmark', () => {
    expect(landmarkLine(value(' 12 Perumal Kovil Street '))).toBe('12 Perumal Kovil Street, near the temple');
    expect(landmarkLine(value(''))).toBe('near the temple');
  });
  it('the two together must fit the server limit', () => {
    const r = validateAddress({ ...form, house: 'x'.repeat(LANDMARK_MAX - 10) }, '+919876543210');
    expect(r).toEqual({ ok: false, errors: { landmark: 'too_long' } });
  });
});
