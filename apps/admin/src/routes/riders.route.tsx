import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoute } from '@tanstack/react-router';
import { CashError, type CashDayRow } from '@sampath/api';
import { istDate, type Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { RidersPage } from './riders';
import { getCashService } from '../boardService';
import { useLang } from '../lang';
import { LiveRiders } from '../features/live/LiveRiders';

/** Riders and cash (M12.5): what each rider should hand over for a day, and recording that it was counted. Owner only (guard and RPC). */
export function RidersRoute({ lang: given, now }: { lang?: Lang; now?: Date }) {
  const lang = useLang(given);
  const [day, setDay] = useState(() => istDate(now ?? new Date()));
  const [rows, setRows] = useState<CashDayRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(0);

  const load = useCallback(async () => {
    const mine = ++asked.current; // only the newest question may answer
    try {
      const api = getCashService();
      if (!api) throw new Error('no service');
      const r = await api.riderCashDay(day);
      if (mine === asked.current) setRows(r);
      return true;
    } catch {
      if (mine === asked.current) { setRows(null); setError('load'); }
      return false;
    }
  }, [day]);
  useEffect(() => { setRows(null); setError(null); void load(); }, [load]);

  const settle = async (riderId: string, received: number, note: string | null) => {
    try {
      await getCashService()?.settle(riderId, day, received, note);
      setError(null);
      await load();
    } catch (e) {
      const code = e instanceof CashError ? e.code : 'unknown';
      if (code === 'already_settled') await load(); // somebody else counted it: show their numbers
      setError(code);
    }
  };
  return (
    <>
      <LiveRiders lang={lang} />
      <RidersPage lang={lang} day={day} rows={rows} error={error} onDay={(d) => { if (d) setDay(d); }} onSettle={(id, n, note) => void settle(id, n, note)} />
    </>
  );
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/riders', component: () => <RidersRoute /> });
