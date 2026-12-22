import { useState } from 'react';
import type { PickOrderInfo } from '@sampath/api';
import { groupByShelf, lineState, needsSwap, pickProgress, rupees, t, type Lang, type PickLine } from '@sampath/shared';
import { orderTitle } from '../lib/who';

export interface PickPageProps {
  lang: Lang;
  order: PickOrderInfo | null;
  lines: PickLine[];
  /** 'load' | a PickError code | null */
  error: string | null;
  /** Variant ids with a call in flight. */
  busy: string[];
  canFinish: boolean;
  finished: boolean;
  onTick: (variantId: string) => void;
  onOut: (variantId: string, swapId: string | null) => void;
  onUndo: (variantId: string) => void;
  onStart: () => void;
  onFinish: () => void;
  onRetry: () => void;
}

const btn = 'min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen disabled:opacity-40';

function Row({ l, lang, rule, busy, p }: { l: PickLine; lang: Lang; rule: string | null; busy: boolean; p: PickPageProps }) {
  const s = t(lang).admin.pickPage;
  const [choosing, setChoosing] = useState(false);
  const state = lineState(l);
  const name = lang === 'ta' ? l.name_ta : l.name_en;
  const other = lang === 'ta' ? l.name_en : l.name_ta;

  const out = () => {
    if (needsSwap(l, rule)) return setChoosing(true);
    p.onOut(l.variant_id, null);
  };

  return (
    <li className="flex flex-col gap-2 rounded-card bg-white p-2">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-bold">{name}{l.size ? `, ${l.size}` : ''}</div>
          <div className="text-small text-textMuted">{other} · {rupees(l.price)}</div>
          {l.line_status === 'swap_wanted' ? <div className="text-small font-semibold text-kumkum">{s.swapWanted}</div> : null}
        </div>
        <div className="w-16 text-center text-section font-extrabold">{`× ${l.qty}`}</div>
        {state === 'todo' ? (
          <>
            <button type="button" disabled={busy} className={btn} onClick={out}>{s.outBtn}</button>
            <button type="button" disabled={busy} aria-label={s.tick.replace('{name}', l.name_en)} className="min-h-tap min-w-tap rounded-button border-2 border-shopGreen font-extrabold text-shopGreen disabled:opacity-40" onClick={() => p.onTick(l.variant_id)}>✓</button>
          </>
        ) : (
          <>
            <span className={state === 'picked' ? 'font-bold text-shopGreen' : state === 'out' ? 'rounded bg-tagRedBg px-2 font-extrabold text-kumkum' : 'font-bold'}>
              {state === 'picked' ? s.picked : state === 'out' ? s.outBadge : state === 'swapped' ? s.swapped : s.waiting}
            </span>
            <button type="button" disabled={busy} className={btn} onClick={() => p.onUndo(l.variant_id)}>{s.undo}</button>
          </>
        )}
      </div>
      {choosing && state === 'todo' ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-chipBorder pt-2">
          {l.alternatives.length === 0 ? <span className="text-textMuted">{s.noAlt}</span> : <span className="font-semibold">{s.swapPick}</span>}
          {l.alternatives.map((a) => (
            <button key={a.variant_id} type="button" className={btn} onClick={() => { setChoosing(false); p.onOut(l.variant_id, a.variant_id); }}>
              {(lang === 'ta' ? a.name_ta : a.name_en) + (a.size ? `, ${a.size}` : '')} · {rupees(a.price)}
            </button>
          ))}
        </div>
      ) : null}
    </li>
  );
}

/** Picking screen (design A3): lines by shelf, tick / out of stock / undo, the customer panel and "what the customer sees". */
export function PickPage(p: PickPageProps) {
  const { lang, order, lines } = p;
  const s = t(lang).admin.pickPage;
  const prog = pickProgress(lines);

  if (!order) {
    return (
      <div className="p-6">
        {p.error ? (
          <div role="alert" className="flex items-center gap-3"><span>{s.loadError}</span><button type="button" className={btn} onClick={p.onRetry}>{s.retry}</button></div>
        ) : null}
      </div>
    );
  }

  const rule = order.missing_rule;
  const title = orderTitle(s.title, order.id, order.customer_name, order.village);
  const pay = (s.pay as Record<string, string>)[order.pay_mode === 'cash' ? 'cod' : order.pay_mode ?? ''] ?? order.pay_mode ?? '';
  const ruleText = (s.rule as Record<string, string>)[rule ?? ''] ?? rule ?? '';

  return (
    <div className="flex flex-col bg-bgPage">
      <header className="flex items-center gap-4 border-b border-chipBorder bg-white px-5 py-3">
        <h1 className="text-section font-extrabold">{title}</h1>
        <span className="ml-auto font-extrabold">{s.progress.replace('{picked}', String(prog.picked + prog.out)).replace('{total}', String(prog.total))}</span>
      </header>
      {p.error && p.error !== 'load' ? <p role="alert" className="px-5 pt-2 font-semibold text-kumkum">{s.error}</p> : null}
      {p.error === 'load' ? <p role="alert" className="px-5 pt-2 font-semibold text-kumkum">{s.loadError} <button type="button" className={btn} onClick={p.onRetry}>{s.retry}</button></p> : null}

      <div className="grid flex-1 gap-4 p-5" style={{ gridTemplateColumns: 'minmax(0,1fr) 300px' }}>
        <section>
          {order.status === 'placed' ? (
            <button type="button" className="min-h-tap rounded-button bg-shopGreen px-4 font-semibold text-white" onClick={p.onStart}>{s.start}</button>
          ) : (
            <>
              <div className="mb-1 text-small text-textMuted">{s.sorted}</div>
              <ul className="flex flex-col gap-2">
                {groupByShelf(lines).map((g) => (
                  <li key={g.shelf ?? '_'} className="list-none">
                    <h3 className="flex justify-between px-1 pt-2 text-small font-extrabold tracking-wide text-textMuted">
                      <span>{g.shelf ? s.shelf.replace('{shelf}', g.shelf) : s.noShelf}</span>
                      <span>{s.shelfDone.replace('{done}', String(g.done)).replace('{total}', String(g.total))}{g.out ? ` · ${s.shelfOut.replace('{n}', String(g.out))}` : ''}</span>
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {g.lines.map((l) => <Row key={l.variant_id} l={l} lang={lang} rule={rule} busy={p.busy.includes(l.variant_id)} p={p} />)}
                    </ul>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <aside className="flex flex-col gap-3">
          <section className="rounded-card bg-white p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold">{order.customer_name ?? order.customer_phone}</h2>
              {order.customer_phone ? <a href={`tel:${order.customer_phone}`} className="min-h-tap rounded-button border border-shopGreen px-3 py-2 font-semibold text-shopGreen">{s.call}</a> : null}
            </div>
            <dl className="mt-2 grid gap-1 text-small" style={{ gridTemplateColumns: 'auto 1fr' }}>
              <dt className="text-textMuted">{s.ifOut}</dt><dd className="font-bold">{ruleText}</dd>
              <dt className="text-textMuted">{s.pays}</dt><dd>{pay}</dd>
              {order.note || order.customer_notes ? (<><dt className="text-textMuted">{s.note}</dt><dd>{`"${order.note ?? order.customer_notes}"`}</dd></>) : null}
            </dl>
          </section>
          <section className="rounded-card bg-white p-3" aria-label={s.sees}>
            <h2 className="font-extrabold">{s.sees}</h2>
            <p>{s.seesPicked.replace('{n}', String(prog.picked))}</p>
            <p>{s.seesOut.replace('{n}', String(prog.out))}</p>
          </section>
          {order.status !== 'placed' ? (
            <>
              <button type="button" disabled={!p.canFinish || p.finished} className="min-h-tap rounded-button bg-shopGreen px-4 font-semibold text-white disabled:opacity-40" onClick={p.onFinish}>{s.done}</button>
              {!p.canFinish ? <p className="text-small text-textMuted">{s.doneHelp}</p> : null}
              {p.finished ? <p className="font-semibold text-shopGreen">{s.next}</p> : null}
            </>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
