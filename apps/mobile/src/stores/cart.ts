import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setQty, qtyOf, itemCount, type Cart } from '@sampath/shared';

interface CartState {
  cart: Cart;
  change(line: { variantId: string; productId: string }, delta: number, maxQty?: number): void;
  qty(variantId: string): number;
  count(): number;
  clear(): void;
}
// Only ids and quantities live on the phone. Prices always come back from cart_quote.
export const useCart = create<CartState>()(persist((set, get) => ({
  cart: [],
  change: (line, delta, maxQty) => set(s => ({ cart: setQty(s.cart, line, qtyOf(s.cart, line.variantId) + delta, maxQty) })),
  qty: v => qtyOf(get().cart, v),
  count: () => itemCount(get().cart),
  clear: () => set({ cart: [] }),
}), { name: 'cart-v1', storage: createJSONStorage(() => AsyncStorage) }));
