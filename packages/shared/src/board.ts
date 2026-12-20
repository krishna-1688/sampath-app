export const BOARD_COLUMNS = ['placed', 'picking', 'packed', 'billed', 'out', 'delivered'] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

export interface BoardOrder {
  id: number;
  status: string;
  slot_part: 'morning' | 'evening';
  kind: string;
  source: string;
  pay_mode: string | null;
  total: number;
  bill_no: string | null;
  bill_flag: boolean;
  rider_id: string | null;
  customer_name: string | null;
  village: string | null;
  items: number;
  first_order: boolean;
  created_at: string;
}
export type BoardLanes = Record<'morning' | 'evening', Record<BoardColumn, BoardOrder[]>>;

/** Orders by slot lane and status column, oldest first. Statuses with no column (returned, list_received) are not cards here. */
export function groupBoard(orders: BoardOrder[]): BoardLanes {
  const empty = () => Object.fromEntries(BOARD_COLUMNS.map((c) => [c, [] as BoardOrder[]])) as Record<BoardColumn, BoardOrder[]>;
  const lanes: BoardLanes = { morning: empty(), evening: empty() };
  for (const o of [...orders].sort((a, b) => a.id - b.id)) {
    if ((BOARD_COLUMNS as readonly string[]).includes(o.status) && (o.slot_part === 'morning' || o.slot_part === 'evening')) lanes[o.slot_part][o.status as BoardColumn].push(o);
  }
  return lanes;
}

export type Badge = 'PHONE' | 'LIST' | '1ST ORDER' | 'CASH' | 'UPI';
export function badgesFor(o: BoardOrder): Badge[] {
  const b: Badge[] = [];
  if (o.kind === 'phone' || o.source === 'phone') b.push('PHONE');
  if (o.kind === 'list') b.push('LIST');
  if (o.first_order) b.push('1ST ORDER');
  b.push(o.pay_mode === 'upi' ? 'UPI' : 'CASH');
  return b;
}

/** "Locked at 1 PM": the evening slot takes no new orders from 13:00 IST on its own day (same cutoff as nextSlot). */
export function eveningLocked(now: Date, boardDay: string): boolean {
  const ist = new Date(now.getTime() + 330 * 60_000);
  const today = ist.toISOString().slice(0, 10);
  if (boardDay < today) return true;
  if (boardDay > today) return false;
  return ist.getUTCHours() * 60 + ist.getUTCMinutes() >= 13 * 60;
}

export const fillPct = (booked: number, capacity: number): number => (capacity <= 0 ? 0 : Math.min(100, Math.round((booked / capacity) * 100)));
