import { CUSTOMER_STEPS, customerStep, type CustomerStep } from './order-chip';
import type { OrderStatus } from './order-status';

export interface TimelineEvent { status: string; at: string; reason: string | null }
export interface TimelineStep { step: CustomerStep; state: 'done' | 'current' | 'todo'; at: string | null }
export interface Timeline {
  steps: TimelineStep[];
  terminal: { kind: 'returned' | 'cancelled'; reason: string | null; at: string } | null;
}

const STEP_OF = (status: string): CustomerStep | null => customerStep(status as OrderStatus);

/** The five customer steps with times, for the order status screen (design 17). */
export function buildTimeline(status: OrderStatus, events: TimelineEvent[]): Timeline {
  const sorted = [...events].sort((a, b) => a.at.localeCompare(b.at));
  const firstAt = (step: CustomerStep) => sorted.find((e) => STEP_OF(e.status) === step)?.at ?? null;
  const terminalKind = status === 'returned' || status === 'cancelled' ? status : null;
  // For a return the order did go out; for a cancel, the last step reached is where it stopped.
  const reached = terminalKind === 'returned' ? 3
    : terminalKind === 'cancelled' ? Math.max(-1, ...sorted.map((e) => CUSTOMER_STEPS.indexOf(STEP_OF(e.status) as CustomerStep)))
    : Math.max(0, CUSTOMER_STEPS.indexOf(customerStep(status) ?? 'placed'));
  const steps = CUSTOMER_STEPS.map((step, i): TimelineStep => ({
    step,
    at: firstAt(step),
    state: terminalKind ? (i <= reached ? 'done' : 'todo') : status === 'delivered' || i < reached ? 'done' : i === reached ? 'current' : 'todo',
  }));
  let terminal: Timeline['terminal'] = null;
  if (terminalKind) {
    const last = [...sorted].reverse().find((e) => e.status === terminalKind);
    terminal = { kind: terminalKind, reason: last?.reason ?? null, at: last?.at ?? '' };
  }
  return { steps, terminal };
}
