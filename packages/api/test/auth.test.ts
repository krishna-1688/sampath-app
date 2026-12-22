import { describe, expect, it, vi } from 'vitest';
import { authApi, AuthError, type AuthLike } from '../src/auth';

const fake = (over: Partial<AuthLike['auth']> = {}): AuthLike => ({
  auth: {
    signInWithOtp: vi.fn().mockResolvedValue({ error: null }),
    verifyOtp: vi.fn().mockResolvedValue({ data: { session: { access_token: 't' } }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...over,
  },
});

describe('authApi', () => {
  it('sends the code to the normalised number', async () => {
    const c = fake();
    await authApi(c).sendCode('98421 56730');
    expect(c.auth.signInWithOtp).toHaveBeenCalledWith({ phone: '+919842156730' });
  });
  it('refuses a bad phone without calling the network', async () => {
    const c = fake();
    await expect(authApi(c).sendCode('12345')).rejects.toMatchObject({ code: 'invalid_phone' });
    expect(c.auth.signInWithOtp).not.toHaveBeenCalled();
  });
  it('verifies a 6-digit code and returns the session', async () => {
    const c = fake();
    const s = await authApi(c).verifyCode('9842156730', '123456');
    expect(c.auth.verifyOtp).toHaveBeenCalledWith({ phone: '+919842156730', token: '123456', type: 'sms' });
    expect(s).toEqual({ access_token: 't' });
  });
  it('refuses a malformed code without calling the network', async () => {
    const c = fake();
    await expect(authApi(c).verifyCode('9842156730', '12')).rejects.toMatchObject({ code: 'invalid_code' });
    expect(c.auth.verifyOtp).not.toHaveBeenCalled();
  });
  it('turns a server error into an AuthError', async () => {
    const c = fake({ verifyOtp: vi.fn().mockResolvedValue({ data: { session: null }, error: { message: 'Token has expired' } }) });
    await expect(authApi(c).verifyCode('9842156730', '123456')).rejects.toBeInstanceOf(AuthError);
  });
  it('fails if the server accepts the code but returns no session', async () => {
    const c = fake({ verifyOtp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }) });
    await expect(authApi(c).verifyCode('9842156730', '123456')).rejects.toMatchObject({ code: 'no_session' });
  });
  it('signs out', async () => {
    const c = fake();
    await authApi(c).signOut();
    expect(c.auth.signOut).toHaveBeenCalled();
  });
  // The library's own default ends every session of the account: signing out on one phone logged out the tablet too.
  it('signs out this device only', async () => {
    const c = fake();
    await authApi(c).signOut();
    expect(c.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
