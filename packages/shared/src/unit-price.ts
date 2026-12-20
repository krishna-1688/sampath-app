// "Price per 100 g / 100 ml / piece" for the product page, and the "Best value" tag (design 12).
export interface UnitPrice {
  amount: number;
  per: '100 g' | '100 ml' | 'piece';
}

const SIZE = /^\s*(\d+(?:\.\d+)?)\s*(kg|g|l|ml|pcs|pc|piece|pieces)\s*$/i;

export function unitPrice(size: string, price: number): UnitPrice | null {
  const m = SIZE.exec(size);
  if (!m) return null;
  const qty = Number(m[1]);
  if (!(qty > 0)) return null;
  const unit = (m[2] ?? '').toLowerCase();
  const round = (n: number) => Math.round(n * 100) / 100;
  if (unit === 'kg') return { amount: round((price / (qty * 1000)) * 100), per: '100 g' };
  if (unit === 'g') return { amount: round((price / qty) * 100), per: '100 g' };
  if (unit === 'l') return { amount: round((price / (qty * 1000)) * 100), per: '100 ml' };
  if (unit === 'ml') return { amount: round((price / qty) * 100), per: '100 ml' };
  return { amount: round(price / qty), per: 'piece' };
}

/** Id of the size with the lowest unit price among available sizes; null on a tie, a single size or incomparable units. */
export function bestValueId(variants: { id: string; size: string; price: number; available: boolean }[]): string | null {
  const priced = variants
    .filter((v) => v.available)
    .map((v) => ({ id: v.id, u: unitPrice(v.size, v.price) }))
    .filter((x): x is { id: string; u: UnitPrice } => x.u !== null);
  if (priced.length < 2) return null;
  const first = priced[0];
  if (!first || priced.some((x) => x.u.per !== first.u.per)) return null;
  const min = Math.min(...priced.map((x) => x.u.amount));
  const winners = priced.filter((x) => x.u.amount === min);
  return winners.length === 1 ? (winners[0]?.id ?? null) : null;
}
