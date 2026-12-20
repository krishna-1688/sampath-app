// Money is numeric(10,2) in Postgres and arrives as a JSON number. Do sums in paise so 0.1 + 0.2 never shows up on a bill.
export const toPaise = (rupees: number): number => Math.round(rupees * 100);
export const fromPaise = (paise: number): number => paise / 100;

const fmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
/** ₹1,250 or ₹12.50; Indian digit grouping (₹1,00,000). */
export function rupees(amount: number): string {
  const p = toPaise(amount);
  const whole = p % 100 === 0;
  return '₹' + (whole ? fmt.format(p / 100) : (p / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
}

export function offPct(price: number, mrp: number): number {
  return mrp > price ? Math.round(((mrp - price) * 100) / mrp) : 0;
}
