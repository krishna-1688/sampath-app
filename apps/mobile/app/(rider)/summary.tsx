import { useState } from 'react';
import { SafeAreaView } from 'react-native';
import { router } from 'expo-router';
import { summarizeRun } from '@sampath/shared';
import { SummaryView } from '../../src/features/rider/SummaryView';
import { useRiderRun } from '../../src/features/rider/useRiderRun';
import { getRiderService, runCache } from '../../src/riderService';
import { useLang } from '../../src/i18n';

const NONE = { run: () => Promise.reject(new Error('no rider service')), markLoaded: () => Promise.resolve({ done: [], failed: [] as number[] }) };

// End of run (design R4). The numbers come from the same run the rider has been working through (saved copy when offline).
export default function SummaryScreen() {
  const lang = useLang();
  const r = useRiderRun({ api: getRiderService() ?? NONE, cache: runCache });
  const [handedOver, setHandedOver] = useState(false);
  const dateLabel = new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date());
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <SummaryView lang={lang} dateLabel={dateLabel} summary={summarizeRun(r.run?.orders ?? [])} handedOver={handedOver}
        onHandOver={() => setHandedOver(true)} onBack={() => router.back()} onDone={() => router.replace('/(rider)/run' as never)} />
    </SafeAreaView>
  );
}
