import type { authApi } from '@sampath/api';

export type AuthService = ReturnType<typeof authApi>;

let service: AuthService | null = null;

/** The Supabase client is wired in at M3.5; until then screens fail loudly rather than pretend. */
export function setAuthService(s: AuthService | null) {
  service = s;
}

export function getAuthService(): AuthService {
  if (!service) throw new Error('auth service not configured (M3.5)');
  return service;
}
