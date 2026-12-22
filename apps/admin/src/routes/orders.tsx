import { useState } from 'react';
import type { StaffOrderDetail } from '@sampath/api';
import { kmText, allowedNext, rupees, t, type Lang, type OrderStatus, type Role } from '@sampath/shared';
import { joined } from '../lib/who';

export interface OrderDetailPageProps {
  lang: Lang;
  role: Role;
  data: StaffOrderDetail | null;
  /** 'load' | any other code for a failed status change | null */
  error: string | null;
  busy: boolean;
  photoUrl: (path: string) => string;
  onStatus: (to: OrderStatus, reason?: string) => void;
  onRetry: () => void;
}

const NEEDS_REASON: OrderStatus[] = ['cancelled', 'returned'];
// billed needs a bill number (Enter bill on the board); picking and packing are done on the picking screen but stay available here.
// priced needs an amount (Lists page): without it the customer would be asked to accept a list with no price.
const HIDDEN: OrderStatus[] = ['billed', 'priced'];
const btn = 'min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen disabled:opacity-40';

/** One screen to answer any "where is my order" call (M9.2). */
export function OrderDetailPage(p: OrderDetailPageProps) {
  const s = t(p.lang).admin.orderDetail;
  const pickS = t(p.lang).admin.pickPage;
  const [pending, setPending] = useState<OrderStatus | null>(null);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState(false);

  if (!p.data) {
    return (
      <div className="p-6">
        <div role="alert" className="flex items-center gap-3"><span>{s.loadError}</span><button type="button" className={btn} onClick={p.onRetry}>{s.retry}</button></div>
      </div>
    );
  }
  const { order: o, customer: c, address: a } = p.data;
  const status = (k: string) => (s.status as Record<string, string>)[k] ?? k;
  const next = allowedNext(o.status as OrderStatus, p.role).filter((x) => !HIDDEN.includes(x));
  const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

  const choose = (to: OrderStatus) => {
    if (NEEDS_REASON.includes(to)) { setPending(to); setReason(''); setReasonErr(false); return; }
    p.onStatus(to, undefined);
  };
  const confirm = () => {
    if (!pending) return;
    if (reason.trim() === '') return setReasonErr(true);
    p.onStatus(pending, reason.trim());
    setPending(null);
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-3 p-5">
      {c.notes ? <p className="rounded-card bg-tagRedBg p-3 font-bold text-kumkum"><span className="sr-only">{s.notes}: </span>{c.notes}</p> : null}
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-section font-extrabold">{s.title.replace('{id}', String(o.id))}</h1>
        <span className="rounded bg-chipBg px-2 font-bold">{status(o.status)}</span>
        {o.source === 'phone' ? <span className="rounded bg-tagBlueBg px-2 text-small font-extrabold">{s.phoneBadge}</span> : null}
      </header>
      {p.error && p.error !== 'load' ? <p role="alert" className="font-semibold text-kumkum">{s.error}</p> : null}

      <section className="rounded-card bg-white p-3" aria-label={s.customer}>
        <h2 className="font-extrabold">{c.name}</h2>
        <div className="flex flex-wrap items-center gap-3">
          {c.phone ? <a href={`tel:${c.phone}`} aria-label={`${s.call} ${c.phone}`} className={btn + ' flex items-center'}>{s.call}</a> : null}
          <span>{c.phone}</span>
          {a.alt_phone ? <span className="text-textMuted">{s.altPhone}: <span>{a.alt_phone}</span></span> : null}
        </div>
        <p className="mt-1">{[a.village, a.landmark].filter(Boolean).join(', ')}{a.km != null ? ` · ${s.km.replace('{n}', kmText(a.km))}` : ''}</p>
        {a.lat != null && a.lng != null ? (
          <a href={`https://www.google.com/maps/search/?api=1&query=${a.lat},${a.lng}`} target="_blank" rel="noreferrer" className="font-semibold text-shopGreen underline">{s.openMap}</a>
        ) : null}
      </section>

      <section className="rounded-card bg-white p-3" aria-label={s.items}>
        <h2 className="font-extrabold">{s.items}</h2>
        <ul className="flex flex-col gap-1">
          {p.data.items.map((i) => (
            <li key={i.variant_id} className="flex flex-wrap items-center gap-2">
              <span className="flex-1">{`${p.lang === 'ta' ? i.name_ta : i.name_en}${i.size ? `, ${i.size}` : ''} × ${i.qty}`}</span>
              {i.line_status === 'missing' ? <b className="text-kumkum">{pickS.outBadge}</b> : i.picked_qty != null && i.picked_qty > 0 ? <span className="text-shopGreen">{s.picked.replace('{n}', String(i.picked_qty))}</span> : null}
              <span>{rupees(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 grid gap-1 text-small" style={{ gridTemplateColumns: 'auto 1fr' }}>
          <dt className="text-textMuted">{s.est}</dt><dd>{o.est_total != null ? rupees(o.est_total) : '-'}</dd>
          {o.final_total != null ? (<><dt className="text-textMuted">{s.final}</dt><dd className="font-bold">{rupees(o.final_total)}</dd></>) : null}
          {o.bill_no ? (<><dt className="text-textMuted">{s.bill}</dt><dd>{o.bill_no}</dd></>) : null}
          {o.missing_rule ? (<><dt className="text-textMuted">{s.rule}</dt><dd>{(s.rules as Record<string, string>)[o.missing_rule] ?? o.missing_rule}</dd></>) : null}
          {o.rider_name ? (<><dt className="text-textMuted">{s.rider}</dt><dd>{o.rider_name}</dd></>) : null}
          {o.note ? (<><dt className="text-textMuted">{pickS.note}</dt><dd>{o.note}</dd></>) : null}
        </dl>
        <p className="mt-1 text-small">{s.paid.replace('{upi}', rupees(o.paid_upi)).replace('{cash}', rupees(o.paid_cash))}</p>
      </section>

      {p.data.photos.length > 0 ? (
        <section className="flex flex-wrap gap-2" aria-label={s.photos}>
          {p.data.photos.map((ph) => <img key={ph.path} src={p.photoUrl(ph.path)} alt={s.photos} className="h-32 rounded-image" />)}
        </section>
      ) : null}

      <section className="rounded-card bg-white p-3" aria-label={s.history}>
        <h2 className="font-extrabold">{s.history}</h2>
        <ol className="flex flex-col gap-1">
          {p.data.events.map((e, idx) => (
            <li key={idx}>{joined(' · ', status(e.status), e.by_name, when(e.at), e.reason)}</li>
          ))}
        </ol>
      </section>

      {next.length > 0 ? (
        <section className="flex flex-wrap gap-2">
          {next.map((to) => (
            <button key={to} type="button" disabled={p.busy} className={btn} onClick={() => choose(to)}>{s.moveTo.replace('{status}', status(to))}</button>
          ))}
        </section>
      ) : null}
      {pending ? (
        <section className="flex flex-wrap items-center gap-2 rounded-card bg-white p-3">
          <label className="flex items-center gap-2">{s.reason}
            <input aria-label={s.reason} className="min-h-tap rounded-image border border-chipBorder px-2" value={reason} onChange={(e) => { setReason(e.target.value); setReasonErr(false); }} />
          </label>
          <button type="button" disabled={p.busy} className="min-h-tap rounded-button bg-shopGreen px-3 font-semibold text-white disabled:opacity-40" onClick={confirm}>{s.confirm}</button>
          {reasonErr ? <p role="alert" className="font-semibold text-kumkum">{s.reasonNeeded}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
