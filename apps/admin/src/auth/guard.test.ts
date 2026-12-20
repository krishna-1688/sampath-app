import { describe, expect, it } from 'vitest';
import { adminGate, menuFor, canOpen, type AdminSession } from './guard';

const s = (role: AdminSession['role'], extra: Partial<AdminSession> = {}): AdminSession => ({ role, blocked: false, ...extra });

describe('menuFor', () => {
  it('picker sees only Picking', () => expect(menuFor('picker')).toEqual(['picking']));
  it('billing sees board, phone orders, lists and picking', () =>
    expect(menuFor('billing')).toEqual(['board', 'phoneOrder', 'lists', 'picking']));
  it('owner sees all 12 items', () => expect(menuFor('owner')).toHaveLength(12));
});

describe('canOpen (direct URL to a hidden route)', () => {
  it('picker cannot open products or reports', () => {
    expect(canOpen('picker', 'products')).toBe(false);
    expect(canOpen('picker', 'reports')).toBe(false);
    expect(canOpen('picker', 'picking')).toBe(true);
  });
  it('billing cannot open zones; owner can', () => {
    expect(canOpen('billing', 'zones')).toBe(false);
    expect(canOpen('owner', 'zones')).toBe(true);
  });
});

describe('adminGate', () => {
  it('no session -> login', () => expect(adminGate(null)).toEqual({ kind: 'login' }));
  it('customer or rider token -> not allowed page', () => {
    expect(adminGate(s('customer'))).toEqual({ kind: 'denied' });
    expect(adminGate(s('rider'))).toEqual({ kind: 'denied' });
  });
  it('blocked staff -> blocked page', () => expect(adminGate(s('owner', { blocked: true }))).toEqual({ kind: 'blocked' }));
  it('staff -> allowed with the first menu item as home', () => {
    expect(adminGate(s('picker'))).toEqual({ kind: 'allow', role: 'picker', home: 'picking' });
    expect(adminGate(s('owner'))).toEqual({ kind: 'allow', role: 'owner', home: 'board' });
  });
});
