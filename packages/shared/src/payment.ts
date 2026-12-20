import { toPaise } from './money';

export type PaymentCheck = { ok: true; short: number } | { ok: false; error: 'bad_amount' | 'overpaid' | 'reason_required' | 'nothing_paid' };

/** UPI + cash against the bill, in paise. Less than the bill needs a reason; more is never allowed (same rules as record_payment). */
export function validatePayment(due: number, upi: number, cash: number, reason: string): PaymentCheck {
  const two = (n: number) => Number.isFinite(n) && n >= 0 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
  if (!two(upi) || !two(cash) || !two(due)) return { ok: false, error: 'bad_amount' };
  const paid = toPaise(upi) + toPaise(cash);
  const owed = toPaise(due);
  if (paid === 0) return { ok: false, error: 'nothing_paid' };
  if (paid > owed) return { ok: false, error: 'overpaid' };
  if (paid < owed && reason.trim() === '') return { ok: false, error: 'reason_required' };
  return { ok: true, short: (owed - paid) / 100 };
}

/** The UPI deep link the shop QR encodes. The VPA is the shop's (OQ-08): without it there is nothing to build. */
export function upiLink(a: { vpa: string | null; name: string; amount: number; orderId: number }): string | null {
  const vpa = (a.vpa ?? '').trim();
  if (!vpa) return null;
  return `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(a.name)}&am=${a.amount.toFixed(2)}&tn=${encodeURIComponent(`Order ${a.orderId}`)}&cu=INR`;
}
