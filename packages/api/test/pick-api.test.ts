import { describe, expect, it } from 'vitest';
import { pickApi, PickError } from '../src/pick';
import { RpcError, type RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('pickApi (M10.2)', () => {
  it('order() converts numbers', async () => {
    const r = await pickApi(port(() => ({ order: { id: 5, status: 'picking', customer_name: 'Meena' }, lines: [{ variant_id: 'v1', name_en: 'Dal', name_ta: 'பருப்பு', size: '1 kg', shelf: 'A2', qty: '2', picked_qty: null, line_status: 'ok', price: '148.00', swap_id: null, alternatives: [{ variant_id: 'v2', name_en: 'X', name_ta: 'X', size: null, price: '150.00' }] }] }))).order(5);
    expect(r.lines[0]).toMatchObject({ qty: 2, price: 148, picked_qty: null });
    expect(r.lines[0]!.alternatives[0]!.price).toBe(150);
  });
  it('tick sends one picked line; out-of-stock sends the flag and the swap', async () => {
    const calls: unknown[] = [];
    const api = pickApi(port((n, a) => (calls.push([n, a]), { lines: 1 })));
    await api.tick(5, 'v1', 2);
    await api.outOfStock(5, 'v1', 'v9');
    await api.outOfStock(5, 'v1', null);
    expect(calls).toEqual([
      ['record_pick', { p_order_id: 5, p_lines: [{ variant_id: 'v1', picked_qty: 2 }] }],
      ['record_pick', { p_order_id: 5, p_lines: [{ variant_id: 'v1', out_of_stock: true, swap_id: 'v9' }] }],
      ['record_pick', { p_order_id: 5, p_lines: [{ variant_id: 'v1', out_of_stock: true }] }],
    ]);
  });
  it('undo asks the server to put the line back to untouched (stock returns)', async () => {
    const calls: unknown[] = [];
    await pickApi(port((n, a) => (calls.push([n, a]), { lines: 1 }))).undo(5, 'v1');
    expect(calls).toEqual([['record_pick', { p_order_id: 5, p_lines: [{ variant_id: 'v1', undo: true }] }]]);
  });
  it('start moves placed to picking and done moves picking to packed, through set_order_status', async () => {
    const calls: unknown[] = [];
    const api = pickApi(port((n, a) => (calls.push([n, a.p_to]), 'ok')));
    await api.start(5);
    await api.done(5);
    expect(calls).toEqual([['set_order_status', 'picking'], ['set_order_status', 'packed']]);
  });
  it('swap_required and not_picking become codes', async () => {
    await expect(pickApi(port(() => { throw new RpcError('record_pick', 'swap_required'); })).outOfStock(5, 'v1', null)).rejects.toMatchObject({ code: 'swap_required' });
    await expect(pickApi(port(() => { throw new RpcError('record_pick', 'not_picking'); })).tick(5, 'v1', 1)).rejects.toMatchObject({ code: 'not_picking' });
    await expect(pickApi(port(() => { throw new Error('x'); })).tick(5, 'v1', 1)).rejects.toBeInstanceOf(PickError);
  });
});
