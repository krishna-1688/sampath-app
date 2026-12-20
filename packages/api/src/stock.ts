import { RpcError, type RpcPort } from './port';

export class StockError extends Error {
  constructor(public code: 'bad_qty' | 'not_allowed' | 'unknown', message: string) { super(message); }
}
export interface StockRow {
  variant_id: string; name_en: string; name_ta: string; size: string | null; shelf: string | null;
  stock: number | null; low_at: number | null; available: boolean; auto_off: boolean; supplier_off: boolean;
  low: boolean; missing_7d: number; flagged: boolean;
}

/** Stock in, counts and the low-stock list (M10.5). */
export function stockApi(port: RpcPort) {
  const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
    try { return await fn(); } catch (e) {
      const m = e instanceof RpcError ? e.message : String(e);
      throw new StockError(m.includes('bad_qty') ? 'bad_qty' : m.includes('not_allowed') ? 'not_allowed' : 'unknown', m);
    }
  };
  return {
    overview: () => port.rpc<StockRow[]>('stock_overview', {}),
    /** The supplier is optional: a stock-in from the low-stock list does not say who delivered it. */
    stockIn: (variantId: string, qty: number, supplierId: number | null = null) =>
      wrap(() => port.rpc<number>('stock_in', { p_supplier_id: supplierId, p_lines: [{ variant_id: variantId, qty }] })),
    count: (variantId: string, counted: number) => wrap(() => port.rpc<number>('stock_count', { p_lines: [{ variant_id: variantId, counted }] })),
  };
}
