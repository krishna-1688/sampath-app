export interface PickAlternative { variant_id: string; name_en: string; name_ta: string; size: string | null; price: number }
export interface PickLine {
  variant_id: string;
  name_en: string;
  name_ta: string;
  size: string | null;
  shelf: string | null;
  qty: number;
  picked_qty: number | null;
  line_status: string;
  price: number;
  swap_id: string | null;
  alternatives: PickAlternative[];
}
export type LineState = 'todo' | 'picked' | 'out' | 'swapped' | 'waiting';

export function lineState(l: PickLine): LineState {
  if (l.line_status === 'missing') return 'out';
  if (l.line_status === 'swapped') return 'swapped';
  if (l.line_status === 'waiting_customer') return 'waiting';
  return l.picked_qty == null ? 'todo' : 'picked';
}

export interface ShelfGroup { shelf: string | null; lines: PickLine[]; done: number; total: number; out: number }

/** The server sends lines already ordered by shelf; this keeps that order and puts lines with no shelf at the end. */
export function groupByShelf(lines: PickLine[]): ShelfGroup[] {
  const groups: ShelfGroup[] = [];
  for (const l of lines) {
    let g = groups.find((x) => x.shelf === l.shelf);
    if (!g) { g = { shelf: l.shelf, lines: [], done: 0, total: 0, out: 0 }; groups.push(g); }
    g.lines.push(l);
  }
  for (const g of groups) {
    g.total = g.lines.length;
    g.done = g.lines.filter((l) => { const s = lineState(l); return s === 'picked' || s === 'out' || s === 'swapped'; }).length;
    g.out = g.lines.filter((l) => lineState(l) === 'out').length;
  }
  return groups.sort((a, b) => (a.shelf === null ? 1 : 0) - (b.shelf === null ? 1 : 0));
}

export function pickProgress(lines: PickLine[]) {
  const n = (s: LineState) => lines.filter((l) => lineState(l) === s).length;
  return { picked: n('picked') + n('swapped'), out: n('out'), todo: n('todo'), waiting: n('waiting'), total: lines.length };
}

/** Done picking needs every line picked, out of stock or swapped. A line still waiting for the customer's answer blocks it. */
export const canFinish = (lines: PickLine[]): boolean => lines.length > 0 && lines.every((l) => ['picked', 'out', 'swapped'].includes(lineState(l)));

/** Marking this line out of stock needs a swap chosen: the order's rule is replace, or the customer asked for a similar item. */
export const needsSwap = (l: PickLine, rule: string | null): boolean => rule === 'replace' || l.line_status === 'swap_wanted';
