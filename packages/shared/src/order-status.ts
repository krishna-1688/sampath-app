// The ONE transition table. SQL copy: supabase/migrations/0004_order_transitions.sql is generated
// from this file by scripts/gen-transitions-sql.ts and a test keeps both identical.
// Which role may make each move is provisional: OQ-22.

export const STATUSES = [
  'list_received', 'priced', 'placed', 'picking', 'packed', 'billed', 'out', 'delivered', 'returned', 'cancelled',
] as const;
export type OrderStatus = (typeof STATUSES)[number];

export const ROLES = ['customer', 'picker', 'billing', 'rider', 'owner'] as const;
export type Role = (typeof ROLES)[number];

export interface Transition { from: OrderStatus; to: OrderStatus; roles: readonly Role[] }

const STAFF: readonly Role[] = ['picker', 'billing', 'owner'];

export const TRANSITIONS: readonly Transition[] = [
  // list orders
  { from: 'list_received', to: 'priced', roles: ['billing', 'owner'] },
  { from: 'priced', to: 'placed', roles: ['billing', 'owner'] },
  { from: 'list_received', to: 'cancelled', roles: ['customer', 'billing', 'owner'] },
  { from: 'priced', to: 'cancelled', roles: ['customer', 'billing', 'owner'] },
  // the normal run
  { from: 'placed', to: 'picking', roles: ['picker', 'owner'] },
  { from: 'picking', to: 'packed', roles: ['picker', 'owner'] },
  { from: 'packed', to: 'billed', roles: ['billing', 'owner'] },
  { from: 'billed', to: 'out', roles: ['rider', 'owner'] },
  { from: 'out', to: 'delivered', roles: ['rider', 'owner'] },
  // cancelling: staff until billed; the customer only from placed
  { from: 'placed', to: 'cancelled', roles: ['customer', ...STAFF] },
  { from: 'picking', to: 'cancelled', roles: STAFF },
  { from: 'packed', to: 'cancelled', roles: STAFF },
  { from: 'billed', to: 'cancelled', roles: STAFF },
  // a failed delivery
  { from: 'out', to: 'returned', roles: ['rider', 'owner'] },
  { from: 'returned', to: 'placed', roles: ['billing', 'owner'] },
  { from: 'returned', to: 'cancelled', roles: ['billing', 'owner'] },
];

export const canTransition = (from: OrderStatus, to: OrderStatus, role: Role): boolean =>
  TRANSITIONS.some((t) => t.from === from && t.to === to && t.roles.includes(role));

export const allowedNext = (from: OrderStatus, role: Role): OrderStatus[] =>
  TRANSITIONS.filter((t) => t.from === from && t.roles.includes(role)).map((t) => t.to);

export const isTerminal = (s: OrderStatus): boolean => !TRANSITIONS.some((t) => t.from === s);
