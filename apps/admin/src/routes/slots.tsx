import { useState } from 'react';
import { t, type Lang } from '@sampath/shared';

export interface SlotRow { day: string; part: 'morning' | 'evening'; capacity: number; booked: number; closed: boolean }
export interface SlotsPageProps {
  lang: Lang;
  slots: SlotRow[];
  onSetCapacity: (day: string, part: 'morning' | 'evening', capacity: number) => void;
  onSetClosed: (day: string, part: 'morning' | 'evening', closed: boolean) => void;
}

function Row({ row, lang, onSetCapacity, onSetClosed }: { row: SlotRow; lang: Lang } & Pick<SlotsPageProps, 'onSetCapacity' | 'onSetClosed'>) {
  const s = t(lang).admin.slotsPage;
  const [value, setValue] = useState(String(row.capacity));
  const [error, setError] = useState(false);
  const part = row.part === 'morning' ? s.morning : s.evening;
  const tag = `${row.day} ${part}`;
  const btn = 'min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen';
  return (
    <tr>
      <td>{row.day}</td>
      <td>{part}</td>
      <td>
        <input aria-label={`${s.capacity} ${tag}`} type="number" min={0} className="min-h-tap w-24 rounded-image border border-chipBorder px-2"
          value={value} onChange={(e) => { setValue(e.target.value); setError(false); }} />
        <button type="button" className={btn} aria-label={`${s.save} ${tag}`} onClick={() => {
          const n = Number(value);
          if (!Number.isInteger(n) || n < row.booked) return setError(true);
          onSetCapacity(row.day, row.part, n);
        }}>{s.save}</button>
        {error ? <span role="alert" className="text-small text-kumkum">{s.belowBooked}</span> : null}
      </td>
      <td>{row.booked}</td>
      <td>
        {row.closed ? <span className="mr-2 text-kumkum">{s.closed}</span> : null}
        <button type="button" className={btn} aria-label={`${row.closed ? s.reopen : s.close} ${tag}`} onClick={() => onSetClosed(row.day, row.part, !row.closed)}>
          {row.closed ? s.reopen : s.close}
        </button>
      </td>
    </tr>
  );
}

export function SlotsPage({ lang, slots, onSetCapacity, onSetClosed }: SlotsPageProps) {
  const s = t(lang).admin.slotsPage;
  return (
    <section>
      <h1 className="text-title font-extrabold">{s.title}</h1>
      <table className="mt-3 w-full text-left">
        <thead><tr><th>{s.day}</th><th /><th>{s.capacity}</th><th>{s.booked}</th><th /></tr></thead>
        <tbody>{slots.map((r) => <Row key={`${r.day}-${r.part}`} row={r} lang={lang} onSetCapacity={onSetCapacity} onSetClosed={onSetClosed} />)}</tbody>
      </table>
    </section>
  );
}
