// Rider actions that must not be lost at the door (ARCHITECTURE §9). Saved on the phone, sent in order, safe to send twice:
// each action has a key, a key already in the queue is ignored, and the server treats a repeat as a no-op.
export type ActionKind = 'record_payment' | 'fail_delivery';

export interface QueuedAction {
  key: string;
  kind: ActionKind;
  args: Record<string, unknown>;
  queuedAt: number;
}
export interface QueueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}
export interface FlushResult {
  sent: string[];
  /** What the server answered for each sent action, by key. */
  values: Record<string, unknown>;
  rejected: { action: QueuedAction; error: unknown }[];
  /** Keys that waited more than 24 hours before they went out. */
  late: string[];
  /** True when a network problem ended the flush early; the rest are still queued. */
  stopped: boolean;
}
export type SubmitResult = { state: 'sent'; value?: unknown } | { state: 'queued' } | { state: 'rejected'; error: unknown };

export const LATE_AFTER_MS = 24 * 3600_000;
const STORAGE_KEY = 'sampath.queue';
const REFUSED_KEY = 'sampath.queue.refused';

/**
 * A server answer that carries a database error code is final (not allowed, wrong status, bad amount): retrying cannot help.
 * No code means the request never got an answer (offline, timeout). An expired login (PGRST3xx) and server overload (53xxx, 57xxx) are retried.
 * So is a call that went out with no login at all (the token ran out while offline): the server says "permission denied" or "login_required".
 */
export function isPermanentError(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code;
  if (typeof code !== 'string' || code === '') return false;
  if (/permission denied|login_required/i.test(String((e as { message?: unknown }).message ?? ''))) return false;
  return !(code.startsWith('PGRST3') || code.startsWith('53') || code.startsWith('57'));
}

export function createOfflineQueue(opts: { storage: QueueStorage; run: (a: QueuedAction) => Promise<unknown>; now?: () => number }) {
  const now = opts.now ?? Date.now;
  let flushing: Promise<FlushResult> | null = null;
  /** Screens waiting for the answer to their own action right now. */
  const waiters = new Set<{ key: string; outcome: SubmitResult | null }>();

  async function read(name: string): Promise<QueuedAction[]> {
    try {
      const raw = await opts.storage.getItem(name);
      const v = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(v) ? (v as QueuedAction[]) : [];
    } catch {
      return [];
    }
  }
  const load = () => read(STORAGE_KEY);

  // Every change reads the saved list, changes it and saves it as one step. Two changes at once would otherwise
  // overwrite each other, and a payment taken while an older one was being sent would be gone.
  let last: Promise<unknown> = Promise.resolve();
  function change(name: string, fn: (items: QueuedAction[]) => QueuedAction[]): Promise<void> {
    const next = last.then(async () => opts.storage.setItem(name, JSON.stringify(fn(await read(name)))));
    last = next.catch(() => undefined);
    return next;
  }
  const addTo = (name: string, a: QueuedAction) => change(name, (items) => (items.some((x) => x.key === a.key) ? items : [...items, a]));

  const enqueue = (a: Omit<QueuedAction, 'queuedAt'>): Promise<void> => addTo(STORAGE_KEY, { ...a, queuedAt: now() });

  function flush(): Promise<FlushResult> {
    if (flushing) return flushing;
    flushing = (async () => {
      const result: FlushResult = { sent: [], values: {}, rejected: [], late: [], stopped: false };
      for (;;) {
        const a = (await load())[0]; // read again each time: an action may have been added meanwhile
        if (!a) break;
        let outcome: SubmitResult;
        try {
          const value = await opts.run(a);
          outcome = { state: 'sent', value };
          result.values[a.key] = value;
          result.sent.push(a.key);
          if (now() - a.queuedAt > LATE_AFTER_MS) result.late.push(a.key);
        } catch (error) {
          if (!isPermanentError(error)) { result.stopped = true; break; }
          outcome = { state: 'rejected', error };
          result.rejected.push({ action: a, error });
        }
        const waiting = [...waiters].filter((w) => w.key === a.key);
        // Nobody is looking at this one any more: keep the refusal until the rider has seen it.
        if (outcome.state === 'rejected' && waiting.length === 0) await addTo(REFUSED_KEY, a);
        await change(STORAGE_KEY, (items) => items.filter((x) => x.key !== a.key)); // after every action, so an app kill mid-flush never loses one
        for (const w of waiting) w.outcome = outcome;
      }
      return result;
    })().finally(() => { flushing = null; });
    return flushing;
  }

  /** Queue it, then try to send everything now. Without a network the action simply stays queued. */
  async function submit(a: Omit<QueuedAction, 'queuedAt'>): Promise<SubmitResult> {
    const me: { key: string; outcome: SubmitResult | null } = { key: a.key, outcome: null };
    waiters.add(me);
    try {
      await enqueue(a);
      // The flush we join may have been ending just as we were added: then flush once more.
      while (!me.outcome) if ((await flush()).stopped) break;
      return me.outcome ?? { state: 'queued' };
    } finally {
      waiters.delete(me);
    }
  }

  return { enqueue, flush, submit, list: load, refused: () => read(REFUSED_KEY), clearRefused: () => change(REFUSED_KEY, () => []) };
}
