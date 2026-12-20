import { useEffect, useState } from 'react';
import { createRoute } from '@tanstack/react-router';
import type { Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { BoardPage } from './board';
import { useBoard } from '../features/board/useBoard';
import { playNewOrderSound } from '../features/board/sound';
import { getBoardService, getBoardSubscribe } from '../boardService';

const istToday = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
const NO_SERVICE = { boardDay: () => Promise.reject(new Error('board service not configured')) };
const NO_SUBSCRIBE = () => () => {};

// The Today board (M9.1). The clock ticks each minute so "LOCKED AT 1 PM" appears on time.
export function IndexPage({ lang = 'ta' }: { lang?: Lang }) {
  const [now, setNow] = useState(() => new Date());
  const [day, setDay] = useState(() => istToday(new Date()));
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);
  const board = useBoard({ api: getBoardService() ?? NO_SERVICE, day, subscribe: getBoardSubscribe() ?? NO_SUBSCRIBE, playSound: playNewOrderSound });
  return <BoardPage lang={lang} day={day} now={now} data={board.data} error={board.error} onDay={setDay} onRetry={() => void board.reload()} onBillLists={() => { /* Lists to bill opens in M11.4 */ }} />;
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <IndexPage /> });
