import type { RpcPort } from './port';
import type { HomeSection, Item, Quote, SearchResult, SortKey, Suggest } from './types';
import { toQuoteItems, type Cart } from '@sampath/shared';

// One typed function per RPC. Screens import these, never the port.
export function discovery(port: RpcPort) {
  const call = <T>(fn: string, args: Record<string, unknown> = {}) => port.rpc<T>(fn, args);
  return {
    /** M5.4b: Notify me for a sold-out size. true = newly stored, false = already asked. */
    requestStockAlert: (variantId: string) => call<boolean>('request_stock_alert', { p_variant: variantId }),
    homeFeed: (zone?: string) => call<HomeSection[]>('home_feed', { p_zone: zone }),
    search: (q: string, limit = 20, offset = 0) => call<SearchResult>('search_products', { q, p_limit: limit, p_offset: offset }),
    suggest: async (q: string): Promise<Suggest> =>
      (await call<Suggest | null>('search_suggest', { q })) ?? { query: q, products: [], categories: [], queries: [] },
    requestProduct: (text: string) => call<number>('request_product', { p_text: text }),
    logView: (productId: string) => call<void>('log_event', { p_kind: 'view', p_product: productId }),
    category: (id: number, sort: SortKey = 'popular', limit = 20, offset = 0) =>
      call<Item[]>('category_listing', { p_category: id, p_sort: sort, p_limit: limit, p_offset: offset }),
    product: (productId: string) => call<Item | null>('product_detail', { p_product: productId }),
    similar: (productId: string, limit = 8) => call<Item[]>('similar_products', { p_product: productId, p_limit: limit }),
    boughtTogether: (productId: string, limit = 8) => call<Item[]>('bought_together', { p_product: productId, p_limit: limit }),
    cartSuggestions: (cart: Cart, limit = 10) => call<Item[]>('cart_suggestions', { p_variants: cart.map(l => l.variantId), p_limit: limit }),
    buyAgain: (limit = 12) => call<Item[]>('buy_again', { p_limit: limit }),
    recentlyViewed: (limit = 10) => call<Item[]>('recently_viewed', { p_limit: limit }),
    quote: (cart: Cart, zone?: string) => call<Quote>('cart_quote', { p_items: toQuoteItems(cart), p_zone: zone }),
    fillers: (gap: number, cart: Cart, limit = 8) =>
      call<Item[]>('free_delivery_fillers', { p_gap: gap, p_variants: cart.map(l => l.variantId), p_limit: limit }),
  };
}
export type Discovery = ReturnType<typeof discovery>;
