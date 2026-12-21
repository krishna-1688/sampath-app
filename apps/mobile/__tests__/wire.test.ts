jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { wireServices } from '../src/wireServices';
import { getAddressService } from '../src/addressService';
import { getAccountService } from '../src/accountService';
import { getOrdersService, getOrdersRealtime } from '../src/ordersService';
import { getDiscoveryService } from '../src/discoveryService';
import { getAuthService } from '../src/authService';
import { getRiderService } from '../src/riderService';
import { getSession } from '../src/auth/session';

const jwt = (p: Record<string, unknown>) => `h.${Buffer.from(JSON.stringify(p)).toString('base64url')}.s`;

function fakeClient() {
  let listener: ((event: string, s: { access_token: string } | null) => void) | null = null;
  const channels: { unsub: jest.Mock; onChange?: () => void }[] = [];
  const client = {
    rpc: jest.fn().mockResolvedValue({ data: [], error: null }),
    auth: {
      signInWithOtp: jest.fn().mockResolvedValue({ error: null }),
      verifyOtp: jest.fn(), signOut: jest.fn().mockResolvedValue({ error: null }),
      getSession: jest.fn().mockResolvedValue({ data: { session: { access_token: jwt({ user_role: 'owner', blocked: false, phone: '919999900005', exp: Date.now() / 1000 + 600 }) } } }),
      onAuthStateChange: jest.fn((cb) => { listener = cb; return { data: { subscription: { unsubscribe: jest.fn() } } }; }),
      updateUser: jest.fn().mockResolvedValue({ error: null }),
    },
    channel: jest.fn(() => {
      const ch: { unsub: jest.Mock; onChange?: () => void; on: jest.Mock; subscribe: jest.Mock } = {
        unsub: jest.fn(), on: jest.fn((_e, _f, cb) => { ch.onChange = cb; return ch; }), subscribe: jest.fn(() => ch),
      };
      channels.push(ch);
      return ch;
    }),
    removeChannel: jest.fn((ch) => ch.unsub()),
  };
  return { client, emit: (e: string, s: { access_token: string } | null) => listener?.(e, s), channels };
}

describe('wireServices', () => {
  it('sets every service and restores the saved session role from the token', async () => {
    const f = fakeClient();
    await wireServices(f.client as never);
    expect(getDiscoveryService()).not.toBeNull();
    expect(getOrdersService()).not.toBeNull();
    expect(getAddressService()).not.toBeNull();
    expect(getAccountService()).not.toBeNull();
    expect(getRiderService()).not.toBeNull();
    expect(typeof getAuthService().sendCode).toBe('function');
    expect(getSession()).toMatchObject({ role: 'owner', phone: '+919999900005' });
  });
  it('a sign-in event updates the session, and sign-out clears it', async () => {
    const f = fakeClient();
    await wireServices(f.client as never);
    f.emit('SIGNED_IN', { access_token: jwt({ user_role: 'rider', phone: '919999900002', exp: Date.now() / 1000 + 600 }) });
    expect(getSession()).toMatchObject({ role: 'rider' });
    f.emit('SIGNED_OUT', null);
    expect(getSession()).toBeNull();
  });
  it('orders realtime reloads on change and unsubscribes cleanly', async () => {
    const f = fakeClient();
    await wireServices(f.client as never);
    const cb = jest.fn();
    const off = getOrdersRealtime()!(cb);
    f.channels[0]!.onChange?.();
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    expect(f.client.removeChannel).toHaveBeenCalled();
  });
});
