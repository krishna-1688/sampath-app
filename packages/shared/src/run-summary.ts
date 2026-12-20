import { fromPaise, toPaise } from './money';
import type { RunStop } from './rider-run';

export interface RunSummary {
  delivered: number;
  returned: number;
  open: number;
  upi: { count: number; amount: number };
  cash: { count: number; amount: number };
  collected: number;
  cashToHandOver: number;
  cashList: { order_id: number; name: string | null; village: string | null; amount: number }[];
  returnedList: { order_id: number; name: string | null; village: string | null; total: number }[];
}

/** End-of-run numbers for the rider (design R4). Money is added in paise. */
export function summarizeRun(stops: RunStop[]): RunSummary {
  let upiP = 0;
  let cashP = 0;
  let upiN = 0;
  let cashN = 0;
  const cashList: RunSummary['cashList'] = [];
  const returnedList: RunSummary['returnedList'] = [];
  for (const o of stops) {
    if (o.status === 'delivered') {
      if (o.paid_upi > 0) { upiP += toPaise(o.paid_upi); upiN++; }
      if (o.paid_cash > 0) { cashP += toPaise(o.paid_cash); cashN++; cashList.push({ order_id: o.order_id, name: o.name, village: o.village, amount: o.paid_cash }); }
    } else if (o.status === 'returned') {
      returnedList.push({ order_id: o.order_id, name: o.name, village: o.village, total: o.total });
    }
  }
  return {
    delivered: stops.filter((o) => o.status === 'delivered').length,
    returned: returnedList.length,
    open: stops.filter((o) => o.status === 'billed' || o.status === 'out').length,
    upi: { count: upiN, amount: fromPaise(upiP) },
    cash: { count: cashN, amount: fromPaise(cashP) },
    collected: fromPaise(upiP + cashP),
    cashToHandOver: fromPaise(cashP),
    cashList,
    returnedList,
  };
}
