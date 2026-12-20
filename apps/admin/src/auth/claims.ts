import { ROLES, type Role } from '@sampath/shared';
import type { AdminSession } from './guard';

/** Role and blocked from a Supabase access token. Expired, unreadable or missing means no session (back to the login screen). */
export function adminSessionFromToken(token: string | null | undefined, nowMs: number = Date.now()): AdminSession | null {
  const part = token?.split('.')[1];
  if (!part) return null;
  let p: { user_role?: string; blocked?: boolean; exp?: number };
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    p = JSON.parse(globalThis.atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=')));
  } catch {
    return null;
  }
  if (typeof p !== 'object' || p === null) return null;
  if (typeof p.exp === 'number' && p.exp * 1000 <= nowMs) return null;
  const role: Role = (ROLES as readonly string[]).includes(p.user_role ?? '') ? (p.user_role as Role) : 'customer';
  return { role, blocked: p.blocked === true };
}
