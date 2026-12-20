import { describe, expect, it } from 'vitest';
import { ROLES, STATUSES, TRANSITIONS, allowedNext, canTransition, isTerminal } from '../src/order-status';

describe('order status table', () => {
  it('every status is reachable from placed or list_received', () => {
    const seen = new Set<string>(['placed', 'list_received']);
    let grew = true;
    while (grew) {
      grew = false;
      for (const t of TRANSITIONS) if (seen.has(t.from) && !seen.has(t.to)) { seen.add(t.to); grew = true; }
    }
    for (const s of STATUSES) expect(seen.has(s), s).toBe(true);
  });
  it('delivered and cancelled are terminal; nothing leaves them', () => {
    for (const s of ['delivered', 'cancelled'] as const) {
      expect(isTerminal(s)).toBe(true);
      for (const to of STATUSES) for (const r of ROLES) expect(canTransition(s, to, r)).toBe(false);
    }
  });
  it('the happy path is allowed in order', () => {
    const path = ['placed', 'picking', 'packed', 'billed', 'out', 'delivered'] as const;
    for (let i = 0; i < path.length - 1; i++) expect(canTransition(path[i]!, path[i + 1]!, 'owner'), path[i]).toBe(true);
  });
  it('list orders go list_received → priced → placed', () => {
    expect(canTransition('list_received', 'priced', 'owner')).toBe(true);
    expect(canTransition('priced', 'placed', 'owner')).toBe(true);
  });
  it('out → returned → placed (next slot) or cancelled', () => {
    expect(canTransition('out', 'returned', 'owner')).toBe(true);
    expect(canTransition('returned', 'placed', 'owner')).toBe(true);
    expect(canTransition('returned', 'cancelled', 'owner')).toBe(true);
  });
  it('staff may cancel from placed, picking, packed, billed but not once out', () => {
    for (const f of ['placed', 'picking', 'packed', 'billed'] as const) expect(canTransition(f, 'cancelled', 'owner'), f).toBe(true);
    expect(canTransition('out', 'cancelled', 'owner')).toBe(false);
  });
  it('a customer may only cancel, and only from placed or the list states', () => {
    for (const from of STATUSES) for (const to of STATUSES) {
      const ok = canTransition(from, to, 'customer');
      const allowed = to === 'cancelled' && ['placed', 'list_received', 'priced'].includes(from);
      expect(ok, `${from}->${to}`).toBe(allowed);
    }
    expect(canTransition('picking', 'cancelled', 'customer')).toBe(false);
  });
  it('skipping steps is denied', () => {
    expect(canTransition('placed', 'packed', 'owner')).toBe(false);
    expect(canTransition('placed', 'delivered', 'owner')).toBe(false);
    expect(canTransition('picking', 'placed', 'owner')).toBe(false);
  });
  it('a same-status request is not a transition', () => {
    for (const s of STATUSES) expect(canTransition(s, s, 'owner')).toBe(false);
  });
  it('a picker cannot bill and a rider cannot pick', () => {
    expect(canTransition('packed', 'billed', 'picker')).toBe(false);
    expect(canTransition('placed', 'picking', 'rider')).toBe(false);
    expect(canTransition('out', 'delivered', 'rider')).toBe(true);
  });
  it('has no duplicate (from,to) rows and only known statuses and roles', () => {
    const keys = TRANSITIONS.map((t) => `${t.from}>${t.to}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of TRANSITIONS) {
      expect(STATUSES).toContain(t.from);
      expect(STATUSES).toContain(t.to);
      for (const r of t.roles) expect(ROLES).toContain(r);
    }
  });
  it('allowedNext lists what a role may do next', () => {
    expect(allowedNext('placed', 'picker')).toEqual(['picking', 'cancelled']);
    expect(allowedNext('placed', 'rider')).toEqual([]);
    expect(allowedNext('delivered', 'owner')).toEqual([]);
  });
});
