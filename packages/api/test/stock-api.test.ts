import { describe, expect, it } from 'vitest';
import { stockApi, StockError } from '../src/stock';
import { RpcError, type RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('stockApi (M10.5)', () => {
  it('overview returns the rows', async () => {
    const rows = [{ variant_id: 'v1', name_en: 'Dal', name_ta: 'பருப்பு', size: '1 kg', shelf: 'A2', stock: 2, low_at: 3, available: false, auto_off: true, supplier_off: false, low: true, missing_7d: 0, flagged: false }];
    expect(await stockApi(port(() => rows)).overview()).toEqual(rows);
  });
  it('stockIn sends a line with no supplier by default', async () => {
    const calls: unknown[] = [];
    await stockApi(port((n, a) => (calls.push([n, a]), 1))).stockIn('v1', 12.5);
    expect(calls).toEqual([['stock_in', { p_supplier_id: null, p_lines: [{ variant_id: 'v1', qty: 12.5 }] }]]);
  });
  it('count sends the counted figure', async () => {
    const calls: unknown[] = [];
    await stockApi(port((n, a) => (calls.push([n, a]), 1))).count('v1', 0);
    expect(calls).toEqual([['stock_count', { p_lines: [{ variant_id: 'v1', counted: 0 }] }]]);
  });
  it('bad_qty and not_allowed become codes, anything else is unknown', async () => {
    await expect(stockApi(port(() => { throw new RpcError('stock_in', 'bad_qty'); })).stockIn('v', 1)).rejects.toMatchObject({ code: 'bad_qty' });
    await expect(stockApi(port(() => { throw new RpcError('stock_count', 'not_allowed'); })).count('v', 1)).rejects.toMatchObject({ code: 'not_allowed' });
    await expect(stockApi(port(() => { throw new Error('x'); })).count('v', 1)).rejects.toBeInstanceOf(StockError);
  });
});
