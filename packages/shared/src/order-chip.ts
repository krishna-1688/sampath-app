import type { OrderStatus } from './order-status';

/** The five steps the customer sees (design 17; OQ-17). The database keeps all ten statuses. */
export const CUSTOMER_STEPS = ['placed', 'picking', 'packed', 'out', 'delivered'] as const;
export type CustomerStep = (typeof CUSTOMER_STEPS)[number];

export function customerStep(s: OrderStatus): CustomerStep | null {
  switch (s) {
    case 'placed': return 'placed';
    case 'picking': return 'picking';
    case 'packed': case 'billed': return 'packed';
    case 'out': return 'out';
    case 'delivered': return 'delivered';
    default: return null;
  }
}

export type ChipKey = CustomerStep | 'list_received' | 'needs_ok' | 'returned' | 'cancelled';
export interface Chip { key: ChipKey; needsOk: boolean; tone: 'info' | 'action' | 'good' | 'bad' }

/** Label key and colour tone for an order's status chip on My orders (design 23). */
export function orderChip(s: OrderStatus): Chip {
  if (s === 'list_received') return { key: 'list_received', needsOk: false, tone: 'info' };
  if (s === 'priced') return { key: 'needs_ok', needsOk: true, tone: 'action' };
  if (s === 'returned' || s === 'cancelled') return { key: s, needsOk: false, tone: 'bad' };
  const step = customerStep(s) ?? 'placed';
  return { key: step, needsOk: false, tone: step === 'delivered' ? 'good' : 'info' };
}
