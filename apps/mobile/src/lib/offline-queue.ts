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

/**
 * A server answer that carries a database error code is final (not allowed, wrong status, bad amount): retrying cannot help.
 * No code means the request never got an answer (offline, timeout). An expired login (PGRST3xx) and server overload (53xxx, 57xxx) are retried.
 */
export function isPermanentError(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code;
  if (typeof code !== 'string' || code === '') return false;
  return !(code.startsWith('PGRST3') || code.startsWith('53') || code.startsWith('57'));
}

export function createOfflineQueue(opts: { storage: QueueStorage; run: (a: QueuedAction) => Promise<unknown>; now?: () => number }) {
  const now = opts.now ?? Date.now;
  let flushing: Promise<FlushResult> | null = null;

  async function load(): Promise<QueuedAction[]> {
    try {
      const raw = await opts.storage.getItem(STORAGE_KEY);
      const v = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(v) ? (v as QueuedAction[]) : [];
    } catch {
      return [];
    }
  }
  const save = (items: QueuedAction[]) => opts.storage.setItem(STORAGE_KEY, JSON.stringify(items));

  async function enqueue(a: Omit<QueuedAction, 'queuedAt'>): Promise<void> {
    const items = await load();
    if (items.some((x) => x.key === a.key)) return;
    items.push({ ...a, queuedAt: now() });
    await save(items);
  }

  function flush(): Promise<FlushResult> {
    if (flushing) return flushing;
    flushing = (async () => {
      const result: FlushResult = { sent: [], values: {}, rejected: [], late: [], stopped: false };
      const items = await load();
      while (items.length > 0) {
        const a = items[0]!;
        try {
          result.values[a.key] = await opts.run(a);
          result.sent.push(a.key);
          if (now() - a.queuedAt > LATE_AFTER_MS) result.late.push(a.key);
        } catch (error) {
          if (!isPermanentError(error)) { result.stopped = true; break; }
          result.rejected.push({ action: a, error });
        }
        items.shift();
        await save(items); // saved after every action, so an app kill mid-flush never repeats or loses one
      }
      return result;
    })().finally(() => { flushing = null; });
    return flushing;
  }

  /** Queue it, then try to send everything now. Without a network the action simply stays queued. */
  async function submit(a: Omit<QueuedAction, 'queuedAt'>): Promise<SubmitResult> {
    await enqueue(a);
    const r = await flush();
    const refusal = r.rejected.find((x) => x.action.key === a.key);
    if (refusal) return { state: 'rejected', error: refusal.error };
    return (await load()).some((x) => x.key === a.key) ? { state: 'queued' } : { state: 'sent', value: r.values[a.key] };
  }

  return { enqueue, flush, submit, list: load };
}
