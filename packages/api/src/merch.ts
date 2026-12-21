import { RpcError, type RpcPort } from './port';

export const MERCH_CODES = ['not_allowed', 'bad_kind', 'bad_dates', 'bad_zone', 'no_such_section', 'names_required', 'no_items', 'bad_qty', 'no_such_size',
  'no_such_kit', 'term_required', 'bad_boost', 'no_such_product', 'bad_status'] as const;
export type MerchCode = (typeof MERCH_CODES)[number] | 'unknown';
export class MerchError extends Error {
  constructor(public code: MerchCode, message: string) { super(message); this.name = 'MerchError'; }
}
const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
  try { return await fn(); } catch (e) {
    const m = e instanceof RpcError ? e.message : String(e);
    throw new MerchError(MERCH_CODES.find((c) => m.includes(c)) ?? 'unknown', m);
  }
};

export type SectionKind = 'banner_carousel' | 'category_grid' | 'product_rail' | 'buy_again' | 'recently_viewed' | 'kit_rail' | 'offers_rail' | 'list_photo_cta';
export interface SectionItemInput { product_id?: string | null; category_id?: number | null; image?: string | null; link?: string | null; title_ta?: string | null; title_en?: string | null; sponsor?: string | null }
export interface SectionInput {
  id?: number; kind: SectionKind | string; title_ta?: string | null; title_en?: string | null; rule?: Record<string, unknown>; zone_codes?: string[] | null;
  /** Whole days in IST, YYYY-MM-DD. The section shows until 23:59 on ends_on. */
  starts_on?: string | null; ends_on?: string | null; sort?: number; max_items?: number; active?: boolean; items?: SectionItemInput[];
}
export interface AdminSection extends Required<Pick<SectionInput, 'kind' | 'rule' | 'sort' | 'max_items' | 'active'>> {
  id: number; title_ta: string | null; title_en: string | null; zone_codes: string[] | null; starts_on: string | null; ends_on: string | null;
  items: (SectionItemInput & { id: number; name_en: string | null; name_ta: string | null })[];
}
export interface KitInput { id?: number; name_ta: string; name_en: string; items: { variant_id: string; qty: number }[]; active: boolean }
export interface AdminKit { id: number; name_ta: string; name_en: string; active: boolean; items: { variant_id: string; qty: number; name_ta: string; name_en: string; size_label: string; price: number }[] }
export interface KitLines { lines: { variant_id: string; qty: number }[]; skipped: { variant_id: string; name_ta: string | null; name_en: string | null; size_label: string | null }[] }
export interface Synonym { id: number; term: string; maps_to: string }
export interface Boost { q: string; product_id: string; boost: number; note: string | null; name_en: string; name_ta: string }
export interface AskedFor { asked: { text: string; n: number; last_at: string }[]; searched: { q: string; n: number; last_at: string }[] }

/** M5.6: home sections, kits, search synonyms and boosts, and what customers asked for. Owner-only writes in Postgres (0047). */
export function merchApi(port: RpcPort) {
  return {
    zones: () => wrap(() => port.rpc<string[]>('zone_codes', {})),
    sections: () => wrap(() => port.rpc<AdminSection[]>('admin_sections', {})),
    saveSection: (p: SectionInput) => wrap(() => port.rpc<number>('save_section', { p })),
    deleteSection: (id: number) => wrap(() => port.rpc<boolean>('delete_section', { p_id: id })),
    reorderSections: (ids: number[]) => wrap(() => port.rpc<void>('reorder_sections', { p_ids: ids })),
    kits: () => wrap(() => port.rpc<AdminKit[]>('admin_kits', {})),
    saveKit: (p: KitInput) => wrap(() => port.rpc<number>('save_kit', { p })),
    deleteKit: (id: number) => wrap(() => port.rpc<boolean>('delete_kit', { p_id: id })),
    kitAddLines: (id: number) => wrap(() => port.rpc<KitLines>('kit_add_lines', { p_kit: id })),
    synonyms: () => wrap(() => port.rpc<Synonym[]>('admin_synonyms', {})),
    saveSynonym: (term: string, mapsTo: string) => wrap(() => port.rpc<number>('save_synonym', { p_term: term, p_maps_to: mapsTo })),
    deleteSynonym: (id: number) => wrap(() => port.rpc<boolean>('delete_synonym', { p_id: id })),
    boosts: () => wrap(() => port.rpc<Boost[]>('admin_boosts', {})),
    saveBoost: (q: string, productId: string, boost: number, note: string | null) => wrap(() => port.rpc<void>('save_boost', { p_q: q, p_product: productId, p_boost: boost, p_note: note })),
    deleteBoost: (q: string, productId: string) => wrap(() => port.rpc<boolean>('delete_boost', { p_q: q, p_product: productId })),
    requests: () => wrap(() => port.rpc<AskedFor>('admin_requests', {})),
    resolveRequests: (text: string, status: 'added' | 'declined', productId: string | null) => wrap(() => port.rpc<number>('resolve_requests', { p_text: text, p_status: status, p_product: productId })),
  };
}
export type MerchApi = ReturnType<typeof merchApi>;
