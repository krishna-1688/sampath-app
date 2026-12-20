// Pure cart state. The phone keeps only variant ids and quantities; prices always come back from cart_quote.
export interface CartLine { variantId: string; productId: string; qty: number }
export type Cart = readonly CartLine[];

export function setQty(cart: Cart, line: Omit<CartLine, 'qty'>, qty: number, maxQty = 99): Cart {
  const q = Math.max(0, Math.min(Math.floor(qty), maxQty));
  const rest = cart.filter(l => l.variantId !== line.variantId);
  if (q === 0) return rest;
  const i = cart.findIndex(l => l.variantId === line.variantId);
  const next = { ...line, qty: q };
  if (i < 0) return [...cart, next];
  return cart.map(l => (l.variantId === line.variantId ? next : l));
}
export const qtyOf = (cart: Cart, variantId: string) => cart.find(l => l.variantId === variantId)?.qty ?? 0;
export const itemCount = (cart: Cart) => cart.reduce((n, l) => n + l.qty, 0);
export const toQuoteItems = (cart: Cart) => cart.map(l => ({ variant_id: l.variantId, qty: l.qty }));
