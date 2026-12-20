import { createOfflineQueue, isPermanentError, type QueuedAction, type QueueStorage } from '../src/lib/offline-queue';

const memory = (): QueueStorage & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: async (k) => data[k] ?? null, setItem: async (k, v) => void (data[k] = v) };
};
const act = (key: string, extra: Partial<QueuedAction> = {}): Omit<QueuedAction, 'queuedAt'> => ({ key, kind: 'record_payment', args: { orderId: 1 }, ...extra });
const netErr = () => Object.assign(new Error('TypeError: Network request failed'), { code: '' });
const rejected = (code = 'P0001') => Object.assign(new Error('invalid_transition'), { code });
const T0 = 1_800_000_000_000;

describe('isPermanentError', () => {
  it('a server answer with a database code is final; no code, auth expiry and resource errors are retried', () => {
    expect(isPermanentError(rejected('P0001'))).toBe(true);
    expect(isPermanentError(rejected('42501'))).toBe(true);
    expect(isPermanentError(netErr())).toBe(false);
    expect(isPermanentError(new Error('boom'))).toBe(false);
    expect(isPermanentError(rejected('PGRST301'))).toBe(false);
    expect(isPermanentError(rejected('57014'))).toBe(false);
    expect(isPermanentError(rejected('53300'))).toBe(false);
  });
});

describe('offline queue (M12.4)', () => {
  it('keeps actions across an app restart, in order', async () => {
    const storage = memory();
    const q1 = createOfflineQueue({ storage, run: jest.fn(), now: () => T0 });
    await q1.enqueue(act('a')); await q1.enqueue(act('b')); await q1.enqueue(act('c'));
    const q2 = createOfflineQueue({ storage, run: jest.fn(), now: () => T0 });
    expect((await q2.list()).map((x) => x.key)).toEqual(['a', 'b', 'c']);
  });
  it('sends in order and empties the queue', async () => {
    const sent: string[] = [];
    const q = createOfflineQueue({ storage: memory(), run: async (a) => void sent.push(a.key), now: () => T0 });
    await q.enqueue(act('a')); await q.enqueue(act('b'));
    expect(await q.flush()).toMatchObject({ sent: ['a', 'b'], rejected: [], stopped: false });
    expect(sent).toEqual(['a', 'b']);
    expect(await q.list()).toEqual([]);
  });
  it('a network failure stops the flush, keeps that item and everything behind it, and the next flush carries on in order', async () => {
    const sent: string[] = [];
    let online = false;
    const q = createOfflineQueue({ storage: memory(), run: async (a) => { if (!online && a.key === 'b') throw netErr(); sent.push(a.key); }, now: () => T0 });
    await q.enqueue(act('a')); await q.enqueue(act('b')); await q.enqueue(act('c'));
    expect(await q.flush()).toMatchObject({ sent: ['a'], stopped: true });
    expect((await q.list()).map((x) => x.key)).toEqual(['b', 'c']);
    online = true;
    await q.flush();
    expect(sent).toEqual(['a', 'b', 'c']);
  });
  it('an action the server refuses is dropped and reported, and the rest still go', async () => {
    const q = createOfflineQueue({ storage: memory(), run: async (a) => { if (a.key === 'a') throw rejected(); }, now: () => T0 });
    await q.enqueue(act('a')); await q.enqueue(act('b'));
    const r = await q.flush();
    expect(r.sent).toEqual(['b']);
    expect(r.rejected.map((x) => x.action.key)).toEqual(['a']);
    expect(await q.list()).toEqual([]);
  });
  it('the same action twice is queued once and sent once', async () => {
    const run = jest.fn();
    const q = createOfflineQueue({ storage: memory(), run, now: () => T0 });
    await q.enqueue(act('pay-7')); await q.enqueue(act('pay-7'));
    expect(await q.list()).toHaveLength(1);
    await q.flush();
    expect(run).toHaveBeenCalledTimes(1);
  });
  it('an action older than 24 hours is still sent and is reported as late', async () => {
    let now = T0;
    const run = jest.fn();
    const q = createOfflineQueue({ storage: memory(), run, now: () => now });
    await q.enqueue(act('old'));
    now = T0 + 25 * 3600_000;
    await q.enqueue(act('new'));
    const r = await q.flush();
    expect(r.sent).toEqual(['old', 'new']);
    expect(r.late).toEqual(['old']);
  });
  it('two flushes at once send each action once', async () => {
    const run = jest.fn(() => new Promise<void>((res) => setTimeout(res, 20)));
    const q = createOfflineQueue({ storage: memory(), run, now: () => T0 });
    await q.enqueue(act('a'));
    await Promise.all([q.flush(), q.flush()]);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it('submit says sent, queued or rejected', async () => {
    let mode: 'ok' | 'net' | 'refuse' = 'ok';
    const q = createOfflineQueue({ storage: memory(), run: async () => { if (mode === 'net') throw netErr(); if (mode === 'refuse') throw rejected(); }, now: () => T0 });
    expect(await q.submit(act('a'))).toEqual({ state: 'sent' });
    mode = 'net';
    expect(await q.submit(act('b'))).toEqual({ state: 'queued' });
    const r = await q.submit(act('c'));
    expect(r.state).toBe('queued'); // c waits behind b, which has not gone yet
    expect((await q.list()).map((x) => x.key)).toEqual(['b', 'c']);
    mode = 'ok';
    await q.flush();
    expect(await q.list()).toEqual([]);
  });
  it('submit with a server refusal reports rejected', async () => {
    const q = createOfflineQueue({ storage: memory(), run: async () => { throw rejected(); }, now: () => T0 });
    expect(await q.submit(act('x'))).toMatchObject({ state: 'rejected' });
  });
  it('unreadable saved data counts as an empty queue', async () => {
    const storage = memory();
    storage.data['sampath.queue'] = '{not json';
    const q = createOfflineQueue({ storage, run: jest.fn(), now: () => T0 });
    expect(await q.list()).toEqual([]);
    await q.enqueue(act('a'));
    expect(await q.list()).toHaveLength(1);
  });
});

describe('submit returns what the server answered', () => {
  it('the value of the action that was sent right now', async () => {
    const q = createOfflineQueue({ storage: memory(), run: async (a) => ({ echo: a.key }), now: () => T0 });
    expect(await q.submit(act('k1'))).toEqual({ state: 'sent', value: { echo: 'k1' } });
  });
});
