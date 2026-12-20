import { useCart } from './cart';

export type VariantInfo = { productId: string; maxQty: number } | undefined;

/** Adapts the cart store to the callbacks the item cards and product page expect. */
export function makeCartHandlers(find: (variantId: string) => VariantInfo) {
  const set = (variantId: string, qty: number) => {
    const info = find(variantId);
    if (!info) return;
    const cur = useCart.getState().qty(variantId);
    useCart.getState().change({ variantId, productId: info.productId }, qty - cur, info.maxQty);
  };
  return {
    onAdd: (variantId: string) => set(variantId, useCart.getState().qty(variantId) + 1),
    onChange: set,
    onRemove: (variantId: string) => set(variantId, 0),
  };
}
