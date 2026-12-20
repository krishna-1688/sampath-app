import type { Role } from '@sampath/shared';

export type MenuKey =
  | 'board' | 'phoneOrder' | 'lists' | 'picking' | 'products' | 'suppliers'
  | 'slots' | 'zones' | 'customers' | 'riders' | 'banners' | 'reports';
export type StaffRole = 'owner' | 'picker' | 'billing';

/** Side-menu order, from the shop design (A1). */
export const MENU_KEYS: readonly MenuKey[] = [
  'board', 'phoneOrder', 'lists', 'picking', 'products', 'suppliers',
  'slots', 'zones', 'customers', 'riders', 'banners', 'reports',
];

// Roadmap M3.6 / spec "Admin panel": owner everything; billing board, orders, lists, picking; picker picking only.
// "orders" has no menu item of its own: the phone-order item stands for it (OQ-21).
const ROLE_ITEMS: Record<StaffRole, readonly MenuKey[]> = {
  owner: MENU_KEYS,
  billing: ['board', 'phoneOrder', 'lists', 'picking'],
  picker: ['picking'],
};

export const menuFor = (role: StaffRole): MenuKey[] => MENU_KEYS.filter((k) => ROLE_ITEMS[role].includes(k));
export const canOpen = (role: StaffRole, key: MenuKey): boolean => ROLE_ITEMS[role].includes(key);

export interface AdminSession {
  role: Role;
  blocked: boolean;
}

export type Gate =
  | { kind: 'login' }
  | { kind: 'denied' }
  | { kind: 'blocked' }
  | { kind: 'allow'; role: StaffRole; home: MenuKey };

const isStaff = (r: Role): r is StaffRole => r === 'owner' || r === 'picker' || r === 'billing';

export function adminGate(session: AdminSession | null): Gate {
  if (!session) return { kind: 'login' };
  if (!isStaff(session.role)) return { kind: 'denied' };
  if (session.blocked) return { kind: 'blocked' };
  return { kind: 'allow', role: session.role, home: menuFor(session.role)[0] ?? 'board' };
}
