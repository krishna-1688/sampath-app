import type { Item } from '@sampath/api';

/** What a card shows as "in the cart": the shown size, or all sizes together when there are several. */
export const cardQty = (item: Item, qtyOf: (variantId: string) => number): number =>
  item.variants.length > 1 ? item.variants.reduce((n, v) => n + qtyOf(v.id), 0) : qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '');
