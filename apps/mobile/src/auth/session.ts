import { useSyncExternalStore } from 'react';
import type { SessionInfo } from './guard';

// In-memory view of the signed-in user. M3.1 (access-token hook) supplies the role claim and
// the Supabase client restores the session on launch; until then nothing sets this.
let current: SessionInfo | null = null;
const listeners = new Set<() => void>();

export const getSession = () => current;
export function setSession(s: SessionInfo | null) {
  current = s;
  listeners.forEach((l) => l());
}
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb));
export const useSession = () => useSyncExternalStore(subscribe, getSession, getSession);
