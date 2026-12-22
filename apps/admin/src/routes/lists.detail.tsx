import { useState } from 'react';
import type { WaitingList } from '@sampath/api';
import { LIST_FREE_DELIVERY_FROM, LIST_MIN, LIST_TWO_PLACES_OVER, listChecks, parseAmount, rotate, rupees, t, waitingMinutes, type Lang } from '@sampath/shared';
import { orderTitle } from '../lib/who';

export interface SendBill { billNo: string; amount: number; itemCount: number; note: string | null; sendAnyway: boolean }
export interface ListDetailPageProps {
  lang: Lang;
  list: WaitingList;
  /** One viewable address per photo, in page order ('' when it could not be signed). */
  urls: string[];
  now: Date;
  busy: boolean;
  /** A ListError code from the server, or null. */
  error: string | null;
  errorDetail: string | undefined;
  done: { status: 'priced' | 'placed'; fee: number; places: number } | null;
  onSend: (b: SendBill) => void;
  backHref: string;
}

const btn = 'min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen';
const field = 'min-h-tap w-full rounded-image border border-chipBorder px-2';

/** Design A2: the photo on the left, the bill form on the right. The shop bills in its own software and types the result here (D-007). */
export function ListDetailPage(p: ListDetailPageProps) {
  const d = t(p.lang).admin.listDetail;
  const l = p.list;
  const name = l.customer_name ?? l.customer_phone ?? '';
  const [page, setPage] = useState(0);
  const [deg, setDeg] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [billNo, setBillNo] = useState('');
  const [amountText, setAmountText] = useState('');
  const [itemsText, setItemsText] = useState('');
  const [note, setNote] = useState('');
  const [anyway, setAnyway] = useState(false);
  const [local, setLocal] = useState<string | null>(null);

  const amount = parseAmount(amountText);
  const items = /^\d+$/.test(itemsText.trim()) ? Number(itemsText.trim()) : null;
  const checks = amount !== null ? listChecks(amount, items ?? 0) : null;
  const err = d.err as Record<string, string>;
  const code = local ?? p.error;
  const errText = code ? (err[code] ?? err.unknown)!.replace('{n}', p.errorDetail ?? '') : null;
  const url = p.urls[page] ?? '';
  const fmt = (n: number) => n.toLocaleString('en-IN');

  const send = () => {
    if (billNo.trim() === '') return setLocal('bill_no_required');
    if (amount === null) return setLocal('bad_amount');
    if (items === null || items < 1) return setLocal('bad_item_count');
    if (checks?.belowMin && !anyway) return setLocal('below_list_min');
    setLocal(null);
    p.onSend({ billNo: billNo.trim(), amount, itemCount: items, note: note.trim() === '' ? null : note.trim(), sendAnyway: anyway });
  };

  return (
    <div className="flex min-h-screen flex-col bg-bgPage">
      <header className="flex flex-wrap items-center gap-3 border-b border-chipBorder bg-white px-5 py-3">
        <a href={p.backHref} aria-label={d.backArrow} className="min-h-tap min-w-tap text-section">‹</a>
        <h1 className="text-section font-extrabold">{orderTitle(d.title, l.order_id, l.customer_name, l.village)}</h1>
        <span className="ml-auto rounded bg-tagYellowBg px-2 font-extrabold">{d.waiting.replace('{n}', String(waitingMinutes(l.created_at, p.now)))}</span>
        {l.customer_phone ? <a href={`tel:${l.customer_phone}`} aria-label={d.call.replace('{name}', name)} className={btn + ' flex items-center'}>{d.call.replace('{name}', name)}</a> : null}
      </header>

      <div className="grid flex-1" style={{ gridTemplateColumns: '450px minmax(0,1fr)' }}>
        <div className="flex flex-col gap-2 bg-black/80 p-2">
          <div className="flex items-center gap-1">
            {p.urls.map((_, i) => (
              <button key={i} type="button" className={`min-h-tap rounded px-3 font-bold ${i === page ? 'bg-white' : 'border border-white text-white'}`} onClick={() => setPage(i)}>{d.page.replace('{n}', String(i + 1))}</button>
            ))}
            <span className="ml-auto" />
            <button type="button" aria-label={d.rotate} className="min-h-tap min-w-tap rounded border border-white text-white" onClick={() => setDeg(rotate(deg))}>⟳</button>
            <button type="button" aria-label={d.zoomIn} className="min-h-tap min-w-tap rounded border border-white text-white" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>+</button>
            <button type="button" aria-label={d.zoomOut} className="min-h-tap min-w-tap rounded border border-white text-white" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>−</button>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto">
            {url === '' ? <p className="text-white">{d.noPhoto}</p> : (
              <img src={url} alt={d.page.replace('{n}', String(page + 1))} style={{ transform: `rotate(${deg}deg) scale(${zoom})`, maxWidth: '100%' }} />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 p-4">
          {l.note ? <p className="rounded-card bg-white p-3">{l.note}</p> : null}
          {l.customer_notes ? <p className="font-bold text-kumkum">{l.customer_notes}</p> : null}

          <section className="rounded-card bg-white p-3">
            <h2 className="font-extrabold">1 · {d.step1}</h2>
            <p className="text-small text-textMuted">{d.step1Help}</p>
          </section>

          <section className="flex flex-col gap-3 rounded-card bg-white p-3">
            <h2 className="font-extrabold">2 · {d.step2}</h2>
            <div className="grid gap-3" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
              <label className="flex flex-col">{d.billNo}<input aria-label={d.billNo} className={field} value={billNo} onChange={(e) => { setBillNo(e.target.value); setLocal(null); }} /></label>
              <label className="flex flex-col">{d.amount}<input aria-label={d.amount} inputMode="decimal" className={field} value={amountText} onChange={(e) => { setAmountText(e.target.value); setLocal(null); }} /></label>
              <label className="flex flex-col">{d.items}<input aria-label={d.items} inputMode="numeric" className={field} value={itemsText} onChange={(e) => { setItemsText(e.target.value); setLocal(null); }} /></label>
            </div>
            <div className="flex flex-wrap gap-4 text-small text-textMuted">
              {checks ? (checks.belowMin ? <b className="text-kumkum">{d.underMin.replace('{min}', String(LIST_MIN))}</b> : <span className="text-shopGreen"><span aria-hidden="true">✓ </span><span>{d.overMin.replace('{min}', String(LIST_MIN))}</span></span>) : null}
              {checks?.freeDelivery ? <span>{d.free}</span> : <span>{d.freeFrom.replace('{n}', fmt(LIST_FREE_DELIVERY_FROM))}</span>}
              {checks?.twoPlaces ? <b>{d.twoPlaces.replace('{n}', String(LIST_TWO_PLACES_OVER))}</b> : null}
            </div>
            {checks?.belowMin ? (
              <label className="flex min-h-tap items-center gap-2"><input type="checkbox" aria-label={d.sendAnyway} checked={anyway} onChange={(e) => setAnyway(e.target.checked)} />{d.sendAnyway}</label>
            ) : null}
            <label className="flex flex-col">{d.note.replace('{name}', name)}
              <textarea aria-label={d.note.replace('{name}', name)} rows={2} className="rounded-image border border-chipBorder p-2" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </section>

          <section role="region" aria-label={d.sees.replace('{name}', name)} className="flex items-center gap-3 rounded-card bg-tagGreenBg p-3">
            <div className="w-40 rounded-card bg-white p-2">
              <div className="text-small font-extrabold text-shopGreen">{d.sees.replace('{name}', name)}</div>
              <div className="font-extrabold">{d.ready}</div>
              {amount !== null ? <div className="text-section font-extrabold">{rupees(amount)}</div> : null}
              <div className="mt-1 rounded bg-shopGreen px-2 text-center text-small font-extrabold text-white">{d.approve}</div>
            </div>
            <p className="flex-1 text-small">{d.seesHelp}</p>
          </section>

          {errText ? <p role="alert" className="font-semibold text-kumkum">{errText}</p> : null}
          {p.done ? (
            <div className="flex items-center gap-3">
              <p className="font-bold text-shopGreen">{p.done.status === 'placed' ? d.sentPlaced : d.sent}</p>
              <a href={p.backHref} className={btn + ' flex items-center'}>{d.back}</a>
            </div>
          ) : null}
          <div className="mt-auto flex items-center gap-3">
            {l.customer_phone ? <a href={`tel:${l.customer_phone}`} className={btn + ' flex items-center'}>{d.cantRead.replace('{name}', name)}</a> : null}
            <span className="flex-1" />
            <button type="button" disabled={p.busy || !!p.done} className="min-h-tap rounded-button bg-shopGreen px-5 font-semibold text-white disabled:opacity-40" onClick={send}>{d.send.replace('{name}', name)}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
