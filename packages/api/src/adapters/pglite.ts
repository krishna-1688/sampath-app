import { RpcError, type RpcPort } from '../port';

// Anything with PGlite's query() shape (PGlite itself, or node-postgres wrapped to match).
interface QueryLike {
  query<R>(sql: string, params?: unknown[]): Promise<{ rows: R[] }>;
}

// Postgres needs argument types to pick a function; PostgREST reads them from its schema cache, we list them here.
// Keep in step with supabase/migrations/0002_discovery.sql (api.test.ts checks every entry against pg_proc).
export const SIGNATURES: Record<string, Record<string, string>> = {
  search_products: { q: 'text', p_limit: 'int', p_offset: 'int' },
  search_suggest: { q: 'text' },
  request_product: { p_text: 'text' },
  log_event: { p_kind: 'text', p_product: 'uuid' },
  category_listing: { p_category: 'int', p_sort: 'text', p_limit: 'int', p_offset: 'int' },
  product_detail: { p_product: 'uuid' },
  similar_products: { p_product: 'uuid', p_limit: 'int' },
  bought_together: { p_product: 'uuid', p_limit: 'int' },
  cart_suggestions: { p_variants: 'uuid[]', p_limit: 'int' },
  buy_again: { p_limit: 'int' },
  recently_viewed: { p_limit: 'int' },
  cart_quote: { p_items: 'jsonb', p_zone: 'text' },
  free_delivery_fillers: { p_gap: 'numeric', p_variants: 'uuid[]', p_limit: 'int' },
  home_feed: { p_zone: 'text' },
  available_slots: { p_kind: 'text' },
  place_order: { p_address_id: 'uuid', p_items: 'jsonb', p_missing_rule: 'text', p_pay_mode: 'text', p_slot_day: 'date', p_slot_part: 'text', p_key: 'text', p_note: 'text' },
  save_my_name: { p_name: 'text' },
  my_addresses: {},
  my_account: {},
  shop_contact: {},
  rate_order: { p_order_id: 'bigint', p_stars: 'int', p_tags: 'text[]', p_comment: 'text' },
  edit_order: { p_order_id: 'bigint', p_items: 'jsonb' },
  order_detail: { p_order_id: 'bigint' },
  my_orders: { p_kind: 'text', p_limit: 'int', p_before: 'timestamptz', p_before_id: 'bigint' },
  zone_for_pin: { p_lat: 'float8', p_lng: 'float8' },
  save_address: { p_label: 'text', p_village: 'text', p_landmark: 'text', p_lat: 'float8', p_lng: 'float8', p_alt_phone: 'text' },
  set_order_status: { p_order_id: 'bigint', p_to: 'text', p_reason: 'text' },
};

export interface PgliteAdapter extends RpcPort {
  /** Acts as a signed-in user, the way PostgREST sets request.jwt.claims from the JWT. */
  signIn(userId: string | null): Promise<void>;
}

export function pgliteAdapter(db: QueryLike): PgliteAdapter {
  return {
    async rpc<T>(fn: string, args: Record<string, unknown>) {
      const sig = SIGNATURES[fn];
      if (!sig) throw new RpcError(fn, 'unknown function');
      const names = Object.keys(args).filter(k => args[k] !== undefined);
      for (const k of names) if (!(k in sig)) throw new RpcError(fn, `unknown argument ${k}`);
      const params = names.map(k => (sig[k] === 'jsonb' ? JSON.stringify(args[k]) : args[k]));
      const list = names.map((k, i) => `${k} => $${i + 1}::${sig[k]}`).join(', ');
      try {
        const res = await db.query<{ r: T }>(`select public.${fn}(${list}) as r`, params);
        return res.rows[0]?.r as T;
      } catch (e) {
        throw new RpcError(fn, (e as Error).message, (e as { code?: string }).code, (e as { detail?: string }).detail);
      }
    },
    async signIn(userId) {
      const claims = userId ? JSON.stringify({ sub: userId, role: 'authenticated' }) : '';
      await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims]);
    },
  };
}
