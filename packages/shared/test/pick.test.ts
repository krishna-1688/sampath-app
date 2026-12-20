import { describe, expect, it } from 'vitest';
import { canFinish, groupByShelf, lineState, needsSwap, pickProgress, type PickLine } from '../src/pick';

const l = (id: string, shelf: string | null, extra: Partial<PickLine> = {}): PickLine => ({ variant_id: id, name_en: id, name_ta: id, size: null, shelf, qty: 2, picked_qty: null, line_status: 'ok', price: 10, swap_id: null, alternatives: [], ...extra });

describe('pick rules (M10.2)', () => {
  it('a line is to pick until the picker acts, then picked, out, swapped, or waiting for the customer', () => {
    expect(lineState(l('a', 'A'))).toBe('todo');
    expect(lineState(l('a', 'A', { picked_qty: 2 }))).toBe('picked');
    expect(lineState(l('a', 'A', { picked_qty: 0, line_status: 'missing' }))).toBe('out');
    expect(lineState(l('a', 'A', { picked_qty: 0, line_status: 'swapped', swap_id: 'x' }))).toBe('swapped');
    expect(lineState(l('a', 'A', { picked_qty: 0, line_status: 'waiting_customer' }))).toBe('waiting');
  });
  it('a line the customer wants swapped is still to pick, and asks for a swap', () => {
    const x = l('a', 'A', { picked_qty: null, line_status: 'swap_wanted' });
    expect(lineState(x)).toBe('todo');
    expect(needsSwap(x, 'call')).toBe(true);
    expect(needsSwap(l('a', 'A'), 'replace')).toBe(true);
    expect(needsSwap(l('a', 'A'), 'call')).toBe(false);
    expect(needsSwap(l('a', 'A'), 'remove')).toBe(false);
  });
  it('groups by shelf in the order given, with lines without a shelf last', () => {
    const g = groupByShelf([l('a', 'A2'), l('b', 'A2'), l('c', null), l('d', 'B3')]);
    expect(g.map((x) => x.shelf)).toEqual(['A2', 'B3', null]);
    expect(g[0]!.lines.map((x) => x.variant_id)).toEqual(['a', 'b']);
  });
  it('shelf groups count what is picked or resolved', () => {
    const g = groupByShelf([l('a', 'A2', { picked_qty: 2 }), l('b', 'A2'), l('c', 'A2', { picked_qty: 0, line_status: 'missing' })]);
    expect(g[0]).toMatchObject({ done: 2, total: 3, out: 1 });
  });
  it('progress counts picked and out of stock over all lines', () => {
    expect(pickProgress([l('a', 'A', { picked_qty: 2 }), l('b', 'A'), l('c', 'A', { picked_qty: 0, line_status: 'missing' })])).toEqual({ picked: 1, out: 1, todo: 1, waiting: 0, total: 3 });
  });
  it('Done picking needs every line resolved; a line waiting for the customer is not resolved', () => {
    expect(canFinish([l('a', 'A', { picked_qty: 2 }), l('b', 'A')])).toBe(false);
    expect(canFinish([l('a', 'A', { picked_qty: 2 }), l('b', 'A', { picked_qty: 0, line_status: 'waiting_customer' })])).toBe(false);
    expect(canFinish([l('a', 'A', { picked_qty: 2 }), l('b', 'A', { picked_qty: 0, line_status: 'missing' }), l('c', 'A', { picked_qty: 0, line_status: 'swapped', swap_id: 'x' })])).toBe(true);
    expect(canFinish([])).toBe(false);
  });
});
