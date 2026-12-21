import { useEffect, useState } from 'react';
import { createRoute } from '@tanstack/react-router';
import { t, type Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { BoardPage } from './board';
import { useBoard } from '../features/board/useBoard';
import { playNewOrderSound } from '../features/board/sound';
import { RecordBill } from '../features/board/RecordBill';
import { useStaffActions } from '../features/board/useStaffActions';
import { getBoardService, getBoardSubscribe, getStaffService } from '../boardService';
import { useSession } from '../auth/session';

const istToday = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
const NO_SERVICE = { boardDay: () => Promise.reject(new Error('board service not configured')) };
const NO_SUBSCRIBE = () => () => {};
const NO_STAFF = { recordBill: () => Promise.reject(new Error('no service')), assignRiders: () => Promise.reject(new Error('no service')), ridersList: () => Promise.resolve([]) };

// The Today board (M9.1). The clock ticks each minute so "LOCKED AT 1 PM" appears on time.
export function IndexPage({ lang = 'ta' }: { lang?: Lang }) {
  const [now, setNow] = useState(() => new Date());
  const [day, setDay] = useState(() => istToday(new Date()));
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);
  const board = useBoard({ api: getBoardService() ?? NO_SERVICE, day, subscribe: getBoardSubscribe() ?? NO_SUBSCRIBE, playSound: playNewOrderSound });
  const role = useSession()?.role;
  const b = t(lang).admin.boardPage;
  const staff = useStaffActions({ api: getStaffService() ?? NO_STAFF, reload: () => void board.reload(), enabled: role === 'billing' || role === 'owner',
    labels: { assigned: (n) => b.assign.done.replace('{n}', String(n)), assignFailed: b.assign.err } });
  return (
    <>
      <BoardPage detailHref={(o) => `/orders/${o.id}`} pickHref={(o) => `/pick/${o.id}`} lang={lang} day={day} now={now} data={board.data} error={board.error} onDay={setDay} onRetry={() => void board.reload()} onBillLists={() => { /* Lists to bill opens in M11.4 */ }}
        actions={staff.enabled ? { selected: staff.selected, onToggle: staff.toggle, onEnterBill: staff.openBill, riders: staff.riders, onAssign: (r) => void staff.assign(r), assignNote: staff.assignNote } : undefined} />
      {staff.billing ? (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <RecordBill lang={lang} orderId={staff.billing.id} customer={staff.billing.customer_name} estimate={staff.billing.total} error={staff.billError?.code ?? null} other={staff.billError?.other}
            busy={staff.busy} onSubmit={(n, a, note) => void staff.submitBill(n, a, note)} onClose={staff.closeBill} />
        </div>
      ) : null}
    </>
  );
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <IndexPage /> });
