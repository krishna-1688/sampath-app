jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockDeps = {
  permission: jest.fn(async () => 'granted'), request: jest.fn(async () => 'granted'), getToken: jest.fn(async () => 'ExpoPushToken[w]'),
  register: jest.fn(async () => undefined), unregister: jest.fn(async () => undefined), load: jest.fn(async () => 'ExpoPushToken[w]'), save: jest.fn(async () => undefined),
};
jest.mock('../src/lib/pushAdapter', () => ({ makePushDeps: () => mockDeps }));

import { wireServices } from '../src/wireServices';
import { getAuthService } from '../src/authService';

const jwt = (p: Record<string, unknown>) => `h.${Buffer.from(JSON.stringify(p)).toString('base64url')}.s`;
const tok = jwt({ user_role: 'customer', blocked: false, exp: Date.now() / 1000 + 600 });

function fakeClient(withSession: boolean) {
  let listener: ((event: string, s: { access_token: string } | null) => void) | null = null;
  const order: string[] = [];
  mockDeps.unregister.mockImplementation(async () => { order.push('unregister'); });
  const client = {
    rpc: jest.fn().mockResolvedValue({ data: [], error: null }),
    auth: {
      signInWithOtp: jest.fn(), verifyOtp: jest.fn(), updateUser: jest.fn(),
      signOut: jest.fn(async () => { order.push('signOut'); return { error: null }; }),
      getSession: jest.fn().mockResolvedValue({ data: { session: withSession ? { access_token: tok } : null } }),
      onAuthStateChange: jest.fn((cb) => { listener = cb; return { data: { subscription: { unsubscribe: jest.fn() } } }; }),
    },
    channel: jest.fn(() => { const ch: { on: jest.Mock; subscribe: jest.Mock } = { on: jest.fn(() => ch), subscribe: jest.fn(() => ch) }; return ch; }),
    removeChannel: jest.fn(),
  };
  return { client, order, emit: (e: string, s: { access_token: string } | null) => listener?.(e, s) };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('wireServices push (M13.1)', () => {
  beforeEach(() => jest.clearAllMocks());
  it('registers the phone when a session is already there at launch', async () => {
    await wireServices(fakeClient(true).client as never);
    await settle();
    expect(mockDeps.register).toHaveBeenCalledWith('ExpoPushToken[w]');
  });
  it('registers on a new sign-in, not on sign-out or when there is no session', async () => {
    const f = fakeClient(false);
    await wireServices(f.client as never);
    await settle();
    expect(mockDeps.register).not.toHaveBeenCalled();
    f.emit('SIGNED_OUT', null); await settle();
    expect(mockDeps.register).not.toHaveBeenCalled();
    f.emit('SIGNED_IN', { access_token: tok }); await settle();
    expect(mockDeps.register).toHaveBeenCalledTimes(1);
  });
  it('a token refresh does not register again', async () => {
    const f = fakeClient(false);
    await wireServices(f.client as never);
    f.emit('TOKEN_REFRESHED', { access_token: tok }); await settle();
    expect(mockDeps.register).not.toHaveBeenCalled();
  });
  it('sign out removes the token first, then ends the session', async () => {
    const f = fakeClient(true);
    await wireServices(f.client as never);
    await getAuthService().signOut();
    expect(f.order).toEqual(['unregister', 'signOut']);
  });
});
