export type PermissionState = 'granted' | 'denied' | 'undetermined';
export interface PushDeps {
  permission(): Promise<PermissionState>;
  request(): Promise<PermissionState>;
  /** The phone's Expo push token, or null when the phone cannot get one. */
  getToken(): Promise<string | null>;
  register(token: string): Promise<void>;
  unregister(token: string): Promise<void>;
  /** The token this phone last registered (kept on the phone, so sign out knows what to remove). */
  load(): Promise<string | null>;
  save(token: string | null): Promise<void>;
}
export type PushResult = { status: 'registered'; token: string } | { status: 'denied' } | { status: 'no_token' } | { status: 'error' };

/** After login: ask permission once, get the token and tell the server. Never throws, so login cannot break because of push. */
export async function registerForPush(d: PushDeps): Promise<PushResult> {
  try {
    let p = await d.permission();
    if (p === 'undetermined') p = await d.request();
    if (p !== 'granted') return { status: 'denied' };
    const token = await d.getToken();
    if (!token) return { status: 'no_token' };
    await d.register(token);
    await d.save(token);
    return { status: 'registered', token };
  } catch {
    return { status: 'error' };
  }
}

/** On sign out: remove this phone's token from the server, then forget it. */
export async function unregisterPush(d: PushDeps): Promise<void> {
  try {
    const t = await d.load();
    if (!t) return;
    await d.unregister(t);
    await d.save(null);
  } catch { /* the server drops a dead token the first time Expo reports it */ }
}

/** Wraps an auth service so the token goes away while the session still exists, then signs out. */
export function withPushSignOut<A extends { signOut(): Promise<unknown> }>(auth: A, d: PushDeps): A {
  return { ...auth, signOut: async () => { await unregisterPush(d); return auth.signOut(); } };
}
