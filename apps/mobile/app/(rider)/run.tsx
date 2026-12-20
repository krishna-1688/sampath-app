import { SafeAreaView } from 'react-native';
import { router } from 'expo-router';
import { RunView } from '../../src/features/rider/RunView';
import { useRiderRun } from '../../src/features/rider/useRiderRun';
import { getRiderService, runCache } from '../../src/riderService';
import { useLang } from '../../src/i18n';

const NONE = { run: () => Promise.reject(new Error('no rider service')), markLoaded: () => Promise.resolve({ done: [], failed: [] as number[] }) };

// Today's run (design R1). Stops open at /(rider)/stop/[id] (M12.3); End run opens the summary (M12.5).
export default function RunScreen() {
  const lang = useLang();
  const r = useRiderRun({ api: getRiderService() ?? NONE, cache: runCache });
  const dateLabel = new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date());
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <RunView lang={lang} run={r.run} dateLabel={dateLabel} stale={r.stale} loading={r.loading} error={r.error} loadFailed={r.loadFailed}
        onLoadAll={() => void r.loadAll()} onLoadOne={(id) => void r.loadOne(id)} onRetry={() => void r.reload()}
        onOpenStop={(id) => router.push(`/(rider)/stop/${id}` as never)} onEnd={() => router.push('/(rider)/summary' as never)} />
    </SafeAreaView>
  );
}
