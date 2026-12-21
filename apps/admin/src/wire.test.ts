// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { adminSessionFromToken } from './auth/claims';
import { wireAdmin } from './wire';
import { getSession } from './auth/session';
import { getBoardService, getBoardSubscribe } from './boardService';

const jwt = (p: Record<string, unknown>) => `h.${btoa(JSON.stringify(p)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.s`;
const NOW = 1_800_000_000_000;

describe('adminSessionFromToken', () => {
  it('reads role and blocked', () => {
    expect(adminSessionFromToken(jwt({ user_role: 'owner', blocked: false, exp: NOW / 1000 + 60 }), NOW)).toEqual({ role: 'owner', blocked: false });
    expect(adminSessionFromToken(jwt({ user_role: 'billing', blocked: true, exp: NOW / 1000 + 60 }), NOW)).toEqual({ role: 'billing', blocked: true });
  });
  it('an expired, unreadable or missing token is no session; an unknown role is a customer (denied by the gate)', () => {
    expect(adminSessionFromToken(jwt({ user_role: 'owner', exp: NOW / 1000 - 1 }), NOW)).toBeNull();
    expect(adminSessionFromToken('nope', NOW)).toBeNull();
    expect(adminSessionFromToken(null, NOW)).toBeNull();
    expect(adminSessionFromToken(jwt({ user_role: 'root', exp: NOW / 1000 + 60 }), NOW)).toEqual({ role: 'customer', blocked: false });
  });
});

describe('wireAdmin', () => {
  it('connects the services, restores the session and follows sign-in and sign-out', async () => {
    let listener: (e: string, s: { access_token: string } | null) => void = () => {};
    const exp = Date.now() / 1000 + 600;
    const client = {
      rpc: vi.fn().mockResolvedValue({ data: { orders: [], slots: [], lists_waiting: { count: 0, oldest_at: null } }, error: null }),
      auth: {
        signInWithOtp: vi.fn(), verifyOtp: vi.fn(), signOut: vi.fn(),
        getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: jwt({ user_role: 'owner', blocked: false, exp }) } } }),
        onAuthStateChange: vi.fn((cb) => { listener = cb; }),
      },
      channel: vi.fn(() => { const ch = { on: vi.fn(() => ch), subscribe: vi.fn(() => ch) }; return ch; }),
      removeChannel: vi.fn(),
    };
    await wireAdmin(client as never);
    expect(getSession()).toEqual({ role: 'owner', blocked: false });
    expect(getBoardService()).not.toBeNull();
    expect(getBoardSubscribe()).not.toBeNull();
    listener('SIGNED_OUT', null);
    expect(getSession()).toBeNull();
    listener('SIGNED_IN', { access_token: jwt({ user_role: 'picker', exp }) });
    expect(getSession()).toEqual({ role: 'picker', blocked: false });
    const off = getBoardSubscribe()!(() => {});
    off();
    expect(client.removeChannel).toHaveBeenCalled();
  });
  it('the live feed listens to orders and order lines, so a customer answer reaches the picker', async () => {
    const seen: string[] = [];
    const client = {
      rpc: vi.fn(), auth: { signInWithOtp: vi.fn(), verifyOtp: vi.fn(), signOut: vi.fn(), getSession: vi.fn().mockResolvedValue({ data: { session: null } }), onAuthStateChange: vi.fn() },
      channel: vi.fn(() => { const ch = { on: vi.fn((_e: string, f: { table: string }) => (seen.push(f.table), ch)), subscribe: vi.fn(() => ch) }; return ch; }),
      removeChannel: vi.fn(),
    };
    await wireAdmin(client as never);
    getBoardSubscribe()!(() => {});
    expect(seen.sort()).toEqual(['order_items', 'orders']);
  });
});
