import { useSyncExternalStore } from 'react';
import type { authApi } from '@sampath/api';
import type { AdminSession } from './guard';

// Same seam as the mobile app: the Supabase client and the role claim (M3.1 hook) plug in here later.
export type AuthService = ReturnType<typeof authApi>;
let service: AuthService | null = null;
export const setAuthService = (s: AuthService | null) => void (service = s);
export function getAuthService(): AuthService {
  if (!service) throw new Error('auth service not configured');
  return service;
}

let current: AdminSession | null = null;
const listeners = new Set<() => void>();
export const getSession = () => current;
export function setSession(s: AdminSession | null) {
  current = s;
  listeners.forEach((l) => l());
}
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb));
export const useSession = () => useSyncExternalStore(subscribe, getSession, getSession);
