// Pure logic of the notify function (M13.2): who is told what. No Deno or network imports, so Vitest can test it.
export interface Recipient { user_id: string; role: 'customer' | 'rider' | string; lang: string; tokens: string[] }
export interface ClaimItem {
  outbox_id: number;
  kind: string;
  /** null for entries that belong to no order (the monthly reminder). */
  order: { id: number; kind: string; total: number | null; slot_day: string | null; slot_part: string | null } | null;
  list_name?: string | null;
  today: string;
  changes: number;
  rider_name: string | null;
  recipients: Recipient[];
}
export interface PushMessage { to: string; title: string; body: string; sound: 'default'; channelId: 'default'; data: { orderId: number | null; kind: string } }
export interface Ticket { status: 'ok' | 'error'; message?: string; details?: { error?: string } }
type Texts = Record<string, Record<string, unknown>>;

const KEYS: Record<string, string> = { placed: 'placed', packed: 'packed', run_assigned: 'runAssigned', out: 'out', returned: 'returned', delivered: 'delivered', priced: 'priced', monthly_reminder: 'monthlyReminder' };
/** Who may receive which event: the rider is told about a run, the customer about everything else. */
const AUDIENCE = (kind: string) => (kind === 'run_assigned' ? 'rider' : 'customer');

const rupees = (n: number | null): string => {
  if (n === null) return '';
  const whole = Number.isInteger(n);
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
};
const addDays = (iso: string, n: number): string => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function slotText(t: Record<string, unknown>, day: string | null, part: string | null, today: string): string {
  if (!day) return '';
  const dayWord = day === today ? String(t.today) : day === addDays(today, 1) ? String(t.tomorrow) : `${day.slice(8, 10)}-${day.slice(5, 7)}`;
  return part ? `${dayWord} ${String(t[part] ?? part)}` : dayWord;
}
const fill = (tpl: string, v: Record<string, string>) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k: string) => v[k] ?? '');

/** One message per token. No token, a wrong audience or an unknown event gives nothing. A token shared by two recipients is used once. */
export function buildMessages(item: ClaimItem, texts: Texts): PushMessage[] {
  const baseKey = KEYS[item.kind];
  if (!baseKey) return [];
  const key = item.kind === 'packed' && item.changes > 0 ? 'packedChanges' : baseKey;
  const seen = new Set<string>();
  const out: PushMessage[] = [];
  for (const r of item.recipients) {
    if (r.role !== AUDIENCE(item.kind)) continue;
    const t = (texts[r.lang] ?? texts.ta) as Record<string, unknown>;
    const msg = t[key] as { title: string; body: string } | undefined;
    if (!msg) continue;
    const o = item.order;
    const vars = {
      order: o ? String(o.id) : '',
      slot: slotText(t, o?.slot_day ?? null, o?.slot_part ?? null, item.today),
      total: rupees(o?.total ?? null),
      rider: item.rider_name ?? String(t.riderFallback ?? ''),
      name: item.list_name ?? '',
    };
    for (const to of r.tokens) {
      if (seen.has(to)) continue;
      seen.add(to);
      out.push({ to, title: fill(msg.title, vars), body: fill(msg.body, vars), sound: 'default', channelId: 'default', data: { orderId: item.order?.id ?? null, kind: item.kind } });
    }
  }
  return out;
}

export interface DeliverPorts {
  /** Posts one chunk to Expo and returns one ticket per message, in order. Throws if the request itself fails. */
  send(messages: PushMessage[]): Promise<Ticket[]>;
  dropTokens(tokens: string[]): Promise<void>;
}

/** Sends every message in chunks. One chunk or one token failing never stops the rest; tokens Expo says are dead are deleted. */
export async function deliver(items: ClaimItem[], texts: Texts, ports: DeliverPorts, chunk = 100): Promise<{ sent: number; failed: number; dropped: number }> {
  const all = items.flatMap((i) => buildMessages(i, texts));
  const res = { sent: 0, failed: 0, dropped: 0 };
  const dead: string[] = [];
  for (let i = 0; i < all.length; i += chunk) {
    const part = all.slice(i, i + chunk);
    try {
      const tickets = await ports.send(part);
      part.forEach((m, j) => {
        const tk = tickets[j];
        if (tk?.status === 'ok') res.sent++;
        else {
          res.failed++;
          if (tk?.details?.error === 'DeviceNotRegistered') dead.push(m.to);
        }
      });
    } catch {
      res.failed += part.length;
    }
  }
  if (dead.length > 0) {
    try { await ports.dropTokens(dead); res.dropped = dead.length; } catch { /* kept for the next time Expo says so */ }
  }
  return res;
}
