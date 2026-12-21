import { registerForPush, unregisterPush, withPushSignOut, type PushDeps } from '../src/lib/push';

const mk = (over: Partial<PushDeps> = {}): PushDeps & { saved: { v: string | null } } => {
  const saved = { v: null as string | null };
  return {
    saved,
    permission: jest.fn(async () => 'granted' as const),
    request: jest.fn(async () => 'granted' as const),
    getToken: jest.fn(async () => 'ExpoPushToken[abc]'),
    register: jest.fn(async () => undefined),
    unregister: jest.fn(async () => undefined),
    load: jest.fn(async () => saved.v),
    save: jest.fn(async (t: string | null) => { saved.v = t; }),
    ...over,
  };
};

describe('registerForPush (M13.1)', () => {
  it('registers the phone\'s token once permission is granted, and remembers it', async () => {
    const d = mk();
    expect(await registerForPush(d)).toEqual({ status: 'registered', token: 'ExpoPushToken[abc]' });
    expect(d.register).toHaveBeenCalledWith('ExpoPushToken[abc]');
    expect(d.saved.v).toBe('ExpoPushToken[abc]');
  });
  it('asks for permission when it was not decided; stops quietly when refused', async () => {
    const d = mk({ permission: jest.fn(async () => 'undetermined' as const), request: jest.fn(async () => 'denied' as const) });
    expect(await registerForPush(d)).toEqual({ status: 'denied' });
    expect(d.request).toHaveBeenCalled();
    expect(d.register).not.toHaveBeenCalled();
  });
  it('does not ask again when it was already refused', async () => {
    const d = mk({ permission: jest.fn(async () => 'denied' as const) });
    expect(await registerForPush(d)).toEqual({ status: 'denied' });
    expect(d.request).not.toHaveBeenCalled();
  });
  it('a phone with no token (no Google services, emulator) is not an error', async () => {
    const d = mk({ getToken: jest.fn(async () => null) });
    expect(await registerForPush(d)).toEqual({ status: 'no_token' });
  });
  it('a failing server call is reported, never thrown (login must not break)', async () => {
    const d = mk({ register: jest.fn(async () => { throw new Error('net'); }) });
    expect(await registerForPush(d)).toEqual({ status: 'error' });
  });
  it('registering again with the same token is harmless (the server keeps one row)', async () => {
    const d = mk();
    await registerForPush(d); await registerForPush(d);
    expect(d.register).toHaveBeenCalledTimes(2);
  });
});

describe('unregisterPush and withPushSignOut', () => {
  it('removes the remembered token and forgets it', async () => {
    const d = mk(); d.saved.v = 'ExpoPushToken[abc]';
    await unregisterPush(d);
    expect(d.unregister).toHaveBeenCalledWith('ExpoPushToken[abc]');
    expect(d.saved.v).toBeNull();
  });
  it('does nothing when no token is remembered; a failure is swallowed', async () => {
    const d = mk();
    await unregisterPush(d);
    expect(d.unregister).not.toHaveBeenCalled();
    const bad = mk({ unregister: jest.fn(async () => { throw new Error('x'); }) }); bad.saved.v = 't';
    await expect(unregisterPush(bad)).resolves.toBeUndefined();
  });
  it('sign out removes the token BEFORE the session ends, and still signs out if that fails', async () => {
    const order: string[] = [];
    const d = mk({ unregister: jest.fn(async () => { order.push('unregister'); throw new Error('x'); }) }); d.saved.v = 't';
    const auth = withPushSignOut({ signOut: async () => { order.push('signOut'); }, other: 1 }, d);
    await auth.signOut();
    expect(order).toEqual(['unregister', 'signOut']);
    expect(auth.other).toBe(1);
  });
});
