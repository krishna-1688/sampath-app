import AsyncStorage from '@react-native-async-storage/async-storage';
import { createOfflineQueue, type QueuedAction } from './lib/offline-queue';
import { getRiderService } from './riderService';

/** What each queued action does when it is finally sent. Runs through the same rider service as the screens. */
export async function runAction(a: QueuedAction): Promise<unknown> {
  const rider = getRiderService();
  if (!rider) throw new Error('rider service not ready'); // no code, so it counts as "not sent yet" and stays queued
  const g = a.args as { orderId: number; upi: number; cash: number; reason?: string };
  if (a.kind === 'record_payment') return rider.recordPayment(g.orderId, g.upi, g.cash, g.reason);
  if (a.kind === 'fail_delivery') return rider.failDelivery(g.orderId, (a.args as { reason: never }).reason);
  throw Object.assign(new Error(`unknown action ${String(a.kind)}`), { code: 'P0001' });
}

export const riderQueue = createOfflineQueue({ storage: AsyncStorage, run: runAction });
