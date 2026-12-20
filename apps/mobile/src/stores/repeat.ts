import type { Cart } from '@sampath/shared';
import type { OrderDetail, Quote } from '@sampath/api';
import { useCart } from './cart';

type OldLine = OrderDetail['items'][number];
export interface RepeatPlan {
  add: { variantId: string; productId: string; qty: number }[];
  skipped: { variantId: string; name_ta: string; name_en: string }[];
  capped: { variantId: string; name_ta: string; name_en: string }[];
}

/** Which lines of an old order can go back in the cart today, judged by the server's fresh quote. */
export function planRepeat(items: OldLine[], q: Pick<Quote, 'lines'>): RepeatPlan {
  const plan: RepeatPlan = { add: [], skipped: [], capped: [] };
  for (const i of items) {
    const l = q.lines.find((x) => x.variant_id === i.variant_id);
    const who = { variantId: i.variant_id, name_ta: i.name_ta, name_en: i.name_en };
    if (!l || !l.available || l.issue === 'unavailable' || l.qty < 1) { plan.skipped.push(who); continue; }
    plan.add.push({ variantId: l.variant_id, productId: l.product_id, qty: l.qty });
    if (l.qty < i.qty) plan.capped.push(who);
  }
  return plan;
}

export interface RepeatResult { added: number; skipped: RepeatPlan['skipped']; capped: RepeatPlan['capped'] }

/** "Repeat this order": adds what is available to the cart (merging with what is already there) and reports the rest. */
export async function repeatOrder(api: { quote: (cart: Cart) => Promise<Quote> }, d: OrderDetail): Promise<RepeatResult> {
  const asked: Cart = d.items.map((i) => ({ variantId: i.variant_id, productId: '', qty: i.qty }));
  const q = await api.quote(asked);
  const plan = planRepeat(d.items, q);
  for (const l of plan.add) useCart.getState().change({ variantId: l.variantId, productId: l.productId }, l.qty);
  return { added: plan.add.length, skipped: plan.skipped, capped: plan.capped };
}

import { create } from 'zustand';
/** What the cart screen tells the customer after "Order again": not saved, shown once. */
export const useRepeatNotice = create<{ notice: RepeatResult | null; set: (n: RepeatResult | null) => void }>((set) => ({ notice: null, set: (notice) => set({ notice }) }));
