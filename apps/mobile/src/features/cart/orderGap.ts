import { rupees, t, type Lang } from '@sampath/shared';
import type { Quote } from '@sampath/api';

export interface OrderGap {
  /** "Add ₹27 more to place your order"; null once the minimum is reached. */
  title: string | null;
  /** "Minimum order ₹300 · ₹227 more for free delivery"; null when nothing is missing. */
  note: string | null;
  /** How far the cart is towards the minimum, 0 to 100. */
  progress: number;
}

type Amounts = Pick<Quote, 'subtotal' | 'promo_discount' | 'min_order' | 'below_min' | 'free_delivery_gap'>;

/** What the cart still needs, in words. The server decides `below_min`, after offers (cart_quote), so the amount is counted the same way. */
export function orderGap(lang: Lang, q: Amounts): OrderGap {
  const s = t(lang);
  const counted = q.subtotal - q.promo_discount;
  const missing = Math.round((q.min_order - counted) * 100) / 100;
  const free = q.free_delivery_gap > 0 ? s.shell.cart.freeNote.replace('{amount}', rupees(q.free_delivery_gap)) : null;
  if (!q.below_min || missing <= 0) return { title: null, note: free, progress: 100 };
  return {
    title: s.cartPage.needMore.replace('{n}', rupees(missing).replace('₹', '')),
    note: [s.shell.cart.minimum.replace('{amount}', rupees(q.min_order)), free].filter(Boolean).join(' · '),
    progress: Math.max(0, Math.min(100, Math.round((counted / q.min_order) * 100))),
  };
}
