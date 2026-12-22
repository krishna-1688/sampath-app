import { useState } from 'react';
import { rupees, t, type Lang } from '@sampath/shared';
import { joined } from '../../lib/who';

export interface RecordBillProps {
  lang: Lang;
  orderId: number;
  customer: string | null;
  estimate: number;
  /** A StaffError code from the server, or null. */
  error: string | null;
  /** For bill_no_taken: the order that already has this number. */
  other?: number;
  busy: boolean;
  onSubmit: (billNo: string, amount: number, note: string | null) => void;
  onClose: () => void;
}

/** Staff bill the order in the billing software, then type its number and amount here (D-007). */
export function RecordBill(p: RecordBillProps) {
  const s = t(p.lang).admin.boardPage.recordBill;
  const [no, setNo] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [local, setLocal] = useState<'bill_no_required' | 'bad_amount' | null>(null);
  const err = (s.err as Record<string, string>);
  const code = local ?? p.error;
  const input = 'min-h-tap w-full rounded-image border border-chipBorder px-2';

  const submit = () => {
    const n = Number(amount);
    if (no.trim() === '') return setLocal('bill_no_required');
    if (amount.trim() === '' || !Number.isFinite(n) || n <= 0 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return setLocal('bad_amount');
    setLocal(null);
    p.onSubmit(no.trim(), n, note.trim() === '' ? null : note.trim());
  };

  return (
    <div role="dialog" aria-label={s.title} className="rounded-card bg-white p-4 shadow-lg">
      <h2 className="text-section font-extrabold">{s.title}</h2>
      <p className="mt-1">{joined(' · ', `#${p.orderId}`, p.customer)}</p>
      <p className="text-small text-textMuted">{s.estimate.replace('{amount}', rupees(p.estimate))}</p>
      <label className="mt-3 block">{s.billNo}<input className={input} value={no} onChange={(e) => { setNo(e.target.value); setLocal(null); }} /></label>
      <label className="mt-2 block">{s.amount}<input className={input} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setLocal(null); }} /></label>
      <label className="mt-2 block">{s.note}<input className={input} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {code ? <p role="alert" className="mt-2 font-semibold text-kumkum">{(err[code] ?? err.unknown)!.replace('{n}', String(p.other ?? ''))}</p> : null}
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={p.busy} className="min-h-tap flex-1 rounded-button bg-shopGreen px-3 font-semibold text-white disabled:opacity-40" onClick={submit}>{s.save}</button>
        <button type="button" className="min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen" onClick={p.onClose}>{s.cancel}</button>
      </div>
    </div>
  );
}
