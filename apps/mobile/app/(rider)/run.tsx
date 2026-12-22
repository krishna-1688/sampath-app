import { Linking } from 'react-native';
import { router } from 'expo-router';
import { useSharing } from '../../src/features/rider/shareLocation';
import { riderSharer } from '../../src/riderSharing';
import { RunView } from '../../src/features/rider/RunView';
import { useRiderRun } from '../../src/features/rider/useRiderRun';
import { getRiderService, runCache } from '../../src/riderService';
import { useQueueFlush } from '../../src/features/rider/useQueueFlush';
import { riderQueue } from '../../src/riderQueue';
import { useLang } from '../../src/i18n';

const NONE = { run: () => Promise.reject(new Error('no rider service')), markLoaded: () => Promise.resolve({ done: [], failed: [] as number[] }) };

// Today's run (design R1). Stops open at /(rider)/stop/[id] (M12.3); End run opens the summary (M12.5).
export default function RunScreen() {
  const lang = useLang();
  const r = useRiderRun({ api: getRiderService() ?? NONE, cache: runCache });
  const q = useQueueFlush(riderQueue, { onSent: () => void r.reload() });
  const sharing = useSharing(riderSharer, r.run?.orders.some((o) => o.status === 'out') ?? false);
  // Android stops asking after two refusals; then only the phone's settings help.
  const share = async () => { await riderSharer.start(); if (riderSharer.state() === 'denied') void Linking.openSettings(); };
  const dateLabel = new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date());
  return (
      <RunView lang={lang} run={r.run} dateLabel={dateLabel} stale={r.stale} loading={r.loading} error={r.error} loadFailed={r.loadFailed} waiting={q.waiting} sharing={sharing} onShare={() => void share()}
        refusedOrders={[...new Set(q.refused.map((a) => Number((a.args as { orderId: number }).orderId)))]} onDismissRefused={() => void q.dismissRefused()}
        onLoadAll={() => void r.loadAll()} onLoadOne={(id) => void r.loadOne(id)} onRetry={() => void r.reload()}
        onOpenStop={(id) => router.push(`/(rider)/stop/${id}` as never)} onEnd={() => router.push('/(rider)/summary' as never)} />
  );
}
