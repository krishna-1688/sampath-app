import type { Role } from '@sampath/shared';

export interface SessionInfo {
  role: Role;
  blocked: boolean;
  expired: boolean;
  /** Signed-in number in +91 form, set by the Supabase session wiring (M3.5). */
  phone?: string;
}

/** Actions that need a phone number (D-008). Browsing, search and filling a cart do not. */
export type GuardedAction = 'placeOrder' | 'sendList' | 'askShop' | 'notifyMe' | 'orders' | 'account';
export type OpenAction = 'browse' | 'search' | 'addToCart';

const LOGIN_ACTIONS: ReadonlySet<string> = new Set<GuardedAction>([
  'placeOrder', 'sendList', 'askShop', 'notifyMe', 'orders', 'account',
]);

/** A session that has expired is treated as no session: browsing continues, no login wall. */
const live = (s: SessionInfo | null): SessionInfo | null => (s && !s.expired ? s : null);

export function actionNeedsLogin(action: GuardedAction | OpenAction, session: SessionInfo | null): boolean {
  return LOGIN_ACTIONS.has(action) && live(session) === null;
}

export function landingRoute(state: { langChosen: boolean; session: SessionInfo | null }): string {
  if (!state.langChosen) return '/(auth)/language';
  const s = live(state.session);
  if (!s) return '/';
  if (s.blocked) return '/blocked';
  if (s.role === 'customer') return '/';
  if (s.role === 'rider') return '/(rider)';
  return '/use-tablet';
}

/** Where to send someone who needs to log in; returnTo must be an in-app path. */
export function loginTarget(returnTo: string) {
  const safe = returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
  return { pathname: '/(auth)/phone', params: { returnTo: safe } };
}

export function canEnterGroup(group: 'customer' | 'rider', session: SessionInfo | null): boolean {
  const s = live(session);
  if (group === 'customer') return !s || (s.role === 'customer' && !s.blocked);
  return !!s && s.role === 'rider' && !s.blocked;
}
