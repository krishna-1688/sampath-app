import { useEffect, useState } from 'react';
import type { LiveRider } from '@sampath/api';
import { kmText, t, type Lang } from '@sampath/shared';
import { getCashService } from '../../boardService';
import { joined } from '../../lib/who';

const EVERY_MS = 15_000;

/** D-037: every rider who has orders out, where they are and how old that is. Nothing is shown while nobody is out. */
export function LiveRiders({ lang }: { lang: Lang }) {
  const s = t(lang).admin.live;
  const [riders, setRiders] = useState<LiveRider[]>([]);
  useEffect(() => {
    let open = true;
    const ask = async () => {
      const r = await getCashService()?.ridersLive().catch(() => null); // a failed answer keeps the last list
      if (open && r) setRiders(r);
    };
    void ask();
    const id = setInterval(() => void ask(), EVERY_MS);
    return () => { open = false; clearInterval(id); };
  }, []);
  if (riders.length === 0) return null;

  const link = 'inline-flex min-h-tap items-center rounded-button border border-shopGreen px-3 font-semibold text-shopGreen';
  const place = (r: LiveRider) => {
    if (!r.at) return s.noPlace;
    const min = Math.floor((r.seconds_ago ?? 0) / 60);
    return joined(' · ', r.km === null ? null : s.fromShop.replace('{d}', t(lang).riderStop.km.replace('{n}', kmText(r.km))), min > 0 ? s.minutesAgo.replace('{n}', String(min)) : s.now);
  };
  return (
    <section aria-label={s.title} className="mb-3 rounded-surface bg-white p-3">
      <h2 className="font-extrabold">{s.title}</h2>
      <ul>
        {riders.map((r) => {
          const who = r.name || r.phone || '';
          return (
            <li key={r.rider_id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="flex-1">
                <strong>{who}</strong>
                <span className="block text-small text-textMuted">{r.out === 1 ? s.order : s.orders.replace('{n}', String(r.out))}</span>
                <span className="block text-small text-textMuted">{place(r)}</span>
              </span>
              {r.at ? <a className={link} aria-label={`${s.openMap} ${who}`} href={`https://www.google.com/maps/search/?api=1&query=${r.at.lat},${r.at.lng}`} target="_blank" rel="noopener noreferrer">{s.openMap}</a> : null}
              {r.phone ? <a className={link} aria-label={`${s.call} ${who}`} href={`tel:${r.phone}`}>{s.call}</a> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
