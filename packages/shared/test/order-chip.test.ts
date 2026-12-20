import { describe, it, expect } from 'vitest';
import { STATUSES } from '../src/order-status';
import { customerStep, orderChip, CUSTOMER_STEPS } from '../src/order-chip';

describe('customer-facing order status (OQ-17: the design\'s 5 steps)', () => {
  it('has the five design steps in order', () => {
    expect(CUSTOMER_STEPS).toEqual(['placed', 'picking', 'packed', 'out', 'delivered']);
  });
  it('maps every DB status to a step or a terminal state', () => {
    expect(customerStep('placed')).toBe('placed');
    expect(customerStep('picking')).toBe('picking');
    expect(customerStep('packed')).toBe('packed');
    expect(customerStep('billed')).toBe('packed'); // "packed and billed" is one step
    expect(customerStep('out')).toBe('out');
    expect(customerStep('delivered')).toBe('delivered');
    for (const s of STATUSES) expect(() => orderChip(s)).not.toThrow();
  });
  it('list orders: list_received is "received", priced needs the customer\'s OK', () => {
    expect(orderChip('list_received')).toEqual({ key: 'list_received', needsOk: false, tone: 'info' });
    expect(orderChip('priced')).toEqual({ key: 'needs_ok', needsOk: true, tone: 'action' });
  });
  it('returned and cancelled are their own chips', () => {
    expect(orderChip('returned')).toMatchObject({ key: 'returned', tone: 'bad' });
    expect(orderChip('cancelled')).toMatchObject({ key: 'cancelled', tone: 'bad' });
    expect(orderChip('delivered')).toMatchObject({ key: 'delivered', tone: 'good' });
  });
  it('unknown status falls back safely', () => {
    expect(orderChip('mystery' as never)).toMatchObject({ key: 'placed' });
  });
});
