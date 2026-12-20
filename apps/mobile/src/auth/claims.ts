import { ROLES, type Role } from '@sampath/shared';
import type { SessionInfo } from './guard';

/** Reads role, blocked, expiry and phone from a Supabase access token. A token we cannot read is no session. */
export function sessionFromAccessToken(token: string | null | undefined, nowMs: number = Date.now()): SessionInfo | null {
  if (!token) return null;
  const part = token.split('.')[1];
  if (!part) return null;
  let p: { user_role?: string; blocked?: boolean; exp?: number; phone?: string };
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    p = JSON.parse(globalThis.atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=')));
  } catch {
    return null;
  }
  if (typeof p !== 'object' || p === null) return null;
  const role: Role = (ROLES as readonly string[]).includes(p.user_role ?? '') ? (p.user_role as Role) : 'customer';
  const phone = p.phone ? (p.phone.startsWith('+') ? p.phone : `+${p.phone}`) : undefined;
  return { role, blocked: p.blocked === true, expired: typeof p.exp === 'number' ? p.exp * 1000 <= nowMs : false, phone };
}
