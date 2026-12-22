import { BOARD_COLUMNS, badgesFor, colors, eveningLocked, fillPct, groupBoard, rupees, t, tags, type BoardOrder, type Lang } from '@sampath/shared';
import { useState } from 'react';
import type { RiderOption } from '@sampath/api';
import type { BoardData } from '../features/board/useBoard';

export interface BoardActions {
  selected: number[];
  onToggle: (id: number) => void;
  onEnterBill: (o: BoardOrder) => void;
  riders: RiderOption[];
  onAssign: (riderId: string) => void;
  assignNote: string | null;
}

export interface BoardPageProps {
  lang: Lang;
  /** The day shown, YYYY-MM-DD (IST). Today and Tomorrow buttons are relative to `now`. */
  day: string;
  now: Date;
  data: BoardData | null;
  error: boolean;
  onDay: (day: string) => void;
  onRetry: () => void;
  onBillLists: () => void;
  /** Billing and owner only. Without it the board is read-only. */
  actions?: BoardActions;
  /** Where a placed or picking card opens the picking screen. */
  pickHref?: (o: BoardOrder) => string;
  /** Where a card opens the full order page. */
  detailHref?: (o: BoardOrder) => string;
}

const SHOWN = 3;
const istDay = (d: Date, plus = 0) => new Date(d.getTime() + 330 * 60_000 + plus * 86_400_000).toISOString().slice(0, 10);
const BADGE_STYLE: Record<string, { bg: string; fg: string }> = { PHONE: tags.phone, LIST: tags.swapped, '1ST ORDER': tags.full, CASH: { bg: colors.chipBg, fg: colors.textMuted }, UPI: tags.free };

function Card({ o, lang, actions, pickHref, detailHref }: { o: BoardOrder; lang: Lang; actions?: BoardActions; pickHref?: (o: BoardOrder) => string; detailHref?: (o: BoardOrder) => string }) {
  const s = t(lang).admin.boardPage;
  const rider = o.rider_id ? actions?.riders.find((r) => r.id === o.rider_id)?.name : null;
  return (
    <div data-card className="rounded-image bg-white p-2 text-small shadow-sm">
      <div className="flex justify-between font-bold"><span>{`#${o.id}`}</span><span>{rupees(o.total)}</span></div>
      <div>{o.customer_name ? <b>{o.customer_name}</b> : null}{o.customer_name && o.village ? ' · ' : null}{o.village}</div>
      <div className="text-textMuted">{s.items.replace('{n}', String(o.items))}</div>
      {o.bill_no ? <div>{o.bill_no}</div> : null}
      {rider ? <div className="font-semibold text-shopGreen">{`${t(lang).admin.orderDetail.rider}: ${rider}`}</div> : null}
      {o.bill_flag ? <div className="font-bold text-kumkum">{s.flagged}</div> : null}
      {detailHref ? <a href={detailHref(o)} aria-label={`${s.openOrder} #${o.id}`} className="mt-1 block text-small font-semibold text-shopGreen underline">{s.openOrder}</a> : null}
      {pickHref && (o.status === 'placed' || o.status === 'picking') ? (
        <a href={pickHref(o)} aria-label={`${s.pickLink} #${o.id}`} className="mt-1 flex min-h-tap items-center justify-center rounded-button border border-shopGreen font-semibold text-shopGreen">{s.pickLink}</a>
      ) : null}
      {actions && o.status === 'billed' ? (
        <label className="mt-1 flex min-h-tap items-center gap-2"><input type="checkbox" aria-label={`${s.assign.select} #${o.id}`} checked={actions.selected.includes(o.id)} onChange={() => actions.onToggle(o.id)} />{s.assign.select}</label>
      ) : null}
      {actions && o.status === 'packed' ? (
        <button type="button" aria-label={`${s.enterBill} #${o.id}`} className="mt-1 min-h-tap w-full rounded-button bg-shopGreen px-2 font-semibold text-white" onClick={() => actions.onEnterBill(o)}>{s.enterBill}</button>
      ) : null}
      <div className="mt-1 flex flex-wrap gap-1">
        {badgesFor(o).map((b) => <span key={b} className="rounded-tag px-1.5 py-0.5 text-[11px] font-bold" style={{ background: BADGE_STYLE[b]?.bg, color: BADGE_STYLE[b]?.fg }}>{b}</span>)}
      </div>
    </div>
  );
}

function AssignBar({ lang, actions }: { lang: Lang; actions: BoardActions }) {
  const s = t(lang).admin.boardPage;
  const [rider, setRider] = useState('');
  return (
    <div className="mt-3 flex items-center gap-3 rounded-image bg-white p-3 shadow-sm">
      {actions.selected.length > 0 ? <b>{s.assign.selected.replace('{n}', String(actions.selected.length))}</b> : null}
      {actions.selected.length > 0 ? (
        <>
          <select aria-label={s.assign.pick} className="min-h-tap rounded-image border border-chipBorder px-2" value={rider} onChange={(e) => setRider(e.target.value)}>
            <option value="">{s.assign.pick}</option>
            {actions.riders.map((r) => <option key={r.id} value={r.id}>{r.name ?? r.id}</option>)}
          </select>
          <button type="button" disabled={rider === ''} className="min-h-tap rounded-button bg-shopGreen px-3 font-semibold text-white disabled:opacity-40" onClick={() => actions.onAssign(rider)}>{s.assign.button}</button>
        </>
      ) : null}
      {actions.assignNote ? <span role="status">{actions.assignNote}</span> : null}
    </div>
  );
}

export function BoardPage({ lang, day, now, data, error, onDay, onRetry, onBillLists, actions, pickHref, detailHref }: BoardPageProps) {
  const s = t(lang).admin.boardPage;
  const [open, setOpen] = useState<string[]>([]); // columns shown in full, as "evening-placed"
  const lanes = groupBoard(data?.orders ?? []);
  const today = istDay(now);
  const tab = (label: string, d: string) => (
    <button type="button" aria-pressed={day === d} className={`min-h-tap rounded-button border border-shopGreen px-3 font-semibold ${day === d ? 'bg-shopGreen text-white' : 'text-shopGreen'}`} onClick={() => onDay(d)}>{label}</button>
  );
  return (
    <section>
      <header className="flex items-center gap-3">
        <h1 className="text-title font-extrabold">{s.title}</h1>
        <span className="text-textMuted">{day}</span>
        <div className="ml-auto flex gap-2">{tab(s.today, today)}{tab(s.tomorrow, istDay(now, 1))}</div>
      </header>

      {error ? (
        <div className="mt-3"><p>{s.loadError}</p><button type="button" className="min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen" onClick={onRetry}>{s.retry}</button></div>
      ) : null}

      {data && data.lists_waiting.count > 0 ? (
        <div className="mt-3 flex items-center gap-3 rounded-image p-3" style={{ background: tags.swapped.bg }} role="status">
          <span className="flex-1"><b>{s.listsWaiting.replace('{n}', String(data.lists_waiting.count))}</b></span>
          <button type="button" className="min-h-tap rounded-button bg-shopGreen px-3 font-semibold text-white" onClick={onBillLists}>{s.billNow}</button>
        </div>
      ) : null}

      {actions && (actions.selected.length > 0 || actions.assignNote) ? <AssignBar lang={lang} actions={actions} /> : null}

      {data ? (['morning', 'evening'] as const).map((part) => {
        const slot = data.slots.find((x) => x.part === part);
        const locked = part === 'evening' && eveningLocked(now, day);
        return (
          <section key={part} aria-label={part === 'morning' ? s.morning : s.evening} className="mt-3 rounded-card bg-chipBg p-3">
            <div className="mb-2 flex items-center gap-3">
              <h2 className="text-section font-extrabold">{part === 'morning' ? s.morning : s.evening}</h2>
              <span className="text-small text-textMuted">{part === 'morning' ? s.morningTime : s.eveningTime}</span>
              {locked ? <span className="rounded-tag bg-text px-2 py-0.5 text-[11px] font-bold text-white">{s.locked}</span> : null}
              {slot ? (
                <div className="ml-auto flex items-center gap-2 text-small">
                  <span>{s.booked.replace('{booked}', String(slot.booked)).replace('{cap}', String(slot.capacity))}</span>
                  <span aria-hidden className="h-2 w-28 overflow-hidden rounded-full bg-chipBorder"><span className="block h-full bg-shopGreen" style={{ width: `${fillPct(slot.booked, slot.capacity)}%` }} /></span>
                </div>
              ) : null}
            </div>
            <div className="grid grid-cols-6 gap-2">
              {BOARD_COLUMNS.map((c) => {
                const cards = lanes[part][c];
                const all = open.includes(`${part}-${c}`);
                return (
                  <div key={c} role="group" aria-label={s.col[c]}>
                    <div className="mb-1 flex justify-between text-[11px] font-bold tracking-wide text-textMuted"><span>{s.col[c]}</span><span data-testid="count">{cards.length}</span></div>
                    <div className="flex flex-col gap-1.5">
                      {cards.length === 0 ? <div className="rounded-image border border-dashed border-chipBorder p-2 text-center text-small text-textMuted">{s.none}</div> : null}
                      {(all ? cards : cards.slice(0, SHOWN)).map((o) => <Card key={o.id} o={o} lang={lang} actions={actions} pickHref={pickHref} detailHref={detailHref} />)}
                      {cards.length > SHOWN && !all ? <button type="button" className="min-h-tap text-center text-small font-bold text-shopGreen" onClick={() => setOpen((x) => [...x, `${part}-${c}`])}>{s.more.replace('{n}', String(cards.length - SHOWN))}</button> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      }) : null}
    </section>
  );
}
