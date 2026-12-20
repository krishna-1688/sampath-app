import { actionNeedsLogin, canEnterGroup, landingRoute, loginTarget, type SessionInfo } from '../src/auth/guard';

const s = (role: SessionInfo['role'], extra: Partial<SessionInfo> = {}): SessionInfo => ({ role, blocked: false, expired: false, ...extra });

describe('landingRoute', () => {
  it('first launch goes to the language screen', () => {
    expect(landingRoute({ langChosen: false, session: null })).toBe('/(auth)/language');
  });
  it('after the language screen a signed-out visitor browses (no phone asked)', () => {
    expect(landingRoute({ langChosen: true, session: null })).toBe('/');
  });
  it('customer goes to customer home, rider to the rider group', () => {
    expect(landingRoute({ langChosen: true, session: s('customer') })).toBe('/');
    expect(landingRoute({ langChosen: true, session: s('rider') })).toBe('/(rider)');
  });
  it.each(['picker', 'billing', 'owner'] as const)('%s on the phone app is told to use the tablet', (role) => {
    expect(landingRoute({ langChosen: true, session: s(role) })).toBe('/use-tablet');
  });
  it('a blocked user sees the blocked message, whatever the role', () => {
    expect(landingRoute({ langChosen: true, session: s('customer', { blocked: true }) })).toBe('/blocked');
    expect(landingRoute({ langChosen: true, session: s('rider', { blocked: true }) })).toBe('/blocked');
  });
  it('an expired session falls back to signed-out browsing, not a login wall', () => {
    expect(landingRoute({ langChosen: true, session: s('customer', { expired: true }) })).toBe('/');
    expect(landingRoute({ langChosen: true, session: s('rider', { expired: true }) })).toBe('/');
  });
});

describe('actionNeedsLogin', () => {
  it.each(['placeOrder', 'sendList', 'askShop', 'notifyMe', 'orders', 'account'] as const)('%s needs login when signed out', (a) => {
    expect(actionNeedsLogin(a, null)).toBe(true);
  });
  it.each(['browse', 'search', 'addToCart'] as const)('%s never needs login', (a) => {
    expect(actionNeedsLogin(a, null)).toBe(false);
  });
  it('nothing needs login when signed in with a live session', () => {
    expect(actionNeedsLogin('placeOrder', s('customer'))).toBe(false);
  });
  it('an expired session counts as signed out for actions', () => {
    expect(actionNeedsLogin('orders', s('customer', { expired: true }))).toBe(true);
  });
});

describe('loginTarget', () => {
  it('opens the phone screen and remembers where to come back to', () => {
    expect(loginTarget('/cart')).toEqual({ pathname: '/(auth)/phone', params: { returnTo: '/cart' } });
  });
  it('only allows in-app paths as return targets', () => {
    expect(loginTarget('https://evil.example')).toEqual({ pathname: '/(auth)/phone', params: { returnTo: '/' } });
    expect(loginTarget('//evil.example')).toEqual({ pathname: '/(auth)/phone', params: { returnTo: '/' } });
  });
});

describe('canEnterGroup', () => {
  it('customer area is open to signed-out visitors and customers', () => {
    expect(canEnterGroup('customer', null)).toBe(true);
    expect(canEnterGroup('customer', s('customer'))).toBe(true);
  });
  it('rider area is for live, unblocked riders only', () => {
    expect(canEnterGroup('rider', s('rider'))).toBe(true);
    expect(canEnterGroup('rider', s('customer'))).toBe(false);
    expect(canEnterGroup('rider', null)).toBe(false);
    expect(canEnterGroup('rider', s('rider', { expired: true }))).toBe(false);
    expect(canEnterGroup('rider', s('rider', { blocked: true }))).toBe(false);
  });
  it('a rider cannot wander into the customer area', () => {
    expect(canEnterGroup('customer', s('rider'))).toBe(false);
  });
});
