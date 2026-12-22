import { useState } from 'react';
import type { FoundCustomer, Item, Quote, SlotOption } from '@sampath/api';
import { rupees, t, type Lang } from '@sampath/shared';
import { joined } from '../lib/who';

type Slot = { day: string; part: 'morning' | 'evening' };
export interface NewOrderPageProps {
  lang: Lang;
  customer: FoundCustomer | null;
  notFound: boolean;
  blocked: boolean;
  addressId: string | null;
  results: Item[];
  lines: { variant_id: string; qty: number }[];
  /** variant id to a display name, for the lines list */
  names: Record<string, string>;
  quote: Pick<Quote, 'subtotal' | 'delivery_fee' | 'total' | 'below_min' | 'min_order'> | null;
  slots: SlotOption[];
  slot: Slot | undefined;
  missingRule: 'call' | 'replace' | 'remove';
  payMode: 'cash' | 'upi';
  placed: { order_id: number; total: number } | null;
  error: string | null;
  busy: boolean;
  canPlace: boolean;
  onLookup: (phone: string) => void;
  onAddress: (id: string) => void;
  onSearch: (q: string) => void;
  onQty: (variantId: string, qty: number) => void;
  onSlot: (s: Slot | undefined) => void;
  onMissing: (r: 'call' | 'replace' | 'remove') => void;
  onPay: (m: 'cash' | 'upi') => void;
  onPlace: () => void;
  onReset: () => void;
}

const btn = 'min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen disabled:opacity-40';
const input = 'min-h-tap rounded-image border border-chipBorder px-2';

/** New phone order (M9.3): same quote, slot and place rules as the app, because the server does all of it. */
export function NewOrderPage(p: NewOrderPageProps) {
  const s = t(p.lang).admin.newOrder;
  const rulesS = t(p.lang).admin.orderDetail.rules;
  const [phone, setPhone] = useState('');
  const [q, setQ] = useState('');
  const qtyOf = (v: string) => p.lines.find((l) => l.variant_id === v)?.qty ?? 0;
  const nm = (i: Item, size: string) => `${p.lang === 'ta' ? i.name_ta : i.name_en}, ${size}`;
  const errText = p.error ? ((s.err as Record<string, string>)[p.error] ?? s.err.unknown) : null;
  const slotLabel = (o: SlotOption) => `${o.day} ${o.part}${o.closed ? ` · ${s.slotClosed}` : o.full ? ` · ${s.slotFull}` : ` · ${o.left}`}`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3 p-5">
      <h1 className="text-section font-extrabold">{s.title}</h1>

      {p.placed ? (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4">
          <p className="font-extrabold text-shopGreen">{s.placed.replace('{id}', String(p.placed.order_id)).replace('{total}', rupees(p.placed.total))}</p>
          <div className="flex gap-2">
            <a href={`/orders/${p.placed.order_id}`} className={btn + ' flex items-center'}>{s.view}</a>
            <button type="button" className={btn} onClick={p.onReset}>{s.again}</button>
          </div>
        </section>
      ) : (
        <>
          <section className="flex flex-wrap items-end gap-2 rounded-card bg-white p-3">
            <label className="flex flex-col">{s.phone}
              <input aria-label={s.phone} inputMode="tel" className={input} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <button type="button" className={btn} onClick={() => p.onLookup(phone)}>{s.find}</button>
          </section>
          {p.notFound ? <p role="alert" className="font-semibold text-kumkum">{s.notFound}</p> : null}

          {p.customer ? (
            <>
              <section className="rounded-card bg-white p-3">
                <h2 className="font-extrabold">{joined(' · ', p.customer.name, p.customer.phone)}</h2>
                {p.customer.notes ? <p className="font-semibold text-kumkum">{p.customer.notes}</p> : null}
                {p.blocked ? <p className="font-bold text-kumkum">{s.blocked}</p> : null}
                {p.customer.addresses.length === 0 ? <p>{s.noAddress}</p> : (
                  <div role="radiogroup" aria-label={s.address} className="mt-1 flex flex-col gap-1">
                    {p.customer.addresses.map((a) => {
                      const label = [a.label, a.village, a.landmark].filter(Boolean).join(', ');
                      return (
                        <label key={a.id} className="flex min-h-tap items-center gap-2">
                          <input type="radio" name="address" aria-label={label} checked={p.addressId === a.id} onChange={() => p.onAddress(a.id)} />{label}
                        </label>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="rounded-card bg-white p-3">
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex flex-col">{s.search}
                    <input aria-label={s.search} className={input} value={q} onChange={(e) => setQ(e.target.value)} />
                  </label>
                  <button type="button" className={btn} onClick={() => p.onSearch(q)}>{s.searchBtn}</button>
                </div>
                <ul className="mt-2 flex flex-col gap-1">
                  {p.results.flatMap((i) => i.variants.map((v) => (
                    <li key={v.id} className="flex items-center gap-2">
                      <span className="flex-1">{nm(i, v.size)} · {rupees(v.price)}</span>
                      <button type="button" disabled={!v.available || !i.available} aria-label={s.add.replace('{name}', nm(i, v.size))} className={btn} onClick={() => p.onQty(v.id, qtyOf(v.id) + 1)}>+</button>
                    </li>
                  )))}
                </ul>
              </section>

              <section role="region" aria-label={s.lines} className="rounded-card bg-white p-3">
                <h2 className="font-extrabold">{s.lines}</h2>
                <ul className="flex flex-col gap-1">
                  {p.lines.map((l) => {
                    const name = p.names[l.variant_id] ?? l.variant_id;
                    return (
                      <li key={l.variant_id} className="flex items-center gap-2">
                        <span className="flex-1">{name}</span>
                        <button type="button" aria-label={s.remove.replace('{name}', name)} className={btn} onClick={() => p.onQty(l.variant_id, l.qty - 1)}>−</button>
                        <span className="w-8 text-center font-bold">{l.qty}</span>
                        <button type="button" aria-label={s.add.replace('{name}', name)} className={btn} onClick={() => p.onQty(l.variant_id, l.qty + 1)}>+</button>
                      </li>
                    );
                  })}
                </ul>
                {p.quote ? (
                  <dl className="mt-2 grid gap-1" style={{ gridTemplateColumns: 'auto 1fr' }}>
                    <dt>{s.subtotal}</dt><dd>{rupees(p.quote.subtotal)}</dd>
                    <dt>{s.fee}</dt><dd>{rupees(p.quote.delivery_fee)}</dd>
                    <dt className="font-bold">{s.total}</dt><dd className="font-bold">{rupees(p.quote.total)}</dd>
                  </dl>
                ) : null}
                {p.quote?.below_min ? <p className="font-semibold text-kumkum">{s.belowMin.replace('{n}', String(p.quote.min_order))}</p> : null}
              </section>

              <section className="flex flex-wrap gap-3 rounded-card bg-white p-3">
                <label className="flex flex-col">{s.slot}
                  <select aria-label={s.slot} className={input} value={p.slot ? `${p.slot.day}|${p.slot.part}` : ''}
                    onChange={(e) => { const [day, part] = e.target.value.split('|'); p.onSlot(e.target.value === '' ? undefined : { day: day!, part: part as 'morning' | 'evening' }); }}>
                    <option value="">{s.slotAuto}</option>
                    {p.slots.map((o) => <option key={`${o.day}|${o.part}`} value={`${o.day}|${o.part}`} disabled={o.full || o.closed}>{slotLabel(o)}</option>)}
                  </select>
                </label>
                <label className="flex flex-col">{s.missing}
                  <select aria-label={s.missing} className={input} value={p.missingRule} onChange={(e) => p.onMissing(e.target.value as 'call' | 'replace' | 'remove')}>
                    {(['call', 'replace', 'remove'] as const).map((r) => <option key={r} value={r}>{rulesS[r]}</option>)}
                  </select>
                </label>
                <label className="flex flex-col">{s.pay}
                  <select aria-label={s.pay} className={input} value={p.payMode} onChange={(e) => p.onPay(e.target.value as 'cash' | 'upi')}>
                    <option value="cash">{s.cash}</option>
                    <option value="upi">{s.upi}</option>
                  </select>
                </label>
              </section>

              {errText ? <p role="alert" className="font-semibold text-kumkum">{errText}</p> : null}
              <button type="button" disabled={!p.canPlace || p.busy} className="min-h-tap rounded-button bg-shopGreen px-4 font-semibold text-white disabled:opacity-40" onClick={p.onPlace}>{s.place}</button>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
