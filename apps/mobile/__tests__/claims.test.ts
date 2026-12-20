import { sessionFromAccessToken } from '../src/auth/claims';

const jwt = (payload: Record<string, unknown>) => `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;
const NOW = 1_800_000_000_000; // ms

describe('sessionFromAccessToken', () => {
  it('reads role, blocked and phone from the token (phone gets its +)', () => {
    const s = sessionFromAccessToken(jwt({ user_role: 'rider', blocked: false, phone: '919999900002', exp: NOW / 1000 + 3600 }), NOW);
    expect(s).toEqual({ role: 'rider', blocked: false, expired: false, phone: '+919999900002' });
  });
  it('a blocked user is blocked', () => {
    expect(sessionFromAccessToken(jwt({ user_role: 'customer', blocked: true, exp: NOW / 1000 + 10 }), NOW)!.blocked).toBe(true);
  });
  it('an expired token is marked expired (the guard then treats it as no session)', () => {
    expect(sessionFromAccessToken(jwt({ user_role: 'customer', exp: NOW / 1000 - 1 }), NOW)!.expired).toBe(true);
  });
  it('a missing or unknown role falls back to customer, never to staff', () => {
    expect(sessionFromAccessToken(jwt({ exp: NOW / 1000 + 10 }), NOW)!.role).toBe('customer');
    expect(sessionFromAccessToken(jwt({ user_role: 'superuser', exp: NOW / 1000 + 10 }), NOW)!.role).toBe('customer');
  });
  it('garbage gives no session', () => {
    expect(sessionFromAccessToken('nope', NOW)).toBeNull();
    expect(sessionFromAccessToken('a.!!!.c', NOW)).toBeNull();
    expect(sessionFromAccessToken(null, NOW)).toBeNull();
  });
});
