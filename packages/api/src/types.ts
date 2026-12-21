// Shapes returned by the discovery RPCs (see 32-api.md).
export interface Variant { id: string; size: string; price: number; mrp: number; available: boolean; max_qty: number; off_pct: number }
export interface Item {
  id: string; name_ta: string; name_en: string; brand: string | null; category_id: number; image: string | null;
  /** Product page only (0051). */
  description?: string | null; images?: string[];
  available: boolean; variants: Variant[];
  score?: number; times?: number; suggested_variant_id?: string;
}
export interface SearchResult { query: string; showing_for?: string; corrected?: boolean; count?: number; items: Item[]; can_request?: boolean }
export interface Suggest {
  query: string;
  products: { id: string; name_ta: string; name_en: string; image: string | null; from_price: number | null }[];
  categories: { id: number; name_ta: string; name_en: string }[];
  queries: string[];
}
export type SortKey = 'popular' | 'price_low' | 'price_high' | 'discount' | 'new';
export interface QuoteLine {
  variant_id: string; product_id: string; name_ta: string; name_en: string; size: string; qty: number; asked_qty: number;
  price: number; mrp: number; available: boolean; line_total: number; issue: 'unavailable' | 'max_qty' | null;
  /** Product thumbnail (0052); null when there is none or the id is unknown. */
  image?: string | null;
}
export interface Nudge { promo_id: number; kind: 'add_qty' | 'add_amount'; qty?: number; amount?: number; title_en: string; title_ta: string }
export interface Quote {
  zone: string; lines: QuoteLine[]; subtotal: number; mrp_total: number; savings_vs_mrp: number;
  promotions: { id: number; title_ta: string; title_en: string; amount: number }[]; promo_discount: number;
  gifts: { promo_id: number; variant_id: string; title_ta: string; title_en: string }[]; nudges: Nudge[];
  delivery_fee: number; free_delivery_gap: number; min_order: number; below_min: boolean; total: number;
}
interface SectionBase { id: number; title_ta: string; title_en: string }
export type HomeSection = SectionBase & (
  | { kind: 'banner_carousel'; items: { image: string; link: string; title_ta: string; title_en: string; sponsor: string | null }[] }
  | { kind: 'category_grid'; items: { id: number; name_ta: string; name_en: string; image: string | null }[] }
  | { kind: 'kit_rail'; items: { id: number; name_ta: string; name_en: string; items: unknown }[] }
  | { kind: 'list_photo_cta'; items: [] }
  | { kind: 'buy_again' | 'recently_viewed' | 'offers_rail' | 'product_rail'; items: Item[] }
);
